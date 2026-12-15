/* VOLAR Runway Intelligence V1.10
 * Fonte: /assets/data/runway/volar_runway_preferences_world.csv
 * IMPORTANTE: Somente informativo. Respeita auto_apply=NO.
 */
(function(global){
  'use strict';
  const CSV_URL='/assets/data/runway/volar_runway_preferences_world.csv';
  const TTL=15*60*1000;
  let pending=null,loadedAt=0;
  function parseCsv(text){
    text=String(text||'').replace(/^\uFEFF/,'');
    const records=[],row=[];
    let value='',quoted=false;
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if(ch==='"'){
        if(quoted&&text[i+1]==='"'){value+='"';i++;}
        else quoted=!quoted;
      }else if(ch===','&&!quoted){row.push(value);value='';}
      else if((ch==='\n'||ch==='\r')&&!quoted){
        if(ch==='\r'&&text[i+1]==='\n')i++;
        row.push(value);value='';
        if(row.some(x=>x!==''))records.push(row.slice());
        row.length=0;
      }else value+=ch;
    }
    if(quoted)throw Error('CSV incompleto: aspas nao fechadas.');
    if(value||row.length){row.push(value);records.push(row.slice());}
    if(!records.length)throw Error('CSV sem registros.');
    const columns=records.shift().map(x=>x.trim());
    for(const required of ['icao','runway','operation','status','auto_apply']){
      if(!columns.includes(required))throw Error('Campo ausente no CSV: '+required);
    }
    return records.filter(row=>row.length===columns.length).map(row=>
      Object.fromEntries(columns.map((name,i)=>[name,row[i].trim()])));
  }
  async function load(){
    if(pending&&Date.now()-loadedAt<TTL)return pending;
    loadedAt=Date.now();
    pending=fetch(CSV_URL,{headers:{Accept:'text/csv'},cache:'default'}).then(async res=>{
      if(!res.ok)throw Error('CSV HTTP '+res.status);
      const rows=parseCsv(await res.text());
      const byIcao=new Map();
      for(const row of rows){
        const icao=String(row.icao||'').toUpperCase();
        if(!/^[A-Z0-9]{4}$/.test(icao))continue;
        if(!byIcao.has(icao))byIcao.set(icao,[]);
        byIcao.get(icao).push(row);
      }
      return byIcao;
    }).catch(error=>{pending=null;throw error;});
    return pending;
  }
  async function lookup(icao){
    const map=await load();
    return map.get(String(icao||'').trim().toUpperCase())||[];
  }
  function windAssessment(m){
    const raw=m?.wspd;
    const speed=(raw===null||raw===undefined||raw==='')?NaN:Number(raw);
    const dir=String(m?.wdir??'').trim().toUpperCase();
    if(!Number.isFinite(speed)||speed<0)return {needsReference:true,reason:'Direção ou intensidade do vento indisponível no METAR; não é possível determinar a pista pelo vento.'};
    if(speed===0)return {needsReference:true,reason:'Vento calmo (0 kt): a meteorologia não estabelece uma cabeceira preferencial.'};
    if(dir==='VRB')return {needsReference:true,reason:'Direção variável: o METAR não determina uma cabeceira pelo vento.'};
    if(!/^\d{1,3}$/.test(dir)||Number(dir)>360)return {needsReference:true,reason:'Direção do vento não informada de maneira conclusiva.'};
    if(speed<=3)return {needsReference:true,reason:'Vento fraco ('+speed+' kt): consulte também a referência operacional publicada.'};
    return {needsReference:false,reason:'O METAR informa vento com direção definida; consulte a pista meteorologicamente favorável acima.'};
  }
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const opName={LANDING:'Pouso',TAKEOFF:'Decolagem',BOTH:'Pouso / decolagem'};
  function kind(row){
    const t=row.rule_type||'';
    if(t==='OFFICIAL_AIP_PREFERENCE')return 'Preferência documentada na AIP';
    if(t==='AIRPORT_PUBLISHED_DIRECTION_PREFERENCE')return 'Direção preferencial divulgada';
    if(t==='OFFICIAL_AIP_PREFERENCE_SYSTEM')return 'Sistema de pistas preferenciais';
    if(t==='OFFICIAL_NOISE_ABATEMENT_PREFERENCES')return 'Modos operacionais por ruído';
    if(t==='AIRPORT_RUNWAY_USE_PROGRAM')return 'Programa de utilização de pistas';
    if(t==='OFFICIAL_NOISE_ABATEMENT_PROCEDURE')return 'Procedimento de redução de ruído';
    return 'Referência documental';
  }
  function render(target,{icao,assessment,entries}){
    target.replaceChildren();
    if(!assessment.needsReference&&!entries.length){target.hidden=true;return;}
    target.hidden=false;
    const header=el('div','vri-head');
    header.append(el('div','vri-title','RUNWAY INTELLIGENCE · PREFERÊNCIAS PUBLICADAS'));
    header.append(el('span','vri-tag','REFERÊNCIA'));
    target.append(header);
    const intro=el('p','vri-intro',assessment.reason);
    target.append(intro);
    if(!entries.length){
      target.append(el('p','vri-empty','Nenhuma preferência de pista cadastrada para '+icao+' na base atual. Isso não significa que não exista regra oficial. Confirme ATIS/ATC e AIP.'));
      return;
    }
    const documented=entries.filter(row=>String(row.runway||'').trim());
    if(!documented.length){
      target.append(el('p','vri-empty','Há publicações ou programas para este aeroporto, mas a base ainda não possui uma cabeceira preferencial individual validada.'));
    }
    const list=el('div','vri-list');
    for(const row of entries){
      const card=el('article','vri-item');
      card.append(el('div','vri-op',opName[String(row.operation||'').toUpperCase()]||'Operação não especificada'));
      card.append(el('h4','',row.runway?'RWY '+row.runway:'Sem cabeceira definida'));
      card.append(el('div','vri-type',kind(row)));
      const config=String(row.operational_configuration||'').trim();
      if(config&&config!=='SINGLE_RWY')card.append(el('p','','Configuração informada: '+config.replaceAll('_',' ')));
      const details=el('details');
      details.append(el('summary','','Fonte, condições e limitações'));
      if(row.conditions)details.append(el('p','','Condições: '+row.conditions));
      if(row.notes)details.append(el('p','','Observações: '+row.notes));
      if(row.tailwind_limit_kt){
        const cmp=row.tailwind_operator||'';
        details.append(el('p','','Limite de vento de cauda registrado na fonte: '+cmp+' '+row.tailwind_limit_kt+' kt. Sujeito a condições; não substitui limites da aeronave.'));
      }
      if(row.requires_dry_runway==='YES')details.append(el('p','','Regra sujeita a pista seca, conforme registro.'));
      if(row.checked_on)details.append(el('p','','Fonte consultada em: '+row.checked_on));
      if(row.source_publication||row.source_section)details.append(el('p','','Publicação: '+[row.source_publication,row.source_section].filter(Boolean).join(' · ')));
      const url=String(row.source_url||'').trim();
      if(/^https:\/\//i.test(url)){
        const source=el('p');
        const link=el('a','','Ver fonte publicada');
        link.href=url;link.target='_blank';link.rel='noopener noreferrer';
        source.append(link);details.append(source);
      }
      card.append(details);list.append(card);
    }
    target.append(list);
    target.append(el('p','vri-footnote','A base mundial ainda é parcial. Todas as regras cadastradas usam auto_apply=NO: nenhuma seleção automática. Confirme vigência da AIP, NOTAM, condição da pista, tipo de operação e ATIS/ATC.'));
  }
  global.VolarRunwayPreferences=Object.freeze({lookup,windAssessment,render});
})(window);
