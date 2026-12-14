/* VOLAR LIVE OPERATIONS V7.6.3 — setores ATC por base pública.
 * Fonte: pacote de limites IVAO disponibilizado para Little Navmap.
 * https://www.littlenavmap.org/downloads/Airspace%20Boundaries/
 * Não acessa a IVAO Data API e não usa IVAO_API_KEY.
 * O feed de ATCs conectados permanece /api/ivao-trafego.
 * Polígonos são dados estáticos indicativos, não limites ATC em tempo real.
 */
const ZIP_URL = 'https://www.littlenavmap.org/downloads/Airspace%20Boundaries/IVAO%20ATC%20Positions%2020260301%20fixed.zip';
const ID_PATTERN = /^[A-Z0-9]{2,8}(?:_[A-Z0-9]{1,8}){1,3}$/;
const MAX_CALLSIGNS = 16;
const MAX_ZIP_BYTES = 12 * 1024 * 1024;
const MAX_JSON_ENTRY = 24 * 1024 * 1024;
const ARCHIVE_TTL = 6 * 60 * 60 * 1000;
let archiveCache = null;
let archivePending = null;
const utf8 = new TextDecoder('utf-8');

function reply(data, status=200, ttl=600) {
  return new Response(JSON.stringify(data), {status, headers:{
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':`public, max-age=${ttl}, s-maxage=${ttl}`,
    'X-Content-Type-Options':'nosniff'
  }});
}
function zipEntries(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Final do diretório central: suporta comentários ZIP normais, sem ZIP64.
  let end=-1;
  for(let i=bytes.length-22; i>=Math.max(0,bytes.length-65558); i--){
    if(v.getUint32(i,true)===0x06054b50){end=i;break;}
  }
  if(end<0)throw Error('O pacote público não contém um diretório ZIP válido.');
  const n=v.getUint16(end+10,true), start=v.getUint32(end+16,true);
  if(n===0xffff || start===0xffffffff)throw Error('ZIP64 não suportado.');
  const entries=[];let at=start;
  for(let i=0;i<n;i++){
    if(at+46>bytes.length||v.getUint32(at,true)!==0x02014b50)throw Error('Diretório ZIP inválido.');
    const method=v.getUint16(at+10,true), size=v.getUint32(at+20,true), rawsize=v.getUint32(at+24,true);
    const fn=v.getUint16(at+28,true),extra=v.getUint16(at+30,true),comment=v.getUint16(at+32,true);
    const offset=v.getUint32(at+42,true), name=utf8.decode(bytes.subarray(at+46,at+46+fn));
    at+=46+fn+extra+comment;
    if(!/\.json$/i.test(name)||rawsize>MAX_JSON_ENTRY||rawsize===0||size>MAX_ZIP_BYTES)continue;
    if(offset+30>bytes.length||v.getUint32(offset,true)!==0x04034b50)continue;
    const dataOffset=offset+30+v.getUint16(offset+26,true)+v.getUint16(offset+28,true);
    if(dataOffset+size>bytes.length)continue;
    entries.push({name,method,size,rawsize,dataOffset});
  }
  return entries;
}
async function inflateEntry(bytes, item) {
  const data=bytes.subarray(item.dataOffset,item.dataOffset+item.size);
  if(item.method===0)return utf8.decode(data);
  if(item.method!==8)throw Error('Método de compressão ZIP desconhecido.');
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const result=await new Response(stream).arrayBuffer();
  if(result.byteLength>MAX_JSON_ENTRY)throw Error('Entrada JSON excede limite de segurança.');
  return utf8.decode(result);
}
async function loadArchive(){
  if(archiveCache && Date.now()-archiveCache.timestamp<ARCHIVE_TTL)return archiveCache;
  if(archivePending)return archivePending;
  archivePending=(async()=>{
    const response=await fetch(ZIP_URL,{headers:{Accept:'application/zip, application/octet-stream'},
      cf:{cacheEverything:true,cacheTtl:86400},signal:AbortSignal.timeout(25000)});
    if(!response.ok)throw Error('Fonte pública indisponível (HTTP '+response.status+').');
    if(Number(response.headers.get('content-length'))>MAX_ZIP_BYTES)throw Error('Arquivo público maior do que o esperado.');
    const buffer=await response.arrayBuffer();
    if(buffer.byteLength>MAX_ZIP_BYTES)throw Error('Arquivo público maior do que o permitido.');
    const bytes=new Uint8Array(buffer);
    const entries=zipEntries(bytes);
    if(!entries.length)throw Error('Não foram encontrados arquivos JSON no pacote público.');
    archiveCache={bytes,entries,timestamp:Date.now()};
    return archiveCache;
  })();
  try{return await archivePending;}finally{archivePending=null;}
}
function normalizeId(value){return typeof value==='string'?value.trim().toUpperCase():'';}
function pointPair(p){
  if(Array.isArray(p)&&p.length>=2&&Number.isFinite(+p[0])&&Number.isFinite(+p[1])){
    const a=+p[0],b=+p[1];
    return Math.abs(a)<=180&&Math.abs(b)<=90?[a,b]:Math.abs(a)<=90&&Math.abs(b)<=180?[b,a]:null;
  }
  if(p&&typeof p==='object'){
    const lat=+(p.lat??p.latitude),lon=+(p.lon??p.lng??p.longitude??p.long);
    return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?[lon,lat]:null;
  }
  return null;
}
function readRings(raw, depth=0){
  if(!raw||depth>9)return [];
  if(typeof raw==='string'){
    try{return readRings(JSON.parse(raw),depth+1)}catch{return []}
  }
  if(Array.isArray(raw)){
    if(raw.length>=3&&raw.every(x=>pointPair(x))){
      const ring=raw.map(pointPair);
      return new Set(ring.map(p=>p.join(','))).size>=3?[ring]:[];
    }
    // Um objeto pode ter dois ou mais anéis/polígonos; mantemos cada anel.
    return raw.slice(0,80).flatMap(x=>readRings(x,depth+1)).slice(0,40);
  }
  if(typeof raw==='object'){
    for(const key of ['regionMapPolygon','geojson','geoJson','geometry','polygon','polygons',
      'boundary','boundaries','coordinates','rings','points','vertices','map','regionMap', 'area']){
      if(raw[key]){
        const rings=readRings(raw[key],depth+1);
        if(rings.length)return rings;
      }
    }
  }
  return [];
}
function looksLikeSectorKey(key){return /^[A-Z0-9_]{3,24}$/.test(key) && /_(?:CTR|APP|DEP|TWR|GND|DEL|FSS|SUP|OBS)$/.test(key);}
function allIds(obj, filename){
  const found=[];
  for(const prop of ['callsign','id','ident','identifier','name','prefix','position','code','sectorId']){
    const value=obj?.[prop] ?? obj?.properties?.[prop];
    if(typeof value==='string')found.push(normalizeId(value));
  }
  // Quando JSON individual não define callsign, usa nome do arquivo.
  if(filename){const base=filename.replace(/^.*\//,'').replace(/\.json$/i,'').toUpperCase();found.push(base);}
  return [...new Set(found.filter(Boolean))];
}
function matches(target,id){
  if(target===id)return 3;
  // Sufixos alternativos como SBBS_1_CTR devem casar com SBBS_CTR apenas se não existir exato.
  const a=target.match(/^(.+)_(CTR|APP|DEP|TWR|GND|DEL|FSS)$/);
  const b=id.match(/^(.+)_(CTR|APP|DEP|TWR|GND|DEL|FSS)$/);
  if(a&&b&&a[2]===b[2]&&(a[1]===b[1]||a[1].startsWith(b[1]+'_')||b[1].startsWith(a[1]+'_')))return 1;
  return 0;
}
function extractFromDocument(data, filename, targets, output){
  const seen=new Set(); let visited=0;
  function visit(obj, depth=0, inferred=''){
    if(!obj||typeof obj!=='object'||depth>12||visited++>120000||seen.has(obj))return;
    seen.add(obj);
    if(Array.isArray(obj)){for(const item of obj)visit(item,depth+1,inferred);return;}
    const ids=allIds(obj,depth===0?filename:'');
    if(inferred)ids.push(inferred);
    for(const target of targets){
      let priority=0;
      for(const id of ids)priority=Math.max(priority,matches(target,id));
      if(!priority||((output[target]?.priority||0)>=priority))continue;
      const rings=readRings(obj);
      if(rings.length)output[target]={priority,rings};
    }
    for(const [key,value] of Object.entries(obj)){
      if(!value||typeof value!=='object')continue;
      // Grandes arrays de pontos não devem ser visitados vértice por vértice.
      if(['coordinates','polygon','polygons','regionMapPolygon','points','rings','vertices','boundary','boundaries','geometry'].includes(key))continue;
      visit(value,depth+1,looksLikeSectorKey(key.toUpperCase())?key.toUpperCase():'');
    }
  }
  visit(data);
}
function chooseEntries(entries,targets){
  // Dá preferência a arquivos cujos nomes contenham o callsign ou sua raiz.
  const roots=targets.map(x=>x.split('_')[0]);
  const priority=e=>{
    const name=e.name.toUpperCase();
    if(targets.some(t=>name.includes(t)))return 4;
    if(roots.some(r=>name.includes(r)))return 3;
    if(/(?:ALL|IVAO|BOUND|POSITION|SECTOR|AIRSPACE)/.test(name))return 2;
    return 1;
  };
  return entries.slice().sort((a,b)=>priority(b)-priority(a)||a.rawsize-b.rawsize).slice(0,700);
}
export async function onRequestGet({request}){
  const url=new URL(request.url);
  const targets=[...new Set((url.searchParams.get('callsigns')||'').toUpperCase().split(',').map(x=>x.trim()).filter(Boolean))];
  if(!targets.length||targets.length>MAX_CALLSIGNS||targets.some(t=>!ID_PATTERN.test(t))){
    return reply({error:'Informe de 1 a 16 callsigns válidos.'},400,0);
  }
  try{
    const {bytes,entries}=await loadArchive();
    const result={}; const chosen=chooseEntries(entries,targets);
    let inspected=0;
    for(const item of chosen){
      if(targets.every(t=>(result[t]?.priority||0)===3))break;
      try{
        const data=JSON.parse(await inflateEntry(bytes,item));
        extractFromDocument(data,item.name,targets,result);
        inspected++;
      }catch(error){console.warn('[Volar setores públicos] Entrada descartada:',item.name,error.message);}
      // Evita uso ilimitado de CPU caso o pacote mude de formato.
      if(inspected>=220)break;
    }
    const sectors=Object.fromEntries(targets.map(t=>[t,result[t]?.rings||null]));
    return reply({available:true,sectors,source:'Little Navmap - IVAO ATC Positions 20260301',
      matched:Object.values(sectors).filter(Boolean).length,inspected});
  }catch(error){
    console.warn('[Volar setores públicos]',error?.message);
    return reply({available:false,sectors:{},reason:'Base pública de setores temporariamente indisponível.'},503,20);
  }
}
