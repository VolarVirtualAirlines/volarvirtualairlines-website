/* VOLAR Weather Center V1.11 — Weak Wind Runway Tendency
 * Complementa o módulo volar-runway-wind.js SEM modificá-lo.
 * Calcula somente a tendência matemática para vento DIRECIONAL fraco (0 < kt <= 3).
 * Nunca determina pista em uso, nem usa a base de preferências operacionais para eleger uma pista.
 */
(function(global){
  'use strict';
  const MAX_WEAK_KT=3;
  const degToRad=Math.PI/180;
  const norm=n=>((n%360)+360)%360;
  const present=v=>v!==null&&v!==undefined&&String(v).trim()!=='';
  const pick=(obj,keys)=>{
    for(const key of keys){if(obj&&present(obj[key]))return obj[key];}
    return null;
  };
  function angle(v){
    if(!present(v))return null;
    const n=Number(String(v).trim().replace(',','.'));
    return Number.isFinite(n)&&n>=0&&n<=360?norm(n):null;
  }
  function readWind(m){
    const speed=present(m?.wspd)?Number(m.wspd):NaN;
    const raw=String(m?.wdir??'').trim().toUpperCase();
    if(!Number.isFinite(speed)||speed<0)return {status:'unknown'};
    if(speed===0)return {status:'calm'};
    if(raw==='VRB'||raw==='VAR')return {status:'variable'};
    if(!/^\d{1,3}$/.test(raw)||Number(raw)>360||Number(raw)===0)return {status:'unknown-direction'};
    if(speed>MAX_WEAK_KT)return {status:'normal'};
    const gust=present(m?.wgst)?Number(m.wgst):null;
    return {status:'weak-directional',speed,direction:norm(Number(raw)),gust:Number.isFinite(gust)?gust:null};
  }
  function normalizeIdent(value){
    if(!present(value))return null;
    const s=String(value).trim().toUpperCase().replace(/^RWY\s*/,'').replace(/\s+/g,'');
    const match=/^(0?[1-9]|[12][0-9]|3[0-6])([LRC]?)$/.exec(s);
    if(!match)return null;
    return String(Number(match[1])).padStart(2,'0')+match[2];
  }
  function numericIdentHeading(name){
    const m=/^(\d\d)/.exec(name||'');
    return m?norm(Number(m[1])*10):null;
  }
  // Rumos verdadeiros explícitos são preferidos. A numeração da cabeceira é
  // magnética: usá-la como rumo verdadeiro é apenas uma APROXIMAÇÃO, sinalizada na interface.
  const trueFields=['heading_degT','headingDegT','heading_true','headingTrue','true_heading','trueHeading','bearing_true','bearingTrue','bearing_degT'];
  const genericFields=['heading_deg','headingDeg','heading','bearing','course','direction','azimuth','true_course'];
  const leftFields=['le_ident','leIdent','low_ident','lowIdent','end1_ident','end1Ident','primary_ident','primaryIdent'];
  const rightFields=['he_ident','heIdent','high_ident','highIdent','end2_ident','end2Ident','secondary_ident','secondaryIdent'];
  const leftTrue=['le_heading_degT','leHeadingDegT','le_heading_true','leHeadingTrue','le_true_heading','leTrueHeading','end1_heading_degT'];
  const rightTrue=['he_heading_degT','heHeadingDegT','he_heading_true','heHeadingTrue','he_true_heading','heTrueHeading','end2_heading_degT'];
  function decodeHeading(item,keys,ordinary){
    const t=angle(pick(item,keys));
    if(t!==null)return {heading:t,source:'true'};
    const g=angle(pick(item,ordinary));
    if(g!==null)return {heading:g,source:'unverified'};
    return null;
  }
  function isClosed(row){
    const v=pick(row,['closed','is_closed','isClosed','runway_closed','runwayClosed']);
    return v===true||v===1||/^(1|true|yes|y)$/i.test(String(v??''));
  }
  function getRunwayArray(payload){
    if(Array.isArray(payload))return payload;
    if(Array.isArray(payload?.runways))return payload.runways;
    if(Array.isArray(payload?.ends))return payload.ends;
    if(Array.isArray(payload?.pistas))return payload.pistas;
    if(Array.isArray(payload?.data?.runways))return payload.data.runways;
    if(Array.isArray(payload?.data))return payload.data;
    if(Array.isArray(payload?.items))return payload.items;
    if(Array.isArray(payload?.results))return payload.results;
    return [];
  }
  function endsFrom(row){
    const ends=[];
    const add=(name,heading,source)=>{
      const id=normalizeIdent(name);
      if(!id)return;
      ends.push({name:id,heading,source});
    };
    if(typeof row==='string'){
      const names=row.toUpperCase().replace(/^RWY\s*/,'').split(/[\/\s,]+/).map(normalizeIdent).filter(Boolean);
      for(const name of names)add(name,null,null);
      return ends;
    }
    if(!row||typeof row!=='object'||isClosed(row))return ends;
    const l=normalizeIdent(pick(row,leftFields));
    const r=normalizeIdent(pick(row,rightFields));
    if(l||r){
      const lh=decodeHeading(row,leftTrue,['le_heading','leHeading','end1_heading','end1Heading']);
      const rh=decodeHeading(row,rightTrue,['he_heading','heHeading','end2_heading','end2Heading']);
      if(l)add(l,lh?.heading??(rh?norm(rh.heading+180):null),lh?.source??(rh?rh.source:null));
      if(r)add(r,rh?.heading??(lh?norm(lh.heading+180):null),rh?.source??(lh?lh.source:null));
      return ends;
    }
    if(Array.isArray(row.ends)){
      for(const end of row.ends)ends.push(...endsFrom(end));
      if(ends.length)return ends;
    }
    if(row.le||row.he){
      const fallback=decodeHeading(row,trueFields,genericFields);
      const left=typeof row.le==='string'?normalizeIdent(row.le):null;
      const right=typeof row.he==='string'?normalizeIdent(row.he):null;
      if(left)add(left,fallback?.heading??null,fallback?.source??null);
      else if(row.le)ends.push(...endsFrom(row.le));
      if(right)add(right,fallback?norm(fallback.heading+180):null,fallback?.source??null);
      else if(row.he)ends.push(...endsFrom(row.he));
      if(ends.length)return ends;
    }
    const name=pick(row,['ident','runway_ident','runwayIdent','name','runway','rwy','designation','id','number','label']);
    const names=String(name??'').replace(/^RWY\s*/i,'').split(/[\/\s,]+/).map(normalizeIdent).filter(Boolean);
    const head=decodeHeading(row,trueFields,genericFields);
    if(names.length>=1){
      add(names[0],head?.heading??null,head?.source??null);
      if(names.length>=2){
        const back=decodeHeading(row,['opposite_heading_degT','oppositeHeadingDegT','reciprocal_heading_degT','reciprocalHeadingDegT'],['opposite_heading','oppositeHeading']);
        add(names[1],back?.heading??(head?norm(head.heading+180):null),back?.source??head?.source??null);
      }
    }
    return ends;
  }
  function headings(payload){
    const rows=getRunwayArray(payload);
    const all=[];
    for(const row of rows){
      for(const end of endsFrom(row)){
        let heading=end.heading;
        let source=end.source;
        if(heading===null||heading===undefined){
          heading=numericIdentHeading(end.name);
          source='approximate';
        }
        if(heading===null)continue;
        const key=end.name;
        const existing=all.find(e=>e.name===key);
        const rank=x=>x==='true'?3:x==='unverified'?2:1;
        if(!existing)all.push({...end,heading,source});
        else if(rank(source)>rank(existing.source))Object.assign(existing,{heading,source});
      }
    }
    return all;
  }
  function calculate(m,payload){
    const wind=readWind(m);
    if(wind.status!=='weak-directional')return {status:wind.status};
    const ends=headings(payload);
    if(!ends.length)return {status:'runways-unavailable',wind};
    const calculated=ends.map(end=>{
      const delta=((wind.direction-end.heading+540)%360)-180;
      const head=wind.speed*Math.cos(delta*degToRad);
      const cross=Math.abs(wind.speed*Math.sin(delta*degToRad));
      return {...end,head,cross};
    }).sort((a,b)=>b.head-a.head||a.name.localeCompare(b.name));
    const first=calculated[0];
    // Agrupar somente cabeceiras paralelas com o mesmo prefixo 01..36 e diferença
    // de componente <=0,15 kt. Nunca agrupar pistas em direções distintas.
    const companions=calculated.filter(item=>item.name.slice(0,2)===first.name.slice(0,2)&&Math.abs(item.head-first.head)<=0.15);
    companions.sort((a,b)=>a.name.localeCompare(b.name));
    const label=companions.map(x=>x.name).join(' / ');
    const approximate=companions.some(x=>x.source!=='true');
    return {status:'ok',wind,runway:label,head:first.head,cross:first.cross,heading:first.heading,
      headingsSource:approximate?'approximate':'true',all:calculated,companions};
  }
  function el(tag,cls,value){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(value!==undefined)node.textContent=value;
    return node;
  }
  function format(n){return Math.abs(n).toFixed(1).replace('.',',');}
  function render(target,result){
    if(result?.status!=='ok')return false;
    target.classList.remove('vrw-runway-layout');
    target.replaceChildren();
    target.append(el('div','vrw-subtitle','PISTA MAIS FAVORÁVEL AO VENTO'));
    const top=el('div','vrw-weak-top');
    top.append(el('strong','vrw-ident',result.runway));
    top.append(el('span','vrw-weak-tag','TENDÊNCIA FRACA'));
    target.append(top);
    const wind=result.wind;
    target.append(el('p','vrw-weak-summary',
      `Vento ${String(wind.direction).padStart(3,'0')}° / ${wind.speed} kt. `+
      'Cabeceira com maior componente de proa calculada para a observação.'));
    const grid=el('div','vrw-grid');
    const addMetric=(label,value)=>{
      const box=el('div');box.append(el('small','',label),el('strong','',value));grid.append(box);
    };
    addMetric(result.head>=0?'Vento de proa':'Vento de cauda',format(result.head)+' kt'+(result.head<0?' (cauda)':''));
    addMetric('Vento de través',format(result.cross)+' kt');
    target.append(grid);
    target.append(el('p','vrw-weak-notice',
      'Indicação apenas matemática: com vento tão fraco, a diferença entre cabeceiras pode ser operacionalmente irrelevante. ' +
      'Não representa a pista em uso. Confirme ATIS/ATC e restrições locais.'));
    if(wind.gust!==null&&wind.gust>wind.speed){
      target.append(el('p','vrw-weak-caution',`Atenção: rajadas de ${wind.gust} kt reportadas. A tendência acima considera somente o vento sustentado.`));
    }
    target.append(el('p','vrw-weak-source',result.headingsSource==='true'
      ?'Rumos verdadeiros das pistas fornecidos pela base de pistas (OurAirports).'
      :'Rumos aproximados: a direção de algumas pistas foi estimada pelo número magnético da cabeceira ou por campo sem referência explícita. Componentes aproximados; conferir cartas e dados oficiais.'));
    return true;
  }
  global.VolarRunwayWeakWind=Object.freeze({readWind,calculate,render});
})(window);
