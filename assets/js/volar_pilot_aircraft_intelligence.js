/* Volar Pilot Aircraft Intelligence V1.0.4 — histórico D1, somente leitura. */
(() => {
  'use strict';
  if(!document.querySelector('#vpf2[data-mode="aircraft"]'))return;
  const $=id=>document.getElementById(id), API='https://volar-flight-history-sync.volarvirtualairlines.workers.dev/performance-v2/pilot/aircraft';
  const q=new URLSearchParams(location.search), fmt=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}), dec=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const num=v=>Number(v)||0, known=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
  const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const duration=v=>known(v)?Math.floor(Math.max(0,Math.round(v))/60)+'h '+String(Math.max(0,Math.round(v))%60).padStart(2,'0')+'m':'—';
  const dateFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  const nowParts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const now=['year','month','day'].map(k=>nowParts.find(x=>x.type===k).value).join('-');
  const isoValid=s=>/^20\d{2}-\d{2}-\d{2}$/.test(s||'')&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
  const one=(v,options,def)=>options.includes(v)?v:def;
  const routeKey=r=>String(r.origin||'')+'|'+String(r.destination||'');
  const validRoute=r=>/^[A-Z0-9]{4}\|[A-Z0-9]{4}$/.test(r||'');
  const validReg=s=>typeof s==='string'&&s.length<=100&&!/[\u0000-\u001f\u007f]/.test(s);
  const pilotId=q.get('pilot_id')||'',model=(q.get('model')||'').toUpperCase(),date=q.get('date')||'';
  const period=one(q.get('period'),['all','day','month','year','custom'],'month');
  const customRange=(start,end)=>isoValid(start)&&isoValid(end)&&start<=end&&end<=now&&Math.round((Date.parse(end)-Date.parse(start))/86400000)+1<=1830;
  const initialStart=q.get('start'),initialEnd=q.get('end'),hasCustom=customRange(initialStart,initialEnd);
  const reference=period==='custom'&&hasCustom?initialEnd:
    isoValid(date)&&date<=now?date:
    /^20\d{2}-(0[1-9]|1[0-2])$/.test(date)&&date<=now.slice(0,7)?(date===now.slice(0,7)?now:date+'-01'):
    /^20\d{2}$/.test(date)&&date<=now.slice(0,4)?(date===now.slice(0,4)?now:date+'-01-01'):now;
  const initMonth=reference.slice(0,7),initDay=reference,initYear=reference.slice(0,4);
  const state={
    scope:one(q.get('scope'),['all','vvx','vax'],'all'),period,month:initMonth,day:initDay,year:initYear,
    start:hasCustom?initialStart:now.slice(0,7)+'-01',end:hasCustom?initialEnd:now,
    pendingCustom:period==='custom'&&!hasCustom,
    registration:validReg(q.get('registration'))?q.get('registration').toUpperCase():'',
    route:validRoute((q.get('origin')||'')+'|'+(q.get('destination')||''))?q.get('origin')+'|'+q.get('destination'):'',
    highlight:'',page:/^\d{1,7}$/.test(q.get('page')||'')?Math.max(1,Number(q.get('page'))):1,
    size:one(Number(q.get('page_size')),[10,20,50,100],20),summary:null,routes:[],rows:[],pages:1,total:0,name:'',fullBusy:false,rowBusy:false
  };
  let wholeController=null,rowController=null,wholeToken=0,rowToken=0,routeMap=null;
  const heading=$('vpai-pilot'),mapNotice=$('vpai-map-notice');
  function filters(){
    const p=new URLSearchParams({pilot_id:pilotId,scope:state.scope,period:state.period});
    if(state.period==='custom'){p.set('start',state.start);p.set('end',state.end);}
    else if(state.period!=='all')p.set('date',state[state.period]);
    return p;
  }
  function requestParams(rowsOnly=false){
    const p=filters();p.set('model',model);
    if(state.registration)p.set('registration',state.registration);
    if(state.route){const [origin,destination]=state.route.split('|');p.set('origin',origin);p.set('destination',destination);}
    p.set('page',String(state.page));p.set('page_size',String(state.size));
    if(rowsOnly)p.set('view','rows');
    return p;
  }
  function updateURL(){
    if(state.pendingCustom)return;
    const p=requestParams();
    history.replaceState(null,'',location.pathname+'?'+p.toString());
    $('vpai-back').href='volar_individual_performance.html?'+filters().toString();
    $('vpai-share').disabled=false;
  }
  const dateBR=v=>v&&Number.isFinite(Date.parse(v))?dateFmt.format(new Date(v)):'—';
  const br=v=>v.split('-').reverse().join('/');
  function periodLabel(){
    if(state.period==='all')return 'Histórico completo';
    if(state.period==='custom')return state.pendingCustom?'Selecione o intervalo':br(state.start)+' a '+br(state.end);
    if(state.period==='year')return 'Ano '+state.year;
    if(state.period==='day')return br(state.day);
    return new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(state.month+'-01T00:00:00Z'));
  }
  function renderFilters(){
    for(const [group,attr,active] of [['vpai-scopes','scope',state.scope],['vpai-periods','period',state.period]]){
      for(const b of $(group).querySelectorAll('button')){const selected=b.dataset[attr]===active;b.classList.toggle('is-active',selected);b.setAttribute('aria-pressed',String(selected));}
    }
    $('vpai-reference').hidden=['all','custom'].includes(state.period);
    for(const kind of ['day','month','year']){$('vpai-'+kind).hidden=state.period!==kind;$('vpai-'+kind).value=state[kind];}
    $('vpai-reference-caption').htmlFor='vpai-'+(state.period==='day'?'day':state.period==='year'?'year':'month');
    $('vpai-custom').hidden=state.period!=='custom';
    $('vpai-registration').value=state.registration;
    $('vpai-size').value=String(state.size);
    $('vpai-context').textContent=(state.scope==='all'?'VVX + VAX':state.scope.toUpperCase())+' · '+periodLabel();
  }
  function clearRoute(){state.route='';state.highlight='';state.page=1;routeMap?.highlight('');}
  function resetForFilters(){state.registration='';$('vpai-registration').value='';clearRoute();}
  function renderRegistrations(list){
    const select=$('vpai-registration');select.replaceChildren(new Option('Todas as matrículas',''));
    for(const r of list){if(validReg(r.registration)&&r.registration)select.add(new Option(r.registration+' · '+fmt.format(num(r.flights))+' voos',r.registration));}
    if(state.registration&&!Array.from(select.options).some(o=>o.value===state.registration))select.add(new Option(state.registration+' · sem voos',state.registration));
    select.value=state.registration;
  }
  function renderRouteOptions(){
    const select=$('vpai-route');select.replaceChildren(new Option('Todas as rotas',''));
    for(const r of state.routes){const k=routeKey(r);if(validRoute(k))select.add(new Option(r.origin+' → '+r.destination+' · '+fmt.format(num(r.flights))+' voos',k));}
    if(state.route&&!Array.from(select.options).some(o=>o.value===state.route)){
      const [o,d]=state.route.split('|');select.add(new Option(o+' → '+d+' · sem voos',state.route));
    }
    select.value=state.route;
  }
  function renderKpis(s){
    const cards=[
      ['plane-departure','Voos realizados',fmt.format(num(s.flights)),fmt.format(num(s.confirmed_arrivals))+' chegadas confirmadas'],
      ['clock','Horas voadas',num(s.with_minutes)?duration(s.minutes):num(s.flights)?'—':'0h 00m',fmt.format(num(s.with_minutes))+' voos com duração'],
      ['route','Distância voada',num(s.with_distance)?fmt.format(num(s.distance_nm))+' NM':num(s.flights)?'—':'0 NM',fmt.format(num(s.with_distance))+' voos com distância'],
      ['shuffle','Rotas distintas',fmt.format(num(s.distinct_routes)),'Por sentido origem/destino'],
      ['location-dot','Aeroportos visitados',fmt.format(num(s.airports_visited)),'Partidas e chegadas confirmadas'],
      ['earth-americas','Países identificados','—','Consultando coordenadas','countries'],
      ['star','Rating médio',known(s.rating)?dec.format(s.rating):'—',fmt.format(num(s.rating_count))+' voos avaliados']
    ];
    $('vpai-kpis').innerHTML=cards.map(([icon,label,value,desc,id])=>`<article class="vpai-kpi"${id?' id="vpai-'+id+'"':''}><div class="vpai-kpi-label"><i class="fa-solid fa-${icon}" aria-hidden="true"></i> ${esc(label)}</div><strong>${esc(value)}</strong><small>${esc(desc)}</small></article>`).join('');
  }
  function mapStatus(status){
    const s=state.summary;if(!s)return;
    const country=$('vpai-countries');
    if(country){
      country.querySelector('strong').textContent=status.error?'—':fmt.format(num(status.countries));
      country.querySelector('small').textContent=status.error?'Base indisponível':fmt.format(num(status.countryAirports??status.knownAirports))+' de '+fmt.format(num(s.airports_visited))+' aeroportos identificados';
    }
    const notices=[];
    $('vpai-legend-unknown').hidden=!status.unknownCorridors;
    if(!status.mapAvailable)notices.push('Mapa indisponível; o histórico continua acessível.');
    if(status.error)notices.push('A base de coordenadas não pôde ser carregada.');
    if(!status.error&&status.missingRoutes)notices.push(fmt.format(status.missingRoutes)+' rota(s) sem coordenadas na base.');
    if(!num(s.flights))notices.push('Nenhum voo para os filtros selecionados.');
    else if(!num(s.distinct_routes))notices.push('Não há rotas completas registradas neste período.');
    if(num(s.without_route))notices.push(fmt.format(s.without_route)+' voo(s) sem origem ou destino.');
    mapNotice.textContent=notices.join(' ');mapNotice.hidden=!notices.length;
    $('vpai-map-summary').textContent=status.mapAvailable&&!status.error?fmt.format(num(status.mappedRoutes))+' rotas mapeadas de '+fmt.format(num(s.distinct_routes))+' · '+fmt.format(num(status.mappedFlights))+' voos representados':'Histórico de '+fmt.format(num(s.distinct_routes))+' rotas no período';
    const ready=!!status.mapAvailable&&!!routeMap?.map;
    $('vpai-fit').disabled=!ready||!routeMap?.bounds?.length;
    $('vpai-world').disabled=!ready;
    if(state.highlight)routeMap?.highlight(state.highlight,{fit:!!state.route});
    renderRows();
  }
  function ensureMap(){
    if(routeMap)return;
    if(typeof window.VolarRouteMap!=='function'){mapStatus({error:'Mapa indisponível',mapAvailable:false});return;}
    try{routeMap=new window.VolarRouteMap($('vpai-map'),{onSelect:k=>selectRoute(k),onStatus:mapStatus});}
    catch(error){mapStatus({error:'Mapa indisponível',mapAvailable:false});}
  }
  function renderRows(){
    const rows=state.rows;
    $('vpai-rows').innerHTML=rows.length?rows.map((r,i)=>{
      const k=routeKey(r),highlight=k===state.highlight, isMapped=routeMap?.has(k),reg=r.registration||'—';
      return `<tr${isMapped?' data-row="'+i+'"':''}${highlight?' class="is-highlight"':''}><td><span class="vpai-company ${r.airline==='VAX'?'is-vax':''}" translate="no">${esc(r.airline)}</span><strong translate="no">${esc(r.flight_number||'—')}</strong><small>${esc(dateBR(r.departure_at))}</small></td><td><strong translate="no">${esc(reg)}</strong><small translate="no">${esc(r.model||model)}</small></td><td><strong class="vpai-route-code" translate="no">${esc(r.origin||'—')} → ${esc(r.destination||'—')}</strong><small>${esc(r.origin_name||r.origin||'—')} → ${esc(r.destination_name||r.destination||'—')}</small></td><td>${esc(duration(r.minutes))}</td><td>${known(r.distance_nm)?fmt.format(r.distance_nm)+' NM':'—'}</td><td><span class="vpai-rating${known(r.rating)&&Number(r.rating)<8?' is-low':''}">${known(r.rating)?dec.format(r.rating):'—'}</span></td><td><button type="button" class="vpai-button vpai-row-map" data-row="${i}" aria-label="Destacar rota ${esc(r.origin||'—')} a ${esc(r.destination||'—')} no mapa" title="${isMapped?'Destacar rota no mapa':'Coordenadas indisponíveis'}" ${isMapped?'':'disabled'}><i class="fa-solid fa-crosshairs" aria-hidden="true"></i><span>Mapa</span></button></td></tr>`;
    }).join(''):`<tr><td colspan="7">${state.rowBusy?'Consultando voos…':'Nenhum voo encontrado para os filtros selecionados.'}</td></tr>`;
    const first=state.total?(state.page-1)*state.size+1:0,last=state.total?Math.min(state.total,first+state.rows.length-1):0;
    $('vpai-list-count').textContent=state.rowBusy?'Consultando voos…':state.total?fmt.format(first)+'–'+fmt.format(last)+' de '+fmt.format(state.total)+' voos'+(state.route?' · rota selecionada':''):'Nenhum voo encontrado';
    $('vpai-page').textContent=state.page+' / '+state.pages;
    $('vpai-prev').disabled=state.rowBusy||state.page<=1;
    $('vpai-next').disabled=state.rowBusy||state.page>=state.pages;
    $('vpai-clear').disabled=!state.route&&!state.highlight;
    $('vpai-table-wrap').setAttribute('aria-busy',String(state.rowBusy));
  }
  function setRows(data){state.rows=data.rows;state.total=num(data.total);state.page=Math.max(1,num(data.page));state.pages=Math.max(1,num(data.pages));}
  async function fetchData(params,ctl,full){
    const timer=setTimeout(()=>ctl.abort(),28000);
    try{
      const response=await fetch(API+'?'+params.toString(),{signal:ctl.signal,cache:'no-store',headers:{Accept:'application/json'}});
      if(!response.ok)throw Error('Consulta indisponível (HTTP '+response.status+').');
      const d=await response.json();
      if(d.pilot_id!==pilotId||d.model!==model||d.scope!==params.get('scope')||d.range?.period!==params.get('period')||!Array.isArray(d.rows)||!Number.isFinite(Number(d.total))||
         (full&&(!d.summary||!Array.isArray(d.routes)||!Array.isArray(d.airports)||!Array.isArray(d.registrations))))throw Error('Resposta da API incompleta ou incompatível.');
      return d;
    }finally{clearTimeout(timer);}
  }
  function showError(message,retry=true){
    $('vpai-error-text').textContent=message;$('vpai-error').hidden=false;$('vpai-retry').hidden=!retry;$('vpai-state').hidden=true;
  }
  function cancel(){
    wholeToken++;rowToken++;wholeController?.abort();rowController?.abort();state.fullBusy=false;state.rowBusy=false;
  }
  function pending(){
    cancel();routeMap?.clear();$('vpai-content').hidden=true;$('vpai-error').hidden=true;$('vpai-state').hidden=false;
    $('vpai-state').textContent='Escolha as datas e clique em Aplicar período.';$('vpai-registration').disabled=true;$('vpai-share').disabled=true;
  }
  async function loadFull(){
    if(state.pendingCustom){pending();return;}
    cancel();const token=wholeToken,ctl=new AbortController();wholeController=ctl;state.fullBusy=true;
    routeMap?.clear();state.summary=null;state.rows=[];state.routes=[];
    $('vpai-state').innerHTML='<span class="vpf2-pilot-spinner" aria-hidden="true"></span> Consultando histórico operacional…';
    $('vpai-state').hidden=false;$('vpai-content').hidden=true;$('vpai-error').hidden=true;$('vpai-registration').disabled=true;$('vpai-row-error').hidden=true;
    renderFilters();updateURL();
    try{
      const data=await fetchData(requestParams(),ctl,true);
      if(token!==wholeToken)return;
      state.summary=data.summary;state.routes=data.routes;
      if(typeof data.summary.name==='string'&&data.summary.name.trim())state.name=data.summary.name.trim();
      heading.textContent=state.name||'Piloto selecionado';document.title=(state.name?state.name+' · ':'')+model+' | Volar Pilot Aircraft Intelligence';
      state.highlight=state.route;setRows(data);renderRegistrations(data.registrations);renderRouteOptions();renderKpis(data.summary);
      $('vpai-state').hidden=true;$('vpai-content').hidden=false;$('vpai-registration').disabled=false;
      $('vpai-fit').disabled=true;$('vpai-world').disabled=true;mapNotice.hidden=false;mapNotice.textContent='Localizando aeroportos…';
      $('vpai-map-summary').textContent='Carregando coordenadas das rotas…';
      renderRows();updateURL();
      ensureMap();
      if(routeMap)routeMap.setData(data.routes,data.airports,{scope:state.scope}).catch(()=>{if(token===wholeToken)mapStatus({error:'Não foi possível desenhar o mapa',mapAvailable:!!routeMap?.map});});
    }catch(error){
      if(token!==wholeToken)return;
      showError(error.name==='AbortError'?'A consulta excedeu o tempo limite. Tente novamente.':error.message||'Não foi possível consultar os voos.');
    }finally{if(token===wholeToken){state.fullBusy=false;$('vpai-registration').disabled=!state.summary;}}
  }
  async function loadRows(){
    if(state.fullBusy||!state.summary)return;
    rowController?.abort();const token=++rowToken,fullId=wholeToken,ctl=new AbortController();rowController=ctl;state.rowBusy=true;state.rows=[];
    $('vpai-row-error').hidden=true;renderRows();updateURL();
    try{
      const data=await fetchData(requestParams(true),ctl,false);
      if(token!==rowToken||fullId!==wholeToken)return;
      setRows(data);updateURL();
    }catch(error){
      if(token!==rowToken||fullId!==wholeToken)return;
      state.rows=[];state.total=0;state.pages=1;state.page=1;
      const box=$('vpai-row-error');box.replaceChildren(document.createTextNode('Não foi possível consultar esta página. '));
      const retry=document.createElement('button');retry.className='vpai-button';retry.type='button';retry.textContent='Tentar novamente';retry.addEventListener('click',loadRows);box.append(retry);box.hidden=false;
    }finally{if(token===rowToken&&fullId===wholeToken){state.rowBusy=false;renderRows();}}
  }
  function selectRoute(k){
    if(k&&!validRoute(k))return;
    state.route=k;state.highlight=k;state.page=1;
    $('vpai-route').value=k;routeMap?.highlight(k,{fit:!!k});
    loadRows();
  }
  function activatePeriod(p){
    if(p===state.period)return;
    state.period=p;resetForFilters();state.pendingCustom=p==='custom';
    $('vpai-start').value=state.start;$('vpai-end').value=state.end;$('vpai-date-error').hidden=true;
    renderFilters();loadFull();
  }
  function applyCustom(){
    const a=$('vpai-start').value,b=$('vpai-end').value,err=$('vpai-date-error');
    if(!customRange(a,b)){err.textContent='Informe duas datas válidas, em ordem, sem datas futuras e com até 1.830 dias.';err.hidden=false;return;}
    err.hidden=true;state.start=a;state.end=b;state.day=b;state.month=b.slice(0,7);state.year=b.slice(0,4);state.pendingCustom=false;resetForFilters();loadFull();
  }
  // Navegação nativa e proteção de identificadores. Sem dependência do JS compartilhado.
  $('vpai-model').textContent=model||'—';
  if(!/^[A-Za-z0-9_-]{1,64}$/.test(pilotId)||!/^[A-Z0-9]{1,8}$/.test(model)){
    heading.textContent='Aeronave ou piloto não informado';
    showError('Abra esta análise pelo card de aeronaves da performance individual do piloto.',false);
    document.querySelector('.vpai-filters').hidden=true;return;
  }
  $('vpai-back').href='volar_individual_performance.html?'+filters().toString();
  $('vpai-month').max=now.slice(0,7);$('vpai-day').max=now;
  $('vpai-start').max=now;$('vpai-end').max=now;
  $('vpai-start').value=state.start;$('vpai-end').value=state.end;
  for(let y=Number(now.slice(0,4));y>=2020;y--)$('vpai-year').add(new Option(String(y),String(y)));
  $('vpai-scopes').addEventListener('click',e=>{const b=e.target.closest('[data-scope]');if(!b||b.dataset.scope===state.scope)return;state.scope=b.dataset.scope;resetForFilters();renderFilters();loadFull();});
  $('vpai-periods').addEventListener('click',e=>{const b=e.target.closest('[data-period]');if(b)activatePeriod(b.dataset.period);});
  for(const kind of ['month','day','year'])$('vpai-'+kind).addEventListener('change',e=>{if(!e.target.value||!e.target.validity.valid){e.target.value=state[kind];return;}state[kind]=e.target.value;if(kind==='day'){state.month=state.day.slice(0,7);state.year=state.day.slice(0,4);}else if(kind==='month'){state.year=state.month.slice(0,4);state.day=state.month===now.slice(0,7)?now:state.month+'-01';}else{state.month=state.year===now.slice(0,4)?now.slice(0,7):state.year+'-01';state.day=state.year===now.slice(0,4)?now:state.year+'-01-01';}resetForFilters();loadFull();});
  $('vpai-apply').addEventListener('click',applyCustom);
  $('vpai-registration').addEventListener('change',e=>{state.registration=e.target.value;clearRoute();loadFull();});
  $('vpai-route').addEventListener('change',e=>selectRoute(e.target.value));
  $('vpai-clear').addEventListener('click',()=>{if(state.route)selectRoute('');else{state.highlight='';routeMap?.highlight('');renderRows();}});
  $('vpai-fit').addEventListener('click',()=>routeMap?.fit());$('vpai-world').addEventListener('click',()=>routeMap?.world());
  $('vpai-rows').addEventListener('click',e=>{
    const button=e.target.closest('[data-row]');if(!button)return;
    const r=state.rows[Number(button.dataset.row)];if(!r)return;
    const k=routeKey(r);if(routeMap?.highlight(k,{fit:true})){state.highlight=k;renderRows();$('vpai-map').scrollIntoView({behavior:'smooth',block:'center'});}
  });
  $('vpai-size').addEventListener('change',e=>{state.size=Number(e.target.value);state.page=1;loadRows();});
  $('vpai-prev').addEventListener('click',()=>{if(state.page>1){state.page--;loadRows();}});
  $('vpai-next').addEventListener('click',()=>{if(state.page<state.pages){state.page++;loadRows();}});
  $('vpai-retry').addEventListener('click',loadFull);
  $('vpai-share').addEventListener('click',async()=>{
    const status=$('vpai-share-status');status.hidden=false;
    try{await navigator.clipboard.writeText(location.href);status.textContent='Link copiado!';}
    catch(error){status.textContent='Copie o endereço exibido na barra do navegador para compartilhar.';}
  });
  renderFilters();loadFull();
})();
