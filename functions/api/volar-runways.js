/* VOLAR Weather Intelligence — Runways by OurAirports (public-domain data).
   Independent of NOAA / NewSky. Cached by Cloudflare for 1 day.
   Wind is TRUE in METAR, and heading_degT from OurAirports is TRUE.
   Endpoint: /api/volar-runways?icao=SBGR */
const SOURCES=[
  'https://davidmegginson.github.io/ourairports-data/runways.csv',
  'https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/runways.csv'
];
const HEADERS={'Content-Type':'application/json; charset=utf-8',
  'Cache-Control':'public, max-age=3600, s-maxage=86400','X-Content-Type-Options':'nosniff'};
const response=(payload,status=200)=>new Response(JSON.stringify(payload),{status,headers:HEADERS});
const toNumber=value=>{if(value===undefined||value===null||value==='')return null;const n=Number(value);return Number.isFinite(n)?n:null;};
function csvFields(line){
  const out=[];let buf='',quoted=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(ch==='"'){
      if(quoted&&line[i+1]==='"'){buf+='"';i++;}
      else quoted=!quoted;
    }else if(ch===','&&!quoted){out.push(buf);buf='';}
    else buf+=ch;
  }
  out.push(buf);return out;
}
function bearing(lat1,lon1,lat2,lon2){
  const rad=Math.PI/180,phi1=lat1*rad,phi2=lat2*rad,dl=(lon2-lon1)*rad;
  const y=Math.sin(dl)*Math.cos(phi2);
  const x=Math.cos(phi1)*Math.sin(phi2)-Math.sin(phi1)*Math.cos(phi2)*Math.cos(dl);
  if(Math.abs(x)+Math.abs(y)<1e-12)return null;
  return (Math.atan2(y,x)*180/Math.PI+360)%360;
}
const validIdent=s=>/^(?:0?[1-9]|[12][0-9]|3[0-6])[LCR]?$/.test(s||'');
function airportRunways(csv,icao){
  const lines=csv.split(/\r?\n/),header=csvFields(lines[0].replace(/^\uFEFF/,''));
  const cols={};header.forEach((h,i)=>{cols[h]=i;});
  const expected=['airport_ident','closed','le_ident','he_ident','le_heading_degT','he_heading_degT'];
  if(expected.some(k=>!(k in cols)))throw Error('CSV de pistas com estrutura inesperada.');
  const result=[];const used=new Set();
  for(let n=1;n<lines.length;n++){
    const line=lines[n];
    if(!line||!line.includes(icao))continue;
    const fields=csvFields(line),v=k=>fields[cols[k]]??'';
    if(v('airport_ident')!==icao||v('closed')==='1')continue;
    const le=String(v('le_ident')).trim().toUpperCase(),he=String(v('he_ident')).trim().toUpperCase();
    if(!validIdent(le)&&!validIdent(he))continue;
    let low=toNumber(v('le_heading_degT')),high=toNumber(v('he_heading_degT'));
    if(low===null&&high===null){
      const a=toNumber(v('le_latitude_deg')),b=toNumber(v('le_longitude_deg'));
      const c=toNumber(v('he_latitude_deg')),d=toNumber(v('he_longitude_deg'));
      if([a,b,c,d].every(x=>x!==null))low=bearing(a,b,c,d);
    }
    if(low===null&&high!==null)low=(high+180)%360;
    if(high===null&&low!==null)high=(low+180)%360;
    const length=toNumber(v('length_ft'));
    for(const [ident,heading,other] of [[le,low,he],[he,high,le]]){
      if(!validIdent(ident)||heading===null||heading<0||heading>360||used.has(ident))continue;
      used.add(ident);result.push({ident,headingTrue:Math.round((heading%360)*10)/10,
        other:validIdent(other)?other:null,lengthFt:length});
    }
  }
  return result.sort((a,b)=>a.ident.localeCompare(b.ident));
}
export async function onRequestGet({request}){
  const icao=(new URL(request.url).searchParams.get('icao')||'').trim().toUpperCase();
  if(!/^[A-Z0-9]{4}$/.test(icao))return response({error:'Informe um ICAO válido de quatro caracteres.'},400);
  const cacheReq=new Request(new URL('/api/volar-runways?icao='+icao,request.url));
  const cache=typeof caches==='undefined'?null:caches.default;
  if(cache){const cached=await cache.match(cacheReq).catch(()=>null);if(cached)return cached;}
  try{
    let csv=null;
    for(const source of SOURCES){
      const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),14000);
      try{
        const fetched=await fetch(source,{headers:{Accept:'text/csv'},signal:ctl.signal,
          cf:{cacheTtl:86400,cacheEverything:true}});
        if(!fetched.ok)continue;
        csv=await fetched.text();break;
      }catch(error){/* next official mirror */}
      finally{clearTimeout(timer);}
    }
    if(!csv)throw Error('Fonte OurAirports indisponível.');
    const runways=airportRunways(csv,icao);
    const result=response({icao,runways,source:'OurAirports',headings:'true'});
    if(cache)await cache.put(cacheReq,result.clone()).catch(()=>{});
    return result;
  }catch(error){return response({error:'Não foi possível consultar os rumos das pistas no momento.'},503);}
}
