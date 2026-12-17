/**
 * VOLAR Historical Data Control V2.0 — Cloudflare Pages Function
 * Deploy in the website repository as: functions/api/volar-history-import.js
 * Available route: POST https://volarvirtualairlines.com/api/volar-history-import
 *
 * IMPORTANT: protect the application page AND this API route using Cloudflare Access.
 * Never include SYNC_ADMIN_TOKEN in the public repository. The operator types it per session;
 * this Function only forwards the Authorization header over HTTPS to the existing Worker.
 * Does NOT modify the deployed volar-flight-history-sync Worker or access D1 directly.
 */
const UPSTREAM='https://volar-flight-history-sync.volarvirtualairlines.workers.dev/import-history';
const MAX_BODY=140000;
const send=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{
  'Content-Type':'application/json; charset=utf-8',
  'Cache-Control':'no-store, private',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer'
}});
const isDate=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const validate=(j)=>{
 if(!j||!['VVX','VAX'].includes(j.airline)||typeof j.dry_run!=='boolean'||!Array.isArray(j.flights)||!j.flights.length||j.flights.length>20)return 'Companhia, modo de importação ou quantidade de voos inválida.';
 const seen=new Set();
 for(const f of j.flights){
  if(!f||typeof f._id!=='string'||!f._id||seen.has(f._id)||f.airline?.icao!==j.airline||f.deleted===true||typeof f.pilot?._id!=='string'||
     !isDate(f.updatedAt)||!isDate(f.depTimeAct)||!isDate(f.takeoffTimeAct)||!isDate(f.arrTimeAct)||!isDate(f.close)||
     typeof f.rating!=='number'||!Number.isFinite(f.rating)||f.rating<0||f.rating>10||!(Number(f.result?.totals?.time)>0)||!(Number(f.result?.totals?.distance)>0))
    return 'Lote contém voo incompleto, excluído, duplicado ou inválido.';
  seen.add(f._id);
 }
 return null;
};
export async function onRequestPost({request}){
 // Same-origin only. Cloudflare Access provides the additional administrator gate.
 const origin=new URL(request.url).origin;
 if(request.headers.get('Origin')!==origin)return send({error:'Origem não autorizada.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return send({error:'Somente JSON é aceito.'},415);
 const header=request.headers.get('Authorization')||'';
 if(!/^Bearer\s+\S+$/.test(header))return send({error:'Token administrativo não informado.'},401);
 const declared=Number(request.headers.get('Content-Length'));
 if(Number.isFinite(declared)&&declared>MAX_BODY)return send({error:'Lote excede 140000 bytes.'},413);
 const raw=await request.arrayBuffer();
 if(raw.byteLength>MAX_BODY)return send({error:'Lote excede 140000 bytes.'},413);
 let data;try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));}catch{return send({error:'JSON inválido ou não UTF-8.'},400);}
 const reason=validate(data);if(reason)return send({error:reason},422);
 try{
  const upstream=await fetch(UPSTREAM,{method:'POST',headers:{'Authorization':header,'Content-Type':'application/json; charset=utf-8','Accept':'application/json'},body:raw,redirect:'error'});
  const payload=await upstream.text();let answer;
  try{answer=JSON.parse(payload);}catch{return send({error:`Worker retornou resposta inválida (HTTP ${upstream.status}).`},502);}
  return send(answer,upstream.status);
 }catch{return send({error:'Falha ao conectar com o Worker de histórico.'},502);}
}
export function onRequestGet(){return send({error:'Método não permitido.'},405);}
