/** VOLAR V7.6.16 — Último OFP por SimBrief Pilot ID.
 * O visitante faz a checagem de login NewSky no navegador antes desta consulta.
 * O endpoint SimBrief é público: não requer tokens de companhia.
 */
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{
  'Content-Type':'application/json; charset=utf-8',
  'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff'
}});
const error=(message,status=400)=>reply({error:message},status);
export async function onRequestPost({request}){
  let input;
  try{input=await request.json();}catch{return error('Consulta inválida.');}
  const userId=String(input?.simbriefUserId||'').trim();
  if(!/^\d{1,12}$/.test(userId))return error('SimBrief Pilot ID indisponível para este voo.');
  const url='https://www.simbrief.com/api/xml.fetcher.php?userid='+encodeURIComponent(userId)+'&json=v2';
  let plan;
  try{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),17000);
    let response;
    try{response=await fetch(url,{headers:{Accept:'application/json'},signal:controller.signal});}
    finally{clearTimeout(timeout);}
    if(response.status===400||response.status===404)return error('O piloto ainda não possui OFP disponível no SimBrief.',404);
    if(!response.ok)return error('SimBrief temporariamente indisponível.',502);
    const raw=await response.text();
    if(raw.length>4500000)return error('O OFP é maior que o tamanho permitido.',413);
    const data=JSON.parse(raw);
    plan=data?.OFP||data;
  }catch{return error('Não foi possível recuperar o OFP no SimBrief.',502);}
  if(!plan||typeof plan!=='object')return error('O SimBrief não retornou um OFP válido.',502);
  const planHtml=String(plan?.text?.plan_html||'');
  if(!planHtml)return error('O SimBrief não disponibilizou o documento LIDO deste plano.',404);
  if(planHtml.length>3000000)return error('O OFP ultrapassou o tamanho permitido.',413);
  return reply({
    dep:String(plan?.origin?.icao||plan?.general?.origin||'').slice(0,6),
    arr:String(plan?.destination?.icao||plan?.general?.destination||'').slice(0,6),
    callsign:String(plan?.atc?.callsign||plan?.general?.callsign||'SimBrief').slice(0,40),
    layout:String(plan?.params?.ofp_layout||'OFP').slice(0,40),
    planHtml
  });
}
