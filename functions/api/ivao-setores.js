/* VOLAR LIVE OPERATIONS V7.6.1 — IVAO ATC Airspace
 * Complementa /api/ivao-trafego, sem alterar seu funcionamento.
 * Consulta somente a posição ATC nominal na API oficial da IVAO.
 * Requer chave autorizada: IVAO_API_KEY (ou IVAO_DATA_API_KEY / IVAO_CONSUMER_KEY).
 * Se não houver chave, os marcadores ATC existentes continuam operando.
 */
const CALLSIGN=/^[A-Z0-9]{2,8}(?:_[A-Z0-9]{1,8}){1,3}$/;
const LIMIT=16;
const SECTOR_KEYS=['regionMapPolygon','sector','geometry','geojson','geoJson','polygon','coordinates','rings','points'];

function json(body,status=200){
  return new Response(JSON.stringify(body),{
    status,
    headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff'}
  });
}
function getGeometry(data){
  const root=data?.data?.result??data?.data??data?.result??data;
  if(!root||typeof root!=='object')return null;
  if(root.type==='Feature'||root.type==='FeatureCollection'||root.type==='Polygon'||root.type==='MultiPolygon')return root;
  if(Array.isArray(root))return root;
  for(const key of SECTOR_KEYS){if(root[key])return root[key];}
  // Algumas versões colocam o mapa dentro de um objeto de posição.
  for(const childKey of ['atcPosition','ATCPosition','position','details']){
    const child=root[childKey];
    if(child&&typeof child==='object'){
      for(const key of SECTOR_KEYS){if(child[key])return child[key];}
    }
  }
  return null;
}
async function officialPosition(callsign, key, token){
  const url='https://api.ivao.aero/v2/ATCPositions/'+encodeURIComponent(callsign)+'?mapType=regionMapPolygon';
  const headers={Accept:'application/json'};
  if(key)headers.apiKey=key;
  else if(token)headers.Authorization='Bearer '+token;
  try{
    const response=await fetch(url,{
      headers,cf:{cacheEverything:true,cacheTtl:2700},
      signal:AbortSignal.timeout(9000)
    });
    if(!response.ok)return {callsign,sector:null,denied:response.status===401||response.status===403};
    const contentLength=Number(response.headers.get('content-length'));
    if(contentLength>750000)return {callsign,sector:null};
    const raw=await response.text();
    if(raw.length>750000)return {callsign,sector:null};
    const body=JSON.parse(raw);
    return {callsign,sector:getGeometry(body)};
  }catch{return {callsign,sector:null};}
}
export async function onRequestGet({request,env}){
  const url=new URL(request.url);
  const list=(url.searchParams.get('callsigns')||'').toUpperCase().split(',').map(s=>s.trim()).filter(Boolean);
  const callsigns=[...new Set(list)];
  if(!callsigns.length||callsigns.length>LIMIT||callsigns.some(s=>!CALLSIGN.test(s))){
    return json({error:'Informe entre 1 e 16 callsigns IVAO válidos.'},400);
  }
  const key=env.IVAO_API_KEY||env.IVAO_DATA_API_KEY||env.IVAO_CONSUMER_KEY;
  const token=env.IVAO_DATA_BEARER_TOKEN;
  if(!key&&!token)return json({available:false,sectors:{},reason:'Acesso autorizado à API IVAO não configurado.'});
  const sectors={};
  let denied=0;
  for(let offset=0;offset<callsigns.length;offset+=4){
    const results=await Promise.all(callsigns.slice(offset,offset+4).map(callsign=>officialPosition(callsign,key,token)));
    for(const item of results){
      sectors[item.callsign]=item.sector;
      if(item.denied)denied++;
    }
  }
  if(denied===callsigns.length)return json({available:false,sectors:{},reason:'Credencial IVAO recusada.'});
  return json({available:true,sectors});
}
