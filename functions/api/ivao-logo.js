/**
 * Volar Live Operations V7.4 — GET /api/ivao-logo?icao=GLO
 * Proxy de imagem da Data API IVAO com cache compartilhado.
 * Não altera /api/ivao-trafego e não exige credenciais no navegador.
 * A documentação IVAO lista GET /v2/airlines/{icao}/logo.
 */
const TTL_OK=86400;  // 24 horas: logos raramente mudam
const TTL_MISS=3600; // 1 hora: evitar insistir em ICAOs sem logo
const IMAGE_TYPES=new Set(['image/png','image/jpeg','image/webp','image/gif','image/svg+xml']);
function fail(status,message,ttl=TTL_MISS){
  return new Response(message,{status,headers:{'Content-Type':'text/plain; charset=utf-8',
    'Cache-Control':`public, max-age=${ttl}, s-maxage=${ttl}`,'X-Content-Type-Options':'nosniff'}});
}
export async function onRequestGet({request}){
  const url=new URL(request.url);
  const icao=(url.searchParams.get('icao')||'').trim().toUpperCase();
  if(!/^[A-Z0-9]{3}$/.test(icao))return fail(400,'ICAO inválido',300);
  const cache=(typeof caches!=='undefined'&&caches.default)?caches.default:null;
  const key=new Request(new URL('/api/ivao-logo?icao='+icao,url.origin).toString());
  if(cache){const hit=await cache.match(key);if(hit)return hit;}
  const ctl=new AbortController();
  const timer=setTimeout(()=>ctl.abort(),8000);
  let result;
  try{
    const response=await fetch('https://api.ivao.aero/v2/airlines/'+icao+'/logo',{
      headers:{Accept:'image/png,image/webp,image/jpeg,image/svg+xml,image/gif'},signal:ctl.signal});
    if(!response.ok){result=fail(404,'Logo indisponível');}
    else{
      const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
      if(!IMAGE_TYPES.has(mime))result=fail(404,'Logo indisponível');
      else if(Number(response.headers.get('content-length')||0)>500000)result=fail(413,'Imagem muito grande');
      else{
        const bytes=await response.arrayBuffer();
        if(bytes.byteLength>500000||bytes.byteLength===0)result=fail(413,'Imagem inválida');
        else result=new Response(bytes,{status:200,headers:{'Content-Type':mime,
          'Cache-Control':`public, max-age=${TTL_OK}, s-maxage=${TTL_OK}`,
          'X-Content-Type-Options':'nosniff'}});
      }
    }
  }catch(e){result=fail(502,'Logo IVAO temporariamente indisponível',120);}
  finally{clearTimeout(timer);}
  if(cache&&[200,404].includes(result.status)){try{await cache.put(key,result.clone());}catch(e){/* cache opcional */}}
  return result;
}
