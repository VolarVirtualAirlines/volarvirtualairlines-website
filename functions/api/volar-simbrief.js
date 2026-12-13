/**
 * VOLAR LIVE OPERATIONS V7.6 — POST /api/volar-simbrief
 * Consulta sob demanda ao último OFP do SimBrief para voo VVX/VAX confirmado.
 * A autenticação NewSky no navegador segue o padrão já empregado pelo RAOV.
 * Este endpoint faz validações independentes do voo em um token NewSky de companhia,
 * mas NÃO constitui verificação server-side da sessão pessoal NewSky.
 * Para proteção estrita por titular, seria necessário um token delegado/SSO da NewSky.
 */
const ID=/^[a-f0-9]{24}$/i;
const USER_ID=/^\d{1,12}$/;
const ICAO=/^[A-Z0-9]{4}$/;
function json(body,status=200){return new Response(JSON.stringify(body),{
  status,headers:{'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'}});}
function error(message,status){return json({error:message},status);}
async function boundedJson(response,limit){
  const length=Number(response.headers.get('content-length'));
  if(Number.isFinite(length)&&length>limit)throw Error('Resposta acima do limite seguro.');
  const text=await response.text();
  if(text.length>limit)throw Error('Resposta acima do limite seguro.');
  return JSON.parse(text);
}
function unpack(data){return data?.flight||data?.OFP||data?.data?.flight||data;}
export async function onRequestPost({request,env={}}){
  if(request.headers.get('content-type')?.split(';')[0]?.trim()!=='application/json')
    return error('Envie os parâmetros em JSON.',415);
  // Um browser de outra origem não deve poder chamar este endpoint por fetch.
  const origin=request.headers.get('origin');
  if(origin&&origin!==new URL(request.url).origin)return error('Origem não autorizada.',403);
  let body;
  try{
    const raw=await request.text();
    if(raw.length>2500)return error('Solicitação inválida.',400);
    body=JSON.parse(raw);
  }catch{return error('JSON inválido.',400);}
  const airline=String(body?.airline||'').trim().toUpperCase();
  const flightId=String(body?.flightId||'').trim();
  const pilotId=String(body?.pilotId||'').trim();
  const userId=String(body?.simbriefUserId||'').trim();
  const dep=String(body?.departure||'').trim().toUpperCase();
  const arr=String(body?.destination||'').trim().toUpperCase();
  if(!['VVX','VAX'].includes(airline)||!ID.test(flightId)||!ID.test(pilotId)||
     !USER_ID.test(userId)||!ICAO.test(dep)||!ICAO.test(arr))
    return error('Dados do voo ou do piloto inválidos.',400);

  const token=(airline==='VVX'?(env.NEWSKY_VVX_MAP_TOKEN||env.NEWSKY_VVX_KEY):
      (env.NEWSKY_VAX_MAP_TOKEN||env.NEWSKY_VAX_KEY));
  if(!token)return error('Credencial de consulta NewSky da companhia não configurada nesta Function.',503);

  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),16000);
  let flight;
  try{
    const r=await fetch(`https://newsky.app/api/airline-api/flight/${flightId}/4`,{
      headers:{Authorization:`Bearer ${token}`,Accept:'application/json'},signal:abort.signal});
    if(!r.ok)return error('Não foi possível confirmar o voo no NewSky.',r.status===404?404:502);
    flight=unpack(await boundedJson(r,5000000));
  }catch{return error('Falha ao confirmar o voo no NewSky.',502);}
  finally{clearTimeout(timer);}
  if(!flight||String(flight._id||'')!==flightId||
      String(flight?.airline?.icao||'').toUpperCase()!==airline||
      String(flight?.pilot?._id||'')!==pilotId||
      String(flight?.dep?.icao||'').toUpperCase()!==dep||
      String(flight?.arr?.icao||'').toUpperCase()!==arr)
    return error('O voo ou o piloto não corresponde aos registros NewSky da companhia.',403);
  if(flight.close||flight.arrTimeAct)return error('A consulta OFP está disponível apenas para operações em andamento.',409);
  const storedUser=String(flight?.ofp?.content?.params?.user_id||'').trim();
  if(storedUser&&storedUser!==userId)return error('O SimBrief ID não corresponde ao OFP do voo NewSky.',403);

  const sim=new URL('https://www.simbrief.com/api/xml.fetcher.php');
  sim.searchParams.set('userid',userId);
  sim.searchParams.set('json','v2');
  const simAbort=new AbortController(),simTimer=setTimeout(()=>simAbort.abort(),19000);
  let ofp;
  try{
    const r=await fetch(sim.toString(),{headers:{Accept:'application/json'},signal:simAbort.signal});
    if(!r.ok)return error(r.status===400?'Nenhum OFP disponível no SimBrief para esta conta.':'O SimBrief não respondeu à consulta.',502);
    ofp=unpack(await boundedJson(r,5000000));
  }catch{return error('Falha ao recuperar o plano de voo no SimBrief.',502);}
  finally{clearTimeout(simTimer);}
  if(!ofp||typeof ofp!=='object')return error('O SimBrief retornou dados inválidos.',502);
  const ofpUser=String(ofp?.params?.user_id||'').trim();
  if(ofpUser&&ofpUser!==userId)return error('O OFP retornado pertence a outra conta SimBrief.',409);
  const simDep=String(ofp?.origin?.icao||ofp?.general?.origin||'').trim().toUpperCase();
  const simArr=String(ofp?.destination?.icao||ofp?.general?.destination||'').trim().toUpperCase();
  if(simDep!==dep||simArr!==arr)
    return error(`O último OFP no SimBrief (${simDep||'???'} → ${simArr||'???'}) não corresponde ao voo NewSky (${dep} → ${arr}). Gere o plano correto no SimBrief e consulte novamente.`,409);
  const planHtml=String(ofp?.text?.plan_html||'');
  if(!planHtml)return error('O último OFP foi encontrado, mas o SimBrief não forneceu seu documento completo.',404);
  if(planHtml.length>3000000)return error('O documento do OFP ultrapassou o tamanho permitido.',413);
  const layout=String(ofp?.params?.ofp_layout||'OFP').slice(0,30);
  const callsign=String(ofp?.atc?.callsign||ofp?.general?.callsign||`${airline}${String(flight.flightNumber||'')}`).slice(0,30);
  return json({flightId,airline,dep,arr,callsign,layout,planHtml});
}
