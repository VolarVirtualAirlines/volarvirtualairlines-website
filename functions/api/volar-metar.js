/* VOLAR METAR INTELLIGENCE — Weather Center V1.14.6
   Atualização compatível: acrescenta name (nome da estação NOAA).
   Base VOLAR LIVE OPERATIONS V7.6.25 — METAR Intelligence
   Cloudflare Pages Function. Consulta NOAA AWC sob demanda, sem chave.
   Obs.: NOAA não permite fetch cross-origin pelo browser (CORS); a Function
   consulta o endpoint e devolve apenas os campos necessários ao card. */
const NOAA_ENDPOINTS=[
  'https://aviationweather.gov/api/data/metar',
  'https://aviationweather.gov/api/site/metar'
];
const HEADERS={'Content-Type':'application/json; charset=utf-8',
  'Cache-Control':'public, max-age=180, s-maxage=180',
  'X-Content-Type-Options':'nosniff'};
function json(body,status=200){
  return new Response(JSON.stringify(body),{status,headers:HEADERS});
}
function observedAt(record){
  const raw=record?.obsTime;
  if(raw!==null&&raw!==undefined&&raw!==''){
    const numeric=Number(raw);
    if(Number.isFinite(numeric)&&numeric>1000000000){
      const date=new Date(numeric>100000000000?numeric:numeric*1000);
      if(!Number.isNaN(date.getTime()))return date.toISOString();
    }
  }
  for(const field of ['reportTime','receiptTime']){
    const rawValue=record?.[field];
    if(rawValue){
      const date=new Date(rawValue);
      if(!Number.isNaN(date.getTime()))return date.toISOString();
    }
  }
  return null;
}
function noaaRow(row,icao){
  if(!row||typeof row!=='object')return null;
  const raw=String(row.rawOb||row.raw_text||'').trim();
  if(!raw)return null;
  const id=String(row.icaoId||row.station_id||icao).toUpperCase();
  if(id!==icao)return null;
  const cloudRows=Array.isArray(row.clouds)?row.clouds.slice(0,9)
    .map(c=>({cover:String(c?.cover||'').slice(0,12),base:c?.base??null})):[];
  // A NOAA fornece o nome da estação no mesmo JSON, sem consulta extra.
  const name=typeof row.name==='string'?row.name.trim().slice(0,250):'';
  return {icao,name:name||null,rawOb:raw.slice(0,1400),observed:observedAt(row),
    wdir:row.wdir??null,wspd:row.wspd??null,wgst:row.wgst??null,
    visib:row.visib??null,temp:row.temp??null,dewp:row.dewp??null,
    altim:row.altim??null,fltCat:row.fltCat??null,clouds:cloudRows,
    wxString:row.wxString??null};
}
export async function onRequestGet({request}){
  const icao=new URL(request.url).searchParams.get('icao')?.trim().toUpperCase()||'';
  if(!/^[A-Z0-9]{4}$/.test(icao))return json({error:'Informe um ICAO válido de 4 caracteres.'},400);
  try{
    let lastStatus=502;
    for(let i=0;i<NOAA_ENDPOINTS.length;i++){
      const source=new URL(NOAA_ENDPOINTS[i]);
      source.searchParams.set('ids',icao);
      source.searchParams.set('format','json');
      const ctrl=new AbortController();
      const timeout=setTimeout(()=>ctrl.abort(),10000);
      let upstream;
      try{
        upstream=await fetch(source.toString(),{
          method:'GET',headers:{Accept:'application/json',
            'User-Agent':'VolarVirtualAirlines/1.0 (https://volarvirtualairlines.com)'},
          signal:ctrl.signal,cf:{cacheTtl:180,cacheEverything:true}
        });
      }finally{clearTimeout(timeout);}
      if(upstream.status===204)return json({icao,metar:null});
      // Fallback de URL caso a NOAA migre a versão do endpoint.
      if(upstream.status===404 && i===0)continue;
      if(!upstream.ok){
        lastStatus=upstream.status;
        break;
      }
      const payload=await upstream.json();
      const records=Array.isArray(payload)?payload:Array.isArray(payload?.data)?payload.data:[];
      const match=records.map(row=>noaaRow(row,icao)).find(Boolean)||null;
      return json({icao,metar:match});
    }
    return json({error:lastStatus===429?'NOAA temporariamente limitou as consultas. Tente novamente mais tarde.':
      'Serviço METAR NOAA temporariamente indisponível.'},502);
  }catch(error){
    return json({error:error?.name==='AbortError'?'Tempo limite na consulta NOAA.':
      'Não foi possível consultar a NOAA neste momento.'},502);
  }
}
