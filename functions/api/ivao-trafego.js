/**
 * Volar Live Operations V6.8 — GET /api/ivao-trafego
 * Proxy de leitura da Whazzup API pública IVAO, com cache compartilhado.
 * Instalar como: functions/api/ivao-trafego.js (Cloudflare Pages Functions)
 * Não depende de NewSky nem utiliza credenciais de usuários.
 */
const SOURCE = 'https://api.ivao.aero/v2/tracker/whazzup';
const CACHE_SECONDS = 55;

const jsonResponse=(payload,status=200,cacheControl='no-store')=>new Response(JSON.stringify(payload),{
  status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':cacheControl,
    'X-Content-Type-Options':'nosniff'}
});

const asNumber = value => {
  if(value===null||value===undefined||value==='')return null;
  const n=Number(value);return Number.isFinite(n)?n:null;
};
const shortText = (value,max=100)=> typeof value==='string'?value.trim().slice(0,max):'';

function normalizePilot(row){
  if(!row||typeof row!=='object')return null;
  const track=row.lastTrack||{};
  const lat=asNumber(track.latitude??track.lat);
  const lon=asNumber(track.longitude??track.lon);
  if(lat===null||lon===null||Math.abs(lat)>90||Math.abs(lon)>180)return null;
  const callsign=shortText(row.callsign,20);
  if(!callsign)return null;
  const fpl=row.flightPlan||{};
  const heading=asNumber(track.heading);
  return {
    id:String(row.id??row.userId??callsign).slice(0,32)+':'+callsign,
    callsign,
    lat,lon,
    heading:heading===null?0:heading,
    altitude:asNumber(track.altitude),
    speed:asNumber(track.groundSpeed),
    aircraft:shortText(fpl.aircraftId||fpl.aircraft?.icaoCode||'',20)||'N/D',
    dep:shortText(fpl.departureId||'',8)||'---',
    arr:shortText(fpl.arrivalId||'',8)||'---'
  };
}

export async function onRequestGet({request}){
  const cache=typeof caches!=='undefined' && caches.default ? caches.default:null;
  const cacheKey=new Request(new URL('/api/ivao-trafego',request.url).toString(),{method:'GET'});
  try{
    if(cache){
      const hit=await cache.match(cacheKey);
      if(hit)return hit;
    }
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    let upstream;
    try{
      upstream=await fetch(SOURCE,{
        method:'GET',headers:{Accept:'application/json'},signal:controller.signal
      });
    }finally{clearTimeout(timeout);}
    if(!upstream.ok)throw new Error('IVAO HTTP '+upstream.status);
    const body=await upstream.json();
    // Formato documentado da IVAO: clients.pilots.
    const rows=body?.clients?.pilots??body?.payload?.clients?.pilots??body?.pilots;
    if(!Array.isArray(rows))throw new Error('Formato da IVAO diferente do esperado');
    const pilots=rows.map(normalizePilot).filter(Boolean);
    const result=jsonResponse({source:'IVAO',updatedAt:body?.updatedAt??null,pilots},200,
      'public, max-age='+CACHE_SECONDS+', s-maxage='+CACHE_SECONDS);
    if(cache){try{await cache.put(cacheKey,result.clone());}catch(e){console.warn('IVAO cache:',e);}}
    return result;
  }catch(err){
    console.error('[Volar IVAO] Falha na API pública:',err);
    return jsonResponse({error:'Tráfego IVAO temporariamente indisponível',pilots:null},502);
  }
}
