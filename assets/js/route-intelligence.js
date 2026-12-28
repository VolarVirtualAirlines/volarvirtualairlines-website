(function(){
'use strict';
const E=window.VolarRouteEngine,$=id=>document.getElementById('vri-'+id);
const config={fleet:{VVX:'/api/frota',VAX:'/api/frota-vax'},routes:'assets/data/routes.csv',vaxRoutes:null,world:'assets/data/route-intelligence/world-airports.json',profiles:'assets/data/route-intelligence/aircraft-profiles.json',map:'assets/data/route-intelligence/world-map.geojson'};
let company='',records=[],airports=null,db=null,profiles=null,routes=null,allOrigins=[],comparison=null,controller=null,seq=0,results=[],page=0,selected=null,map=null,mapLayer=null,routeLayer=null,geoPromise=null,searchSeq=0;const pageSize=10;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.NumberFormat('pt-BR'),types={pax:'Passageiros',cargo:'Cargo',exec:'Executiva',mixed:'Operações mistas'};
const time=m=>Number.isFinite(m)?Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'min':'—';
const kind=r=>r.kind==='official'?'Rota oficial '+r.company:r.kind==='reference'?'Referência VVX':'Free Flight';
function status(msg,error=false){$('status').textContent=msg;$('status').dataset.error=String(error);$('retry').hidden=!error;}
function options(el,items,placeholder,value=''){el.replaceChildren();if(placeholder!==null)el.add(new Option(placeholder,''));for(const [v,n] of items)el.add(new Option(n,v));if([...el.options].some(o=>o.value===value))el.value=value;}
async function fetchData(url,type,signal){
  const res=await fetch(url,{signal,cache:'no-store',headers:{Accept:type==='json'?'application/json':'text/csv'}});
  if(!res.ok)throw Error(url+' — HTTP '+res.status);
  const result=type==='json'?await res.json():await res.text();return result;
}
async function fetchFleet(c,signal){return E.fleet(await fetchData(config.fleet[c],'json',signal));}
function profile(){const p=profiles?.profiles[$('aircraft').value];return p?{...profiles.defaults,...p}:null;}
function hideResults(){searchSeq++;results=[];selected=null;$('results').hidden=true;$('route-list').replaceChildren();if(routeLayer)routeLayer.clearLayers();}
function clearCriteria(){options($('aircraft'),[],'Selecione o modelo');options($('operation'),[['all','Todas as operações do modelo']],null);for(const id of ['country','region','city','origin'])options($(id),[],id==='origin'?'Todos os elegíveis':'Todos');$('origin-info').textContent='Escolha um modelo para localizar a frota.';$('search').disabled=true;}
async function choose(c){
  if(controller)controller.abort();controller=new AbortController();const current=++seq;const localController=controller,signal=localController.signal;
  company=c;$('form').reset();$('hours').value='2';$('minutes').value='0';$('tolerance').value='15';document.querySelector('#vri').dataset.company=c;for(const btn of document.querySelectorAll('#vri [data-cia]'))btn.setAttribute('aria-pressed',String(btn.dataset.cia===c));
  hideResults();clearCriteria();$('criteria').hidden=true;records=[];allOrigins=[];comparison=null;
  status('Consultando frota '+c+', malha oficial e base mundial…');
  const timer=setTimeout(()=>localController.abort(),35000);
  try{
    const f=fetchFleet(c,signal),other=c==='VAX'?fetchFleet('VVX',signal).then(v=>new Set(v.map(x=>x.icao))).catch(()=>null):Promise.resolve(null);
    const world=db?Promise.resolve(db):fetchData(config.world,'json',signal);
    const pf=profiles?Promise.resolve(profiles):fetchData(config.profiles,'json',signal);
    const rt=fetchData(config.routes,'text',signal).then(t=>E.parseRoutes(t,'VVX'));
    const vax=config.vaxRoutes&&c==='VAX'?fetchData(config.vaxRoutes,'text',signal).then(t=>E.parseRoutes(t,'VAX')):Promise.resolve([]);
    const [fl,cmp,worldData,p,rtData,vaxData]=await Promise.all([f,other,world,pf,rt,vax]);
    if(current!==seq)return;
    db=worldData;airports=E.catalog(db);profiles=p;routes=rtData.concat(vaxData);records=fl;comparison=cmp;
    if(!profiles?.profiles||!profiles?.defaults)throw Error('Perfis de aeronaves inválidos.');
    const fleetModels=E.models(records);options($('aircraft'),fleetModels.map(m=>{
      const suffix=company==='VAX'?(comparison?(comparison.has(m.icao)?' · na VVX':' · testes / homologação'):' · comparação indisponível'):'';
      return [m.icao,m.icao+' — '+(m.model||m.icao)+' ('+m.count+')'+suffix+(!profiles.profiles[m.icao]?' · sem perfil':'')];
    }),'Selecione o modelo');
    $('source').textContent='Base mundial · '+String(db.date||'').split('-').reverse().join('/');
    $('criteria').hidden=false;
    status(records.length+' aeronaves registradas · '+fleetModels.length+' modelos ICAO · '+rtData.length+' rotas VVX ativas'+(company==='VAX'?(config.vaxRoutes?' · '+vaxData.length+' rotas VAX':' · malha VVX como referência, sem malha VAX própria configurada'):'')+(c==='VAX'&&!comparison?' · comparação de modelos temporariamente indisponível':'')+'.');
  }catch(e){if(current!==seq)return;console.error('VRI',e);status('Não foi possível consultar os dados necessários. '+(e.name==='AbortError'?'Tempo de consulta excedido.':e.message)+' Não serão geradas rotas sem a frota e a malha oficial válidas.',true);}
  finally{clearTimeout(timer);}
}
function setOperation(){const model=$('aircraft').value;const list=[...new Set(records.filter(r=>r.icao===model&&r.purpose).map(r=>r.purpose))];options($('operation'),[['all','Todas as operações do modelo'],...list.map(t=>[t,types[t]||t])],null);}
function unique(items,mapper){const m=new Map();for(const item of items){const [key,label]=mapper(item);if(key&&!m.has(key))m.set(key,label||key);}return [...m].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'));}
function updateGeo(resetFrom='country'){
  const p=profile(),model=$('aircraft').value,operation=$('operation').value;
  allOrigins=p&&model?E.origins(records,model,airports,p,operation):[];
  const keep={country:$('country').value,region:$('region').value,city:$('city').value,origin:$('origin').value};
  if(resetFrom==='all'){for(const k in keep)keep[k]='';}
  if(resetFrom==='country'){keep.region='';keep.city='';keep.origin='';}
  if(resetFrom==='region'){keep.city='';keep.origin='';}
  if(resetFrom==='city')keep.origin='';
  options($('country'),unique(allOrigins,o=>[o.airport.c,db.countries[o.airport.c]]),'Todos',keep.country);
  let filtered=allOrigins.filter(o=>!$('country').value||o.airport.c===$('country').value);
  options($('region'),unique(filtered,o=>[o.airport.s,db.regions[o.airport.s]]),'Todas',keep.region);
  filtered=filtered.filter(o=>!$('region').value||o.airport.s===$('region').value);
  options($('city'),unique(filtered,o=>[o.airport.city,o.airport.city]),'Todas',keep.city);
  filtered=filtered.filter(o=>!$('city').value||o.airport.city===$('city').value);
  options($('origin'),filtered.map(o=>[o.airport.i,o.airport.i+' — '+o.airport.n+' ('+o.aircraft.length+')']),'Todos os elegíveis',keep.origin);
  filtered=filtered.filter(o=>!$('origin').value||o.airport.i===$('origin').value);
  const n=filtered.reduce((s,o)=>s+o.aircraft.length,0);
  if(!model)$('origin-info').textContent='Escolha um modelo para localizar a frota.';
  else if(!p)$('origin-info').textContent='Modelo disponível na frota, mas ainda sem perfil técnico de triagem. É necessário cadastrar seus parâmetros antes de sugerir rotas.';
  else if(!filtered.length)$('origin-info').textContent='Nenhuma aeronave deste modelo e operação está registrada em aeroporto compatível com os filtros e dados de pista disponíveis.';
  else $('origin-info').textContent=fmt.format(n)+' aeronaves registradas · '+fmt.format(filtered.length)+' aeroportos elegíveis para partida. Localização não confirma reserva em tempo real.';
  $('search').disabled=!model||!p||!filtered.length;
  for(const id of ['country','region','city','origin'])$(id).disabled=!allOrigins.length;
}
function makeFilters(){return {target:Number($('hours').value)*60+Number($('minutes').value),tolerance:Number($('tolerance').value),country:$('country').value,region:$('region').value,city:$('city').value,origin:$('origin').value,operation:$('operation').value};}
function timeDelta(r){const d=r.duration-makeFilters().target;return d===0?'Tempo desejado':(d>0?'+':'−')+Math.abs(d)+' min';}
function renderPage(){
  const list=$('route-list');list.replaceChildren();const slice=results.slice(page*pageSize,(page+1)*pageSize);
  if(!slice.length){const e=document.createElement('p');e.className='vri-empty';e.textContent='Nenhuma rota atende a todos os critérios. Ajuste a duração, a tolerância ou a região de origem.';list.append(e);}
  for(const r of slice){const b=document.createElement('button');b.type='button';b.className='vri-route';b.setAttribute('aria-pressed',String(selected===r));
    b.innerHTML='<div class="vri-route-head"><span class="vri-badge '+esc(r.kind)+'">'+esc(kind(r))+'</span><small>'+esc(r.kind==='official'?(r.company+r.number):r.kind==='reference'?'VVX'+r.number:'SEM Nº OFICIAL')+'</small></div><div class="vri-route-airports"><div><strong>'+esc(r.dep.i)+'</strong><small>'+esc(r.dep.city||r.dep.n)+'</small></div><span class="vri-route-arrow" aria-hidden="true">→</span><div><strong>'+esc(r.arr.i)+'</strong><small>'+esc(r.arr.city||r.arr.n)+'</small></div></div><div class="vri-route-meta"><strong>'+esc(time(r.duration))+'</strong><span>'+fmt.format(Math.round(r.nm))+' NM</span><span>'+esc(timeDelta(r))+'</span><span>'+r.aircraft.length+' aeronave(s)</span></div>';
    b.addEventListener('click',()=>selectRoute(r));list.append(b);b.dataset.index=String(results.indexOf(r));}
  const pages=Math.max(1,Math.ceil(results.length/pageSize));$('pagination').hidden=pages<=1;$('page').textContent=(page+1)+' / '+pages;$('prev').disabled=page===0;$('next').disabled=page+1>=pages;
}
async function showMap(){
  if(!window.L){$('map').textContent='Visualizador de mapa indisponível.';return false;}
  if(!map){map=L.map($('map'),{minZoom:1,maxZoom:8,worldCopyJump:false,attributionControl:true}).setView([5,0],2);
    map.attributionControl.setPrefix('Leaflet');map.attributionControl.addAttribution('Natural Earth');
    mapLayer=L.layerGroup().addTo(map);routeLayer=L.layerGroup().addTo(map);
    geoPromise=fetch(config.map).then(r=>{if(!r.ok)throw Error('Mapa base indisponível');return r.json();}).then(g=>{
      for(const offset of [-360,0,360])L.geoJSON(g,{interactive:false,coordsToLatLng:c=>L.latLng(c[1],c[0]+offset),style:{color:'#34566a',weight:.6,fillColor:'#1a3948',fillOpacity:.9}}).addTo(mapLayer);
      // Keep route overlay above base polygons even if data loads late.
      if(selected)drawRoute(selected);
    }).catch(e=>{$('map-caption').textContent='Mapa de contorno indisponível; traçado ainda pode ser exibido.';console.warn(e);});
  }
  map.invalidateSize();return true;
}
function drawRoute(r){
  if(!map||!routeLayer)return;routeLayer.clearLayers();
  const pts=E.track(r.dep,r.arr),color=company==='VVX'?'#44d6df':'#b49aff';
  L.polyline(pts,{color,weight:4,opacity:1,dashArray:r.kind==='free'?'9 8':null,lineCap:'round'}).addTo(routeLayer);
  for(const [i,a] of [[0,r.dep],[pts.length-1,r.arr]]){const tooltip=document.createElement('span');tooltip.textContent=a.i+(i===0?' · origem':' · destino');L.circleMarker(pts[i],{radius:7,weight:3,color:i===0?'#62e59a':'#ffb068',fillColor:'#112b40',fillOpacity:1}).bindTooltip(tooltip,{permanent:true,direction:i===0?'left':'right',offset:[i===0?-8:8,0]}).addTo(routeLayer);}
  map.fitBounds(L.latLngBounds(pts),{padding:[44,44],maxZoom:7,animate:false});
}
function selectRoute(r){
  selected=r;for(const b of $('route-list').querySelectorAll('button'))b.setAttribute('aria-pressed',String(results[Number(b.dataset.index)]===r));
  $('map-caption').textContent=r.dep.i+' → '+r.arr.i+' · '+kind(r);
  const p=profile(),qual=a=>{const runway=a.r.filter(x=>x[0]>=p.runwayM&&x[1]>=p.widthM).sort((x,y)=>y[0]-x[0])[0];return runway?fmt.format(runway[0])+' × '+fmt.format(runway[1])+' m (pavimentada)':'—';};
  const cells=[['Origem',r.dep.i+' · '+r.dep.n],['Destino',r.arr.i+' · '+r.arr.n],['Pista elegível na origem',qual(r.dep)],['Pista elegível no destino',qual(r.arr)],['Distância direta',fmt.format(Math.round(r.nm))+' NM'],[r.kind==='free'?'Flight Time estimado':'Duração cadastrada na malha',time(r.duration)],['Block Time',r.kind==='free'?time(r.block):'Não informado pela malha'],['Operação',types[r.type]||r.type]];
  $('detail').innerHTML='<h3>'+esc(r.dep.i+' → '+r.arr.i)+'</h3><div class="vri-detail-grid">'+cells.map(([l,v])=>'<div class="vri-detail-cell"><span>'+esc(l)+'</span><strong>'+esc(v)+'</strong></div>').join('')+'</div><strong>'+r.aircraft.length+' aeronave(s) registrada(s) na origem · '+esc($('aircraft').value)+'</strong><div class="vri-regs">'+r.aircraft.map(x=>'<span class="vri-reg">'+esc(x.name.split(' - ')[0]||x.id||'Sem matrícula')+'</span>').join('')+'</div><p>Triagem de pista e alcance para simulação. Não confirma disponibilidade real nem performance em condições específicas.</p>';
  showMap().then(ok=>{if(ok&&selected===r)drawRoute(r);});
}
async function run(e){
  e.preventDefault();const n=++searchSeq;const filters=makeFilters(),p=profile();
  if(!p||filters.target<=0){$('origin-info').textContent='Informe uma aeronave com perfil e tempo maior que zero.';return;}
  $('search').disabled=true;$('search').textContent='Calculando rotas…';$('origin-info').textContent='Cruzando frota, aeroportos, pistas e malha oficial…';
  // Yield so loading state is painted before the worldwide search.
  await new Promise(resolve=>setTimeout(resolve,30));
  if(n!==searchSeq){$('search').textContent='Buscar rotas inteligentes';return;}
  let problem=null;
  try{
    const out=E.search({company,aircraft:$('aircraft').value,records,airports,profile:p,routes,filters,includeFree:$('free').checked});
    if(n!==searchSeq)return;
    results=out.routes;page=0;selected=null;
    for(const [key,value] of Object.entries({origins:out.origins,official:out.officialCount,reference:out.referenceCount,free:out.freeCount}))$('stat-'+key).textContent=fmt.format(value);
    $('reference-stat').hidden=company!=='VAX';
    $('summary').textContent=fmt.format(out.total)+' resultado(s) · faixa '+time(out.lo)+' a '+time(out.hi)+(out.total>results.length?' · '+results.length+' melhores exibidos':'')+'. '+(!out.officialCount&&!out.referenceCount?'Sem rota da malha compatível; pesquisados Free Flights.':'Prioridade para a malha existente.');
    $('results').hidden=false;renderPage();
    if(results.length)selectRoute(results[0]);else{$('map-caption').textContent='Nenhuma rota selecionada';$('detail').replaceChildren();await showMap();if(routeLayer)routeLayer.clearLayers();if(map)map.setView([5,0],2);}
  }catch(error){console.error(error);$('results').hidden=true;problem='Falha no cálculo das rotas: '+error.message;}
  finally{$('search').textContent='Buscar rotas inteligentes';if(n===searchSeq){updateGeo('origin');if(problem)$('origin-info').textContent=problem;}}
}
options($('hours'),Array.from({length:25},(_,i)=>[String(i),i+' h']),null,'2');options($('minutes'),Array.from({length:12},(_,i)=>[String(i*5),String(i*5).padStart(2,'0')+' min']),null,'0');
for(const b of document.querySelectorAll('#vri [data-cia]'))b.addEventListener('click',()=>choose(b.dataset.cia));
$('retry').addEventListener('click',()=>company&&choose(company));$('refresh').addEventListener('click',()=>choose(company));
$('aircraft').addEventListener('change',()=>{hideResults();setOperation();updateGeo('all');});
$('operation').addEventListener('change',()=>{hideResults();updateGeo('all');});
for(const id of ['country','region','city','origin'])$(id).addEventListener('change',()=>{hideResults();updateGeo(id);});
for(const id of ['hours','minutes','tolerance','free'])$(id).addEventListener('change',hideResults);
$('reset').addEventListener('click',()=>{$('form').reset();$('hours').value='2';$('minutes').value='0';$('tolerance').value='15';hideResults();setOperation();updateGeo('all');});
$('form').addEventListener('submit',run);$('prev').addEventListener('click',()=>{if(page>0){page--;renderPage();}});$('next').addEventListener('click',()=>{if((page+1)*pageSize<results.length){page++;renderPage();}});
$('world').addEventListener('click',()=>{if(map)map.setView([5,0],2);});
$('top').addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));window.addEventListener('scroll',()=>$('top').hidden=window.scrollY<400,{passive:true});
})();
