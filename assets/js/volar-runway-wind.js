/* VOLAR Weather Intelligence | Runway Wind v1.8 · Agrupamento de pistas paralelas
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
    const equivalent=candidates.filter(c=>c.ident!==best.ident&&Math.abs((degrees(c.heading-best.heading)+180)%360-180)<=8&&Math.abs(c.head-best.head)<.5&&Math.abs(Math.abs(c.cross)-Math.abs(best.cross))<.5);
    const preferredGroup=[best,...equivalent];
    const sortIdent=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true,sensitivity:'base'});
    const preferredIdents=[...new Set(preferredGroup.map(c=>c.ident).filter(Boolean))].sort(sortIdent);
    const oppositeIdents=[...new Set(preferredGroup.map(c=>c.other).filter(Boolean))].sort(sortIdent);
    return {status:'ready',best,equivalent,preferredGroup,preferredIdents,oppositeIdents,windFrom:from,windSpeed:speed,gust,stale:(metarAge(m)??0)>7200000};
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
    const preferredLabel=(data.preferredIdents&&data.preferredIdents.length?data.preferredIdents:[b.ident]).join(' / ');
    const oppositeLabel=(data.oppositeIdents&&data.oppositeIdents.length?data.oppositeIdents.join(' / '):'');
    return '<div class="vrw-head"><div><div class="vrw-subtitle">PISTA MAIS FAVORÁVEL AO VENTO</div>'+
      '<div class="vrw-primary"><span class="vrw-ident">'+safe(preferredLabel)+'</span><span class="vrw-wind">Vento '+
      String(Math.round(data.windFrom)).padStart(3,'0')+'° / '+safe(data.windSpeed)+' kt</span></div></div></div>'+
      '<div class="vrw-grid"><div><small>'+head+'</small><strong>'+shortKnots(b.head)+'</strong></div>'+
      '<div><small>Través '+crossSide+'</small><strong>'+shortKnots(b.cross)+'</strong></div></div>'+
      (data.gust!==null&&data.gust>data.windSpeed?'<p class="vrw-extra">Rajadas: '+safe(data.gust)+' kt'+gustCross+'</p>':'')+
      (oppositeLabel?'<p class="vrw-extra">Cabeceira(s) oposta(s): '+safe(oppositeLabel)+'</p>':'')+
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
    const preferred=aLabel((data.preferredIdents&&data.preferredIdents.length?data.preferredIdents:[data.best.ident]).join('/'));
    const opposite=aLabel((data.oppositeIdents&&data.oppositeIdents.length?data.oppositeIdents:[data.best.other]).join('/'));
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
  // V7.6.33 / V1.5 — Decodificação educativa dos grupos de tempo presente
  // no formato METAR, sem alterar o texto original fornecido pela NOAA.
  const WX_DESCRIPTORS={MI:'Raso',PR:'Parcial',BC:'Em bancos',DR:'Baixo, levantado pelo vento',
    BL:'Soprado pelo vento',SH:'Pancadas',TS:'Trovoada',FZ:'Congelante'};
  const WX_PRECIP={DZ:'Chuvisco',RA:'Chuva',SN:'Neve',SG:'Grãos de neve',IC:'Cristais de gelo',
    PL:'Pelotas de gelo',GR:'Granizo',GS:'Granizo pequeno / pellets de neve',UP:'Precipitação desconhecida'};
  const WX_OBSC={BR:'Névoa úmida',FG:'Nevoeiro',FU:'Fumaça',VA:'Cinzas vulcânicas',
    DU:'Poeira em suspensão',SA:'Areia',HZ:'Névoa seca',PY:'Borrifo de água'};
  const WX_OTHER={PO:'Redemoinhos de poeira/areia',SQ:'Rajadas súbitas (squall)',
    FC:'Nuvem-funil / tornado / tromba-d’água',SS:'Tempestade de areia',DS:'Tempestade de poeira'};
  const WX_PHEN={...WX_PRECIP,...WX_OBSC,...WX_OTHER};
  const WX_GLOSSARY=[
    ['Intensidade e proximidade',[['-','Precipitação fraca'],['+','Precipitação forte'],['VC','Nas proximidades do aeroporto'],['RE','Ocorrido recentemente']]],
    ['Descritores',Object.entries(WX_DESCRIPTORS)],
    ['Precipitação',Object.entries(WX_PRECIP)],
    ['Restrição à visibilidade',Object.entries(WX_OBSC)],
    ['Outros fenômenos',Object.entries(WX_OTHER)]
  ];
  function wxGroup(token){
    const original=String(token||'').trim().toUpperCase();
    let t=original,proximity='',intensity='',descriptor='',prefix='';
    const parts=[];
    if(t.startsWith('RE')){proximity='RE';t=t.slice(2);parts.push(['RE','Ocorrido recentemente']);}
    else if(t.startsWith('VC')){proximity='VC';t=t.slice(2);parts.push(['VC','Nas proximidades do aeroporto']);}
    else if(t[0]==='+'||t[0]==='-'){
      intensity=t[0];t=t.slice(1);parts.push([intensity,intensity==='+'?'Precipitação forte':'Precipitação fraca']);
    }
    if(t.length>=2&&WX_DESCRIPTORS[t.slice(0,2)]){
      descriptor=t.slice(0,2);t=t.slice(2);parts.push([descriptor,WX_DESCRIPTORS[descriptor]]);
    }
    const phenomena=[];
    while(t.length>=2){
      const code=t.slice(0,2);t=t.slice(2);
      if(WX_PHEN[code]){phenomena.push(code);parts.push([code,WX_PHEN[code]]);}
      else {parts.push([code,'Código não catalogado']);phenomena.push(code);}
    }
    if(t)parts.push([t,'Código não catalogado']);
    const precip=phenomena.filter(x=>Object.hasOwn(WX_PRECIP,x));
    const others=phenomena.filter(x=>!Object.hasOwn(WX_PRECIP,x));
    let meaning='';
    const joined=precip.map(x=>WX_PRECIP[x].toLowerCase()).join(' e ');
    if(original==='+FC'){meaning='Tornado ou tromba-d’água';if(parts[0])parts[0][1]='Indicativo de tornado ou tromba-d’água';}
    else if(descriptor==='TS')meaning='Trovoada'+(joined?' com '+joined:'');
    else if(descriptor==='SH')meaning='Pancadas'+(joined?' de '+joined:'');
    else if(descriptor==='FZ'&&joined)meaning=joined+' congelante';
    else if(descriptor==='FZ'&&others.includes('FG'))meaning='Nevoeiro congelante';
    else if(descriptor==='BL'&&phenomena.length)meaning=phenomena.map(x=>(WX_PHEN[x]||x).toLowerCase()).join(' e ')+' soprada pelo vento';
    else if(descriptor==='DR'&&phenomena.length)meaning=phenomena.map(x=>(WX_PHEN[x]||x).toLowerCase()).join(' e ')+' levantada pelo vento';
    else if(descriptor==='BC'&&phenomena.includes('FG'))meaning='Bancos de nevoeiro';
    else if(descriptor==='MI'&&phenomena.includes('FG'))meaning='Nevoeiro raso';
    else if(descriptor==='PR'&&phenomena.includes('FG'))meaning='Nevoeiro parcial';
    else meaning=phenomena.map(x=>WX_PHEN[x]||x).join(' e ')||(descriptor?WX_DESCRIPTORS[descriptor]:'Código não catalogado');
    if(others.length&&precip.length&&['TS','SH'].includes(descriptor)){
      meaning+=' e '+others.map(x=>(WX_PHEN[x]||x).toLowerCase()).join(' e ');
    }
    if(intensity&&precip.length&&original!=='+FC'){
      const suffix=precip.length===1&&precip[0]==='DZ'?(intensity==='-'?' fraco':' forte'):(intensity==='-'?' fraca':' forte');
      meaning+=suffix;
    }
    else if(!intensity&&precip.length&&original!=='+FC'){
      // No METAR, ausência de +/- para chuva significa intensidade moderada.
      meaning+=' (intensidade moderada)';
    }
    if(proximity==='VC')meaning+=' nas proximidades';
    if(proximity==='RE')meaning+=' (recente)';
    // Quando há TS, SH, intensidade descreve a precipitação, NÃO a trovoada.
    const note=descriptor==='TS'&&precip.length&&intensity?
      'O sinal '+intensity+' qualifica a precipitação, não a intensidade da trovoada.':'';
    return {raw:original,meaning,parts,note};
  }
  function decodeWx(wx){
    const raw=String(wx??'').trim().toUpperCase();
    if(!raw||raw==='NSW'||raw==='NONE'||raw==='NIL'||raw==='—'||raw==='-')
      return {raw:'',summary:'Nenhum fenômeno significativo informado.',groups:[]};
    const tokens=raw.split(/[\s,;]+/).filter(Boolean).slice(0,12);
    const groups=tokens.map(wxGroup);
    return {raw,groups,summary:groups.map(g=>g.meaning).join(' · ')};
  }
  function wxExplanationHtml(parsed){
    if(!parsed.groups.length)return '<p class="vwx-empty">O METAR consultado não informa fenômenos significativos no momento.</p>';
    return parsed.groups.map(group=>'<div class="vwx-token"><div class="vwx-token-head"><code>'+safe(group.raw)+'</code><strong>'+safe(group.meaning)+'</strong></div>'+
      '<div class="vwx-parts">'+group.parts.map(([code,description])=>'<span><code>'+safe(code)+'</code> '+safe(description)+'</span>').join('')+'</div>'+
      (group.note?'<p class="vwx-note">'+safe(group.note)+'</p>':'')+'</div>').join('');
  }
  function wxGlossaryHtml(){
    return WX_GLOSSARY.map(([title,items])=>'<section class="vwx-glossary-group"><h4>'+safe(title)+'</h4><div class="vwx-glossary-grid">'+
      items.map(([code,description])=>'<div><code>'+safe(code)+'</code> <span>'+safe(description)+'</span></div>').join('')+'</div></section>').join('');
  }
  root.VolarRunwayWind={load,compute,panel,compass,decodeWx,wxExplanationHtml,wxGlossaryHtml};
})(window);
