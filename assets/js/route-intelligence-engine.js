/* Volar Route Intelligence 1.2.2 — pure engine; simulation only. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.VolarRouteEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const code=v=>String(v??'').trim().toUpperCase();
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const validICAO=v=>/^[A-Z]{4}$/.test(code(v));
const active=v=>['true','1','yes','active'].includes(norm(v));
const pair=(a,b)=>code(a)+'>'+code(b);
function csv(text){
  const rows=[];let row=[],field='',quoted=false;
  text=String(text??'').replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){const c=text[i];
    if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
    else if(c===','&&!quoted){row.push(field.trim());field='';}
    else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field.trim());if(row.some(Boolean)&&!row[0].startsWith('#'))rows.push(row);row=[];field='';}
    else field+=c;
  }
  if(quoted)throw Error('CSV inválido: aspas não fechadas.');
  row.push(field.trim());if(row.some(Boolean)&&!row[0].startsWith('#'))rows.push(row);
  if(!rows.length)throw Error('CSV vazio.');
  const head=rows.shift().map(norm);
  if(new Set(head).size!==head.length||head.some(x=>!x))throw Error('Cabeçalho CSV inválido.');
  return {head,rows:rows.map(r=>{if(r.length!==head.length)throw Error('Linha CSV inconsistente.');return Object.fromEntries(head.map((h,i)=>[h,r[i]]));})};
}
function parseRoutes(text,company='VVX'){
  const {head,rows}=csv(text);
  const required=['number','dep','arr','type','duration','airframes','active'];
  if(required.some(x=>!head.includes(x)))throw Error('Malha oficial com colunas ausentes.');
  return rows.filter(r=>active(r.active)).map(r=>{
    const dep=code(r.dep),arr=code(r.arr),number=String(r.number??'').trim(), type=norm(r.type),duration=Number(r.duration);
    if(!validICAO(dep)||!validICAO(arr)||dep===arr||!number)throw Error('Rota ativa com identificação inválida.');
    return {company,number,dep,arr,type,duration:Number.isFinite(duration)&&duration>0?duration:null,airframes:String(r.airframes??'').split(',').map(code).filter(Boolean)};
  });
}
function category(record){return norm(record.purpose)==='cargo'?'cargo':['C750','E55P'].includes(code(record.icao))?'exec':'pax';}
function fleet(data){
  if(data?.success!==true||!Array.isArray(data.aircraft)||data.complete!==true)throw Error('Frota indisponível ou consulta incompleta.');
  if((Number.isFinite(Number(data.totalResults))&&data.totalResults!=null&&Number(data.totalResults)!==data.aircraft.length)||(Number.isFinite(Number(data.received))&&data.received!=null&&Number(data.received)!==data.aircraft.length))throw Error('Contagem da frota inconsistente.');
  return data.aircraft.map(x=>({id:String(x.id??''),name:String(x.name??'').trim(),model:String(x.model??'').trim(),icao:code(x.icao),location:code(x.location),purpose:category(x)})).filter(x=>/^[A-Z0-9]{2,6}$/.test(x.icao));
}
function models(records){const m=new Map();for(const x of records){if(!m.has(x.icao))m.set(x.icao,{icao:x.icao,model:x.model,count:0,locations:new Set()});const r=m.get(x.icao);r.count++;if(validICAO(x.location))r.locations.add(x.location);}return [...m.values()].sort((a,b)=>a.icao.localeCompare(b.icao));}
function catalog(data){if(!data||!Array.isArray(data.airports)||!data.airports.length)throw Error('Base mundial inválida.');const m=new Map();for(const a of data.airports){if(validICAO(a.i)&&Number.isFinite(a.lat)&&Number.isFinite(a.lon)&&Array.isArray(a.r)&&!m.has(a.i))m.set(a.i,a);}return m;}
function compatible(a,p){if(!a||!p||!Number.isFinite(p.runwayM)||!Number.isFinite(p.widthM))return false;return a.r.some(r=>r[0]>=p.runwayM&&r[1]>=p.widthM&&r[2]==='paved');}
// Only a model explicitly listed by the selected company's active schedule
// can bypass heuristic checks. Blank airframes and VVX references for VAX
// retain the standard filter.
function explicitOfficial(r,company,aircraft){return !!company&&r.company===company&&r.airframes.includes(aircraft);}
function origins(records,aircraft,catalog,profile,operation='all',{routes=[],company=''}={}){
  const groups=new Map();
  const authorized=new Set(routes.filter(r=>explicitOfficial(r,company,aircraft)&&r.duration>0&&catalog.has(r.arr)).map(r=>r.dep+'|'+r.type));
  for(const x of records){if(x.icao!==aircraft||!x.purpose||(operation!=='all'&&x.purpose!==operation)||!validICAO(x.location))continue;
    const a=catalog.get(x.location);if(!a)continue;
    const strict=compatible(a,profile);
    if(!strict&&!authorized.has(a.i+'|'+x.purpose))continue;
    if(!groups.has(a.i))groups.set(a.i,{airport:a,aircraft:[],officialOnly:!strict});
    groups.get(a.i).aircraft.push(x);
  }return [...groups.values()].sort((a,b)=>a.airport.i.localeCompare(b.airport.i));
}
function geoFilter(o,f){const a=o.airport;return (!f.country||a.c===f.country)&&(!f.region||a.s===f.region)&&(!f.city||norm(a.city)===norm(f.city))&&(!f.origin||a.i===f.origin);}
function distance(a,b){const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlon=(b.lon-a.lon)*rad,x=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;return 3440.065*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,x))));}
function estimate(nm,p){const planned=nm*p.routeFactor;return Math.ceil((planned/p.cruiseKt)*60+p.phaseMin);}
function routeTypeMatches(r,x){return r.type===x.purpose;}
function runwayWarning(a,p,role){
  if(compatible(a,p))return null;
  const longest=a.r.filter(r=>r[2]==='paved'&&Number.isFinite(r[0])&&Number.isFinite(r[1])).sort((a,b)=>b[0]-a[0]||b[1]-a[1])[0];
  return {kind:'runway',role,icao:a.i,runway:longest?{length:longest[0],width:longest[1]}:null,minLength:p.runwayM,minWidth:p.widthM};
}
function technicalWarnings(dep,arr,nm,p){
  const warnings=[runwayWarning(dep,p,'origin'),runwayWarning(arr,p,'destination')].filter(Boolean);
  if(nm*p.routeFactor>p.rangeNm)warnings.push({kind:'range',estimatedNm:nm*p.routeFactor,maxNm:p.rangeNm});
  return warnings;
}
function search({company,aircraft,records,airports,profile,routes,filters,includeFree=false,limit=200}){
  if(!profile||!Array.isArray(routes)||!Array.isArray(records)||!airports?.size)throw Error('Dados de planejamento indisponíveis.');
  if(!Number.isFinite(filters.target)||filters.target<=0||!Number.isFinite(filters.tolerance)||filters.tolerance<0)throw Error('Informe uma duração válida.');
  const lo=Math.max(1,filters.target-filters.tolerance),hi=filters.target+filters.tolerance;
  const source=origins(records,aircraft,airports,profile,filters.operation,{routes,company}).filter(o=>geoFilter(o,filters));
  const sourceMap=new Map(source.map(o=>[o.airport.i,o]));
  const officialPairs=new Set(routes.map(r=>pair(r.dep,r.arr)));
  const allowed=(d,nm)=>d>=lo&&d<=hi&&nm*profile.routeFactor<=profile.rangeNm;
  const sort=(a,b)=>Math.abs(a.duration-filters.target)-Math.abs(b.duration-filters.target)||a.dep.i.localeCompare(b.dep.i)||a.arr.i.localeCompare(b.arr.i)||String(a.number??'').localeCompare(String(b.number??''));
  const result=[],free=[];let officialCount=0,referenceCount=0,freeCount=0;
  const eligibleDest=new Map([...airports].filter(([,a])=>compatible(a,profile)));
  for(const r of routes){
    const o=sourceMap.get(r.dep),dest=airports.get(r.arr);
    if(!o||!dest||!r.duration||(r.airframes.length&&!r.airframes.includes(aircraft)))continue;
    if(r.duration<lo||r.duration>hi)continue;
    if(r.company!==company&&!(company==='VAX'&&r.company==='VVX'))continue;
    const authorized=explicitOfficial(r,company,aircraft);
    const available=o.aircraft.filter(x=>routeTypeMatches(r,x));
    if(!available.length)continue;
    const nm=distance(o.airport,dest);
    const warnings=authorized?technicalWarnings(o.airport,dest,nm,profile):[];
    if(!authorized&&(!compatible(o.airport,profile)||!eligibleDest.has(r.arr)||!allowed(r.duration,nm)))continue;
    const kind=r.company===company?'official':'reference';if(kind==='official')officialCount++;else referenceCount++;
    result.push({kind,company,sourceCompany:r.company,dep:o.airport,arr:dest,nm,duration:r.duration,number:r.number,type:r.type,aircraft:available,warnings});
  }
  result.sort((a,b)=>(a.kind==='official'?0:1)-(b.kind==='official'?0:1)||sort(a,b));
  // Never reclassify a direction already on the active schedule as a Free Flight.
  if(includeFree||!result.length){
    for(const o of source.filter(o=>!o.officialOnly))for(const [icao,dest] of eligibleDest){
      if(icao===o.airport.i||officialPairs.has(pair(o.airport.i,icao)))continue;
      const nm=distance(o.airport,dest);if(nm<10)continue;
      const duration=estimate(nm,profile);if(!allowed(duration,nm))continue;
      freeCount++;free.push({kind:'free',company,dep:o.airport,arr:dest,nm,duration,block:duration+profile.taxiMin,type:o.aircraft.length&&new Set(o.aircraft.map(a=>a.purpose)).size===1?o.aircraft[0].purpose:'mixed',aircraft:o.aircraft});
      // Keep a bounded working set for worldwide searches.
      if(free.length>=limit*4){free.sort(sort);free.length=limit;}
    }
    free.sort(sort);
  }
  return {routes:result.slice(0,limit).concat(free.slice(0,limit)),officialCount,referenceCount,freeCount,origins:source.length,total:officialCount+referenceCount+freeCount,lo,hi};
}
function track(a,b,segments=80){const rad=Math.PI/180,vec=x=>[Math.cos(x.lat*rad)*Math.cos(x.lon*rad),Math.cos(x.lat*rad)*Math.sin(x.lon*rad),Math.sin(x.lat*rad)],u=vec(a),v=vec(b),d=Math.acos(Math.max(-1,Math.min(1,u.reduce((s,x,i)=>s+x*v[i],0)))),pts=[];let prev=a.lon;for(let i=0;i<=segments;i++){let t=i/segments;let w;if(Math.abs(Math.sin(d))<1e-8){w=u.map((x,j)=>x*(1-t)+v[j]*t);}else w=u.map((x,j)=>(x*Math.sin((1-t)*d)+v[j]*Math.sin(t*d))/Math.sin(d));let lat=Math.atan2(w[2],Math.hypot(w[0],w[1]))/rad,lon=Math.atan2(w[1],w[0])/rad;while(lon-prev>180)lon-=360;while(lon-prev<-180)lon+=360;pts.push([lat,lon]);prev=lon;}return pts;}
return {code,norm,active,csv,parseRoutes,fleet,models,catalog,compatible,origins,geoFilter,distance,estimate,search,track};
});
