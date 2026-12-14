/* VOLAR LIVE OPERATIONS V7.6.18 — Consulta do OFP em aba independente.
 * Sem novas credenciais: checa sessão NewSky do visitante e reutiliza a API
 * SimBrief já homologada (functions/api/volar-simbrief.js V7.6.16).
 */
(() => {
  'use strict';
  const FLIGHT_ID=/^[a-f0-9]{24}$/i;
  const PILOT_ID=/^\d{1,12}$/;
  const NS_ORIGIN='https://newsky.app/';
  const API='/api/volar-simbrief';
  const txt=value=>String(value??'').trim();
  const page=document.getElementById('vlo-ofp-page');

  // O launcher é síncrono no clique para que o navegador não bloqueie a nova aba.
  if(!page){
    document.addEventListener('click',event=>{
      if(!(event.target instanceof Element))return;
      const trigger=event.target.closest('.vlo-ofp-trigger[data-ofp-flight-id]');
      if(!trigger||trigger.disabled)return;
      event.preventDefault();event.stopPropagation();
      const flightId=txt(trigger.dataset.ofpFlightId);
      const airline=txt(trigger.dataset.ofpAirline).toUpperCase();
      const dep=txt(trigger.dataset.ofpDeparture).toUpperCase();
      const arr=txt(trigger.dataset.ofpDestination).toUpperCase();
      const callsign=txt(trigger.dataset.ofpCallsign);
      if(!FLIGHT_ID.test(flightId)||!['VVX','VAX'].includes(airline)||!dep||!arr)return;
      const destination=new URL('volar_flight_plan.html',document.baseURI);
      for(const [key,value] of Object.entries({flight:flightId,airline,dep,arr,callsign}))destination.searchParams.set(key,value);
      window.open(destination.href,'_blank','noopener,noreferrer');
    });
    return;
  }

  // A página dedicada consulta a MESMA fonte e apresenta o MESMO HTML LIDO
  // da versão modal anterior. O Live Operations fica livre na aba original.
  const notice=document.getElementById('vlo-ofp-message');
  const frame=document.getElementById('vlo-ofp-frame');
  const subtitle=document.getElementById('vlo-ofp-subtitle');
  const q=new URLSearchParams(location.search);
  const info={
    flightId:txt(q.get('flight')),airline:txt(q.get('airline')).toUpperCase(),
    dep:txt(q.get('dep')).toUpperCase(),arr:txt(q.get('arr')).toUpperCase(),
    callsign:txt(q.get('callsign'))
  };

  function message(text,error=false,login=false){
    frame.hidden=true;notice.hidden=false;
    notice.className='vfp-message'+(error?' error':'');
    notice.replaceChildren(document.createTextNode(text));
    if(login){
      const a=document.createElement('a');
      a.href=NS_ORIGIN;a.target='_blank';a.rel='noopener noreferrer';
      a.textContent='Abrir NewSky para fazer login';
      notice.appendChild(document.createElement('br'));
      notice.appendChild(a);
    }
  }

  // Única checagem de acesso: sessão já existente do visitante no NewSky.
  async function authorizedFlight(flightId){
    let response;
    try{
      response=await fetch(`${NS_ORIGIN}api/flight/${encodeURIComponent(flightId)}/5`,{
        method:'GET',credentials:'include',cache:'no-store',headers:{Accept:'application/json'}
      });
    }catch{
      const e=new Error('Não foi possível verificar sua sessão NewSky. Confira se o navegador permite a consulta entre sites e tente novamente.');
      e.code='NETWORK';throw e;
    }
    const body=await response.json().catch(()=>null);
    if(response.status===401||body?.statusCode===401||body?.error==='Unauthorized'){
      const e=new Error('Para consultar o OFP, entre na sua conta NewSky e tente novamente.');
      e.code='LOGIN';throw e;
    }
    if(!response.ok){
      const e=new Error('O NewSky não disponibilizou os dados do voo nesta sessão (HTTP '+response.status+').');
      e.code='NEWSKY';throw e;
    }
    const flight=body?.flight||body;
    const userId=txt(flight?.ofp?.content?.params?.user_id);
    if(!PILOT_ID.test(userId)){
      const e=new Error('Este voo não possui SimBrief Pilot ID disponível no NewSky.');
      e.code='NO_ID';throw e;
    }
    return userId;
  }

  async function fetchLatest(userId){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),26000);
    try{
      const response=await fetch(API,{method:'POST',cache:'no-store',credentials:'same-origin',
        headers:{'Content-Type':'application/json',Accept:'application/json'},signal:controller.signal,
        body:JSON.stringify({simbriefUserId:userId})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok||data.error)throw Error(data.error||`SimBrief indisponível (HTTP ${response.status}).`);
      return data;
    }catch(e){
      if(e.name==='AbortError')throw Error('O SimBrief não respondeu dentro do tempo esperado.');
      throw e;
    }finally{clearTimeout(timer);}
  }

  function showPlan(plan){
    const html=txt(plan.planHtml);
    if(!html){message('O SimBrief retornou o voo, mas sem o documento LIDO completo.',true);return;}
    // Manter o HTML LIDO original isolado, sem scripts ou formulários.
    const srcdoc=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https://www.simbrief.com https://simbrief.com data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; script-src 'none'">
      <style>html,body{margin:0;padding:0;background:#fff;color:#15202b;font:13px/1.25 'Courier New',monospace}
        main{padding:18px 22px;max-width:max-content;min-width:100%;margin:auto}
        pre{font-family:'Courier New',Consolas,monospace;font-size:12px;line-height:1.2;white-space:pre;overflow:visible;margin:0}
        img{max-width:95vw;height:auto}a{color:#196ba0}h2{margin:4px 0;page-break-after:always}
      </style></head><body><main>${html}</main></body></html>`;
    frame.srcdoc=srcdoc;notice.hidden=true;frame.hidden=false;
    subtitle.textContent=`${txt(plan.callsign)||info.callsign||'SimBrief'} · ${txt(plan.dep)} → ${txt(plan.arr)} · ${txt(plan.layout)||'OFP'}`;
    document.title=`${info.callsign||info.airline} · OFP SimBrief | VOLAR`;
  }

  async function load(){
    if(!FLIGHT_ID.test(info.flightId)||!['VVX','VAX'].includes(info.airline)||
       !/^[A-Z0-9]{3,5}$/.test(info.dep)||!/^[A-Z0-9]{3,5}$/.test(info.arr)){
      message('Link de consulta do OFP inválido. Abra o plano pelo Live Operations.',true);
      return;
    }
    subtitle.textContent=`${info.callsign||info.airline} · ${info.dep} → ${info.arr} · Último OFP SimBrief`;
    message('Verificando sua sessão NewSky...');
    try{
      const userId=await authorizedFlight(info.flightId);
      message('Recuperando o último OFP do piloto no SimBrief...');
      showPlan(await fetchLatest(userId));
    }catch(e){message(e.message||'Não foi possível consultar o OFP.',true,e.code==='LOGIN');}
  }
  void load();
})();
