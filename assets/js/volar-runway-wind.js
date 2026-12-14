/* VOLAR Weather Intelligence | Runway Wind v1.0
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
  root.VolarRunwayWind={load,compute,panel};
})(window);
