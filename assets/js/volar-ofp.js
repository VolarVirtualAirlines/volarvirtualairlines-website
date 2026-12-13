/* VOLAR LIVE OPERATIONS V7.6.0 — SimBrief OFP Integration.
 * Clique explícito: NewSky (mesma consulta autenticada do RAOV) -> SimBrief (último OFP).
 * Tela única, sem modificar a seleção, o mapa ou os módulos RAOV.
 */
(() => {
  'use strict';
  const FLIGHT_ID=/^[a-f0-9]{24}$/i;
  const PILOT_ID=/^[0-9]{1,12}$/;
  const NS_ORIGIN='https://newsky.app/';
  const API='/api/volar-simbrief';
  const CACHE_MS=60*1000;
  const cache=new Map(),pending=new Map();
  let backdrop=null,frame=null,notice=null,subtitle=null,focusedBefore=null,oldOverflow='';
  let currentKey='',openSequence=0;

  const escapeHtml=value=>String(value??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const txt=value=>String(value??'').trim();

  function modal(){
    if(backdrop)return backdrop;
    backdrop=document.createElement('div');
    backdrop.className='vlo-ofp-backdrop';
    backdrop.hidden=true;
    backdrop.innerHTML=`<section class="vlo-ofp-dialog" role="dialog" aria-modal="true" aria-labelledby="vlo-ofp-title" aria-describedby="vlo-ofp-subtitle">
      <div class="vlo-ofp-head"><div class="vlo-ofp-head-main">
        <div class="vlo-ofp-brand" id="vlo-ofp-title"><i class="fas fa-file-alt" aria-hidden="true"></i> VOLAR | FLIGHT PLAN</div>
        <div class="vlo-ofp-flight-label" id="vlo-ofp-subtitle">SimBrief · Operational Flight Plan</div></div>
        <button type="button" class="vlo-ofp-close" aria-label="Fechar plano de voo" title="Fechar">&times;</button></div>
      <div class="vlo-ofp-body"><div class="vlo-ofp-message" role="status" aria-live="polite">Preparando consulta...</div>
        <iframe class="vlo-ofp-frame" title="Plano de voo SimBrief" sandbox="allow-popups" referrerpolicy="no-referrer" hidden></iframe></div>
      <div class="vlo-ofp-footer">OFP do SimBrief · Consulta individual sob demanda · Fonte: SimBrief / NewSky</div></section>`;
    notice=backdrop.querySelector('.vlo-ofp-message');
    frame=backdrop.querySelector('.vlo-ofp-frame');
    subtitle=backdrop.querySelector('#vlo-ofp-subtitle');
    backdrop.querySelector('.vlo-ofp-close').addEventListener('click',close);
    backdrop.addEventListener('click',e=>{if(e.target===backdrop)close();});
    document.addEventListener('keydown',e=>{
      if(backdrop.hidden)return;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
      if(e.key==='Tab'){
        // A única ação da janela é Fechar. OFP é um iframe de leitura.
        // Conservar o foco no controle acessível externo.
        if(document.activeElement===backdrop.querySelector('.vlo-ofp-close')){
          e.preventDefault();backdrop.querySelector('.vlo-ofp-close').focus();
        }
      }
    },true);
    document.addEventListener('fullscreenchange',mountModal);
    document.addEventListener('webkitfullscreenchange',mountModal);
    const mapwrap=document.getElementById('vlo-map-fullscreen-target');
    if(mapwrap && typeof MutationObserver!=='undefined'){
      new MutationObserver(()=>{if(backdrop&&!backdrop.hidden)mountModal();})
        .observe(mapwrap,{attributes:true,attributeFilter:['class']});
    }
    document.body.appendChild(backdrop);
    return backdrop;
  }
  function mountModal(){
    if(!backdrop)return;
    const mapwrap=document.getElementById('vlo-map-fullscreen-target');
    const active=mapwrap&&(document.fullscreenElement===mapwrap||
      document.webkitFullscreenElement===mapwrap||mapwrap.classList.contains('vlo-map-fullscreen-fallback'));
    const parent=active?mapwrap:document.body;
    if(backdrop.parentNode!==parent)parent.appendChild(backdrop);
  }
  function open(trigger){
    modal();
    const flightId=txt(trigger.dataset.ofpFlightId),airline=txt(trigger.dataset.ofpAirline).toUpperCase();
    const dep=txt(trigger.dataset.ofpDeparture).toUpperCase(),arr=txt(trigger.dataset.ofpDestination).toUpperCase();
    if(!FLIGHT_ID.test(flightId)||!['VVX','VAX'].includes(airline)||!dep||!arr)return;
    if(backdrop.hidden){oldOverflow=document.body.style.overflow;focusedBefore=document.activeElement;}
    currentKey=`${airline}:${flightId}`;
    ++openSequence;
    mountModal();backdrop.hidden=false;
    document.body.style.overflow='hidden';
    frame.hidden=true;frame.removeAttribute('srcdoc');
    notice.className='vlo-ofp-message';notice.hidden=false;
    notice.textContent='Verificando sua sessão NewSky...';
    subtitle.textContent=`${txt(trigger.dataset.ofpCallsign)||airline} · ${dep} → ${arr} · Último OFP SimBrief`;
    backdrop.querySelector('.vlo-ofp-close').focus();
    const sequence=openSequence;
    void load({flightId,airline,dep,arr},sequence);
  }
  function close(){
    if(!backdrop||backdrop.hidden)return;
    ++openSequence;currentKey='';backdrop.hidden=true;
    frame.removeAttribute('srcdoc');frame.hidden=true;
    document.body.style.overflow=oldOverflow;
    if(focusedBefore?.isConnected)focusedBefore.focus({preventScroll:true});
    focusedBefore=null;
  }
  function message(text,error=false,login=false){
    if(!backdrop||backdrop.hidden)return;
    frame.hidden=true;
    notice.hidden=false;
    notice.className='vlo-ofp-message'+(error?' error':'');
    notice.replaceChildren(document.createTextNode(text));
    if(login){
      notice.appendChild(document.createElement('br'));
      const a=document.createElement('a');a.href=NS_ORIGIN;a.target='_blank';a.rel='noopener noreferrer';
      a.textContent='Abrir NewSky para fazer login';
      a.style.cssText='color:#91eaf1;text-decoration:underline;display:inline-block;margin-top:12px';
      notice.append(a);
    }
  }
  async function authorizedFlight({flightId}){
    let response;
    try{
      response=await fetch(`${NS_ORIGIN}api/flight/${encodeURIComponent(flightId)}/5`,{
        method:'GET',credentials:'include',cache:'no-store',headers:{Accept:'application/json'}
      });
    }catch{
      const error=new Error('Não foi possível consultar sua sessão no NewSky. Verifique a conexão ou as permissões de cookies entre os sites; não é possível afirmar que faltou login.');
      error.code='NETWORK';throw error;
    }
    const body=await response.json().catch(()=>null);
    if(response.status===401||body?.statusCode===401||body?.error==='Unauthorized'){
      const e=new Error('Para consultar o OFP, faça login na sua conta do NewSky e tente novamente.');e.code='LOGIN';throw e;
    }
    if(response.status===403||body?.statusCode===403){
      const e=new Error('Sua conta NewSky não tem permissão para consultar os dados deste voo.');e.code='DENIED';throw e;
    }
    if(!response.ok){const e=new Error(`O NewSky não disponibilizou o voo (HTTP ${response.status}).`);e.code='NEWSKY';throw e;}
    if(!body||body._id!==flightId||!body.pilot?._id){
      const e=new Error('Não foi possível confirmar os dados do voo na sessão NewSky.');e.code='INVALID';throw e;
    }
    const userId=txt(body?.ofp?.content?.params?.user_id);
    if(!PILOT_ID.test(userId)){
      const e=new Error('O NewSky não informou o SimBrief Pilot ID para este voo.');e.code='NO_ID';throw e;
    }
    return {userId,flightId:body._id,pilotId:txt(body.pilot._id)};
  }
  // Frame sandboxed: HTML LIDO original em documento isolado, sem scripts e sem origem compartilhada.
  function showPlan(plan){
    const html=txt(plan.planHtml);
    if(!html){message('O SimBrief retornou o voo, mas sem o documento LIDO completo.',true);return;}
    const srcdoc=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https://www.simbrief.com https://simbrief.com data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; script-src 'none'">
      <style>html,body{margin:0;padding:0;background:#fff;color:#15202b;font:13px/1.25 'Courier New',monospace}
        main{padding:18px 22px;max-width:max-content;min-width:100%;margin:auto}
        pre{font-family:'Courier New',Consolas,monospace;font-size:12px;line-height:1.2;white-space:pre;overflow:visible;margin:0}
        img{max-width:95vw;height:auto}a{color:#196ba0}h2{margin:4px 0;page-break-after:always}
      </style></head><body><main>${html}</main></body></html>`;
    // A origem é opaque, scripts/formulários bloqueados por sandbox + CSP.
    frame.srcdoc=srcdoc;
    notice.hidden=true;frame.hidden=false;
    subtitle.textContent=`${plan.callsign||'SimBrief'} · ${plan.dep} → ${plan.arr} · ${plan.layout||'OFP'}`;
  }
  async function fetchLatest(info,auth){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),26000);
    try{
      const response=await fetch(API,{method:'POST',cache:'no-store',credentials:'same-origin',
        headers:{'Content-Type':'application/json',Accept:'application/json'},signal:controller.signal,
        body:JSON.stringify({flightId:info.flightId,airline:info.airline,
          pilotId:auth.pilotId,simbriefUserId:auth.userId,departure:info.dep,destination:info.arr})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok||data.error)throw Error(data.error||`SimBrief indisponível (HTTP ${response.status}).`);
      return data;
    }catch(e){if(e.name==='AbortError')throw Error('O SimBrief não respondeu dentro do tempo esperado.');throw e;}
    finally{clearTimeout(timer);}
  }
  async function load(info,sequence){
    const key=`${info.airline}:${info.flightId}`;
    const isCurrent=()=>backdrop&&!backdrop.hidden&&sequence===openSequence&&currentKey===key;
    try{
      // A sessão é sempre verificada novamente em cada clique; não usar cache para autenticação.
      const auth=await authorizedFlight(info);
      if(!isCurrent())return;
      const cacheKey=`${key}:${auth.pilotId}:${auth.userId}`;
      let data=cache.get(cacheKey);
      if(!data||data.expire<Date.now()){
        message('Recuperando o último OFP gerado no SimBrief...');
        let task=pending.get(cacheKey);
        if(!task){task=fetchLatest(info,auth);pending.set(cacheKey,task);}
        try{data={plan:await task,expire:Date.now()+CACHE_MS};cache.set(cacheKey,data);}
        finally{pending.delete(cacheKey);}
      }
      if(!isCurrent())return;
      showPlan(data.plan);
    }catch(e){
      if(isCurrent())message(e.message||'Não foi possível consultar o OFP.',true,e.code==='LOGIN');
    }
  }
  document.addEventListener('click',event=>{
    if(!(event.target instanceof Element))return;
    const trigger=event.target.closest('.vlo-ofp-trigger[data-ofp-flight-id]');
    if(!trigger||trigger.disabled)return;
    event.preventDefault();event.stopPropagation();open(trigger);
  });
})();
