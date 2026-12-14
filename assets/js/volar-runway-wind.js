/* VOLAR Weather Intelligence | Runway Wind v1.2
   NOAA METAR (true wind) + OurAirports runway true headings.
   Advisory ONLY: not ATIS/ATC, not verified operational runway. */
(function (root) {
  'use strict';
  const cache=new Map(), TTL=12*60*60*1000;
  function safe(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function finite(v){if(v===null||v===undefined||v==='')return null;const n=Number(v);return Number.isFinite(n)?n:null;}
  function degrees(v){return (v%360+360)%360;}
  function metarAge(m){const t=m?.observed?Date.parse(m.observed):NaN;return Number.isFinite(t)?Date.now()-t:null;}
  async function load(icao){
    if(!/^[A-Z0-9]{4}$/.test(String(icao||'')))throw Error('ICAO inválido.');
    const code=icao.toUpperCase(),old=cache.get(code);
    if(old&&old.expires>Date.now())return old.data;
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),16000);
    try{
      const res=await fetch('/api/volar-runways?icao='+encodeURIComponent(code),{headers:{Accept:'application/json'},signal:ctl.signal});
      const data=await res.json().catch(()=>({}));
      if(!res.ok||data?.error)throw Error(data.error||'Base de pistas indisponível.');
      if(data.icao!==code||!Array.isArray(data.runways))throw Error('Resposta de pistas inválida.');
      cache.set(code,{data,expires:Date.now()+TTL});return data;
    }finally{clearTimeout(timer);}
  }
  function compute(m,runwayData){
    const speed=finite(m?.wspd),from=finite(m?.wdir),gust=finite(m?.wgst);
    if(speed===null)return {status:'unknown',text:'METAR sem velocidade de vento disponível.'};
    if(speed<3)return {status:'calm',text:'Vento calmo ou muito fraco. Não há preferência significativa de cabeceira pelo vento.'};
    if(from===null||from<0||from>360)return {status:'variable',text:'Vento de direção variável/indisponível. Não é possível sugerir uma cabeceira com segurança.'};
    if(!runwayData||!Array.isArray(runwayData.runways)||!runwayData.runways.length)return {status:'missing',text:'Não há cabeceiras com rumos válidos disponíveis na base OurAirports para este ICAO.'};
    const candidates=runwayData.runways.map(r=>{
      const heading=finite(r.headingTrue);
      if(heading===null||heading<0||heading>360)return null;
      const theta=(degrees(from)-degrees(heading))*Math.PI/180;
      const head=speed*Math.cos(theta),cross=speed*Math.sin(theta);
      return {ident:r.ident,heading,head,cross,speed,gust,other:r.other||null,lengthFt:finite(r.lengthFt)};
    }).filter(Boolean);
    if(!candidates.length)return {status:'missing',text:'Não existem rumos verdadeiros confiáveis cadastrados para as cabeceiras deste aeroporto.'};
    candidates.sort((a,b)=>b.head-a.head||Math.abs(a.cross)-Math.abs(b.cross)||b.lengthFt-a.lengthFt||a.ident.localeCompare(b.ident));
    const best=candidates[0];
    const equivalent=candidates.filter(c=>c.ident!==best.ident&&Math.abs(c.head-best.head)<.5&&Math.abs(Math.abs(c.cross)-Math.abs(best.cross))<.5);
    return {status:'ready',best,equivalent,windFrom:from,windSpeed:speed,gust,stale:(metarAge(m)??0)>7200000};
  }
  function shortKnots(n){return Math.abs(n).toFixed(1).replace('.',',')+' kt';}
  function panel(m,runways){
    const data=compute(m,runways);
    if(data.status!=='ready')return '<div class="vrw-subtitle">PISTA MAIS FAVORÁVEL AO VENTO</div>'+
      '<p class="vrw-empty">'+safe(data.text)+'</p>'+
      '<p class="vrw-note">Fonte das pistas: OurAirports. Pista em uso: confirmar ATIS/ATC.</p>';
    const b=data.best;
    const head=b.head>=0?'Proa':'Cauda';
    const crossSide=Math.abs(b.cross)<.5?'—':b.cross>0?'da direita':'da esquerda';
    const gustCross=data.gust!==null&&data.gust>data.windSpeed?
      ' · com rajada: '+shortKnots(data.gust*Math.sin((data.windFrom-b.heading)*Math.PI/180))+' de través':' ';
    const alt=data.equivalent.length?' · Alternativa(s) equivalente(s): '+data.equivalent.slice(0,4).map(x=>safe(x.ident)).join(', '):'';
    return '<div class="vrw-head"><div><div class="vrw-subtitle">PISTA MAIS FAVORÁVEL AO VENTO</div>'+
      '<div class="vrw-primary"><span class="vrw-ident">'+safe(b.ident)+'</span><span class="vrw-wind">Vento '+
      String(Math.round(data.windFrom)).padStart(3,'0')+'° / '+safe(data.windSpeed)+' kt</span></div></div></div>'+
      '<div class="vrw-grid"><div><small>'+head+'</small><strong>'+shortKnots(b.head)+'</strong></div>'+
      '<div><small>Través '+crossSide+'</small><strong>'+shortKnots(b.cross)+'</strong></div></div>'+
      (data.gust!==null&&data.gust>data.windSpeed?'<p class="vrw-extra">Rajadas: '+safe(data.gust)+' kt'+gustCross+'</p>':'')+
      (alt?'<p class="vrw-extra">'+alt.slice(3)+'</p>':'')+
      '<p class="vrw-note">Estimativa pelo vento observado e rumos verdadeiros das pistas (OurAirports). '+
      (data.stale?'⚠ METAR com mais de 2 horas. ':'')+
      'Não indica a pista em uso nem considera NOTAM, ATIS, ATC, comprimento, procedimentos ou limitações da aeronave.</p>';
  }
  // V1.1 — rosa dos ventos compartilhada entre Weather Center e Live Operations.
  // METAR: direção DE ONDE o vento vem; seta indica PARA ONDE ele sopra.
  function compass(data){
    if(data?.status!=='ready')return '';
    const heading=finite(data.best?.heading),from=finite(data.windFrom);
    if(heading===null||from===null)return '';
    const to=degrees(from+180);
    const point=(r,a)=>{const rad=a*Math.PI/180;return [180+r*Math.sin(rad),180-r*Math.cos(rad)];};
    const fmt=n=>Number(n).toFixed(2);
    const aLabel=name=>safe(name||'');
    let ticks='';
    for(let d=0;d<360;d+=5){
      const major=d%30===0,medium=!major&&d%10===0;
      const [x1,y1]=point(136,d),[x2,y2]=point(major?151:(medium?146:142),d);
      ticks+='<line x1="'+fmt(x1)+'" y1="'+fmt(y1)+'" x2="'+fmt(x2)+'" y2="'+fmt(y2)+'" stroke="'+(major?'#6f93aa':(medium?'#486b82':'#31566e'))+'" stroke-width="'+(major?1.6:(medium?1.15:.85))+'"/>';
    }
    let numbers='';
    const bearingLabels=[{b:330,t:'33'},{b:30,t:'3'},{b:60,t:'6'},{b:120,t:'12'},{b:150,t:'15'},{b:210,t:'21'},{b:240,t:'24'},{b:300,t:'30'}];
    bearingLabels.forEach(({b,t})=>{
      const [x,y]=point(121,b);
      numbers+='<text x="'+fmt(x)+'" y="'+fmt(y+7)+'" text-anchor="middle" font-size="12" fill="#86a9bd" opacity=".95">'+t+'</text>';
    });
    const label=(bearing,name)=>{
      if(!name)return '';
      const [x,y]=point(108,bearing),[ox,oy]=point(18,bearing+90);
      const w=Math.max(36,String(name).length*9+12);
      return '<g transform="translate('+fmt(x+ox-180)+' '+fmt(y+oy-180)+')">'+
        '<rect x="'+fmt(-w/2)+'" y="-13" width="'+fmt(w)+'" height="26" rx="7" fill="#123652" stroke="#8fd3f4" stroke-width="1"/>'+
        '<text text-anchor="middle" dominant-baseline="middle" fill="#effcff" font-size="12" font-weight="800">'+aLabel(name)+'</text></g>';
    };
    const [windStartX,windStartY]=point(148,from);
    const [windEndX,windEndY]=point(148,to);
    // MetaTAF-like visual expectation from the user: threshold identifiers displayed
    // in the visual direction of operation. This intentionally places the preferred
    // runway ident on the opposite side of the threshold geometry for easier reading.
    const preferred=aLabel(data.best.ident),opposite=aLabel(data.best.other);
    const preferredBearing=degrees(heading+180), oppositeBearing=heading;
    return '<div class="vrw-compass" role="img" aria-label="Rosa dos ventos: pista '+preferred+
      ', rumo verdadeiro '+Math.round(heading)+' graus. Vento vem de '+Math.round(from)+
      ' graus e sopra para '+Math.round(to)+' graus, cruzando o eixo da pista.">'+
      '<div class="vrw-compass-title">ORIENTAÇÃO DA PISTA E VENTO</div>'+
      '<svg viewBox="0 0 360 360" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'+
      '<defs><marker id="vrw-compass-tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto">'+
      '<path d="M0 0 L10 5 L0 10 Z" fill="#ffd17b"/></marker></defs>'+
      '<circle cx="180" cy="180" r="153" fill="#0b253a" stroke="#376480" stroke-width="1.4"/>'+
      '<circle cx="180" cy="180" r="136" fill="none" stroke="#254f6a" stroke-width="1"/>'+
      '<line x1="180" y1="28" x2="180" y2="332" stroke="#31586f" stroke-width="1.2" opacity=".9"/>'+ticks+numbers+
      '<text x="180" y="18" text-anchor="middle" font-size="21" fill="#e7f6ff">N</text>'+
      '<text x="344" y="188" text-anchor="middle" font-size="20" fill="#aecad9">E</text>'+
      '<text x="180" y="355" text-anchor="middle" font-size="20" fill="#aecad9">S</text>'+
      '<text x="16" y="188" text-anchor="middle" font-size="20" fill="#aecad9">W</text>'+
      '<g transform="rotate('+fmt(heading)+' 180 180)">'+
      '<rect x="161" y="76" width="38" height="208" rx="4" fill="#071017" stroke="#e8f3fb" stroke-width="2"/>'+
      '<path d="M180 93 L180 267" stroke="#f3f8fb" stroke-width="2.5" stroke-dasharray="12 11"/>'+
      '<path d="M164 91 H196 M164 94 H196 M164 97 H196 M164 263 H196 M164 266 H196 M164 269 H196" stroke="#fff" stroke-width="2"/>'+
      '</g>'+
      label(preferredBearing,preferred)+label(oppositeBearing,opposite)+
      '<line x1="'+fmt(windStartX)+'" y1="'+fmt(windStartY)+'" x2="'+fmt(windEndX)+'" y2="'+fmt(windEndY)+'" stroke="#ffd17b" stroke-width="3" stroke-linecap="round" opacity=".98" marker-end="url(#vrw-compass-tip)"/>'+
      '</svg><div class="vrw-compass-caption"><span><i></i>Vento</span><span class="runway"><i></i>Eixo da pista</span></div>'+
      '<div class="vrw-compass-foot">Vento vindo de '+Math.round(from)+'° · fluxo para '+Math.round(to)+'° · Rumos verdadeiros</div></div>';
  }
  root.VolarRunwayWind={load,compute,panel,compass};
})(window);
