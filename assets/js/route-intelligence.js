(function(){
'use strict';
const E=window.VolarRouteEngine,$=id=>document.getElementById('vri-'+id);
const config={fleet:{VVX:'/api/frota',VAX:'/api/frota-vax'},routes:'assets/data/routes.csv',vaxRoutes:null,world:'assets/data/route-intelligence/world-airports.json',profiles:'assets/data/route-intelligence/aircraft-profiles.json',map:'assets/data/route-intelligence/world-map.geojson'};
let company='',records=[],airports=null,db=null,profiles=null,routes=null,allOrigins=[],comparison=null,controller=null,seq=0,results=[],page=0,selected=null,map=null,mapLayer=null,routeLayer=null,geoPromise=null,searchSeq=0;const pageSize=10;
let airportLayer=null,selectionLayer=null,mapObserver=null,mapMode='all',mapLimit='all',mapRenderSeq=0,mapKey='',mapAnchor=0,hoverIndex=-1;
const lineRegistry=new Map();
let hitCache=null,routeHoverTooltip=null,routeHoverIndex=-1,hoverFrame=0,lastPointerEvent=null;
let listFiltered=false;
let expanded=false,nativeFullscreen=false,expandTransition=0,resizeTransition=0,scrollBackup=null;
const routePalette=['#44d6df','#f3c05f','#b49aff','#62e59a','#ff8e9c','#75aaff','#ffae6d','#e6a0f5','#a5e675','#87d4ff','#f8e078','#ff759d','#84e9d1','#ed9e72','#9894ff','#d2e79b','#edb7cf','#71c4ac','#f7a5ff','#c6b5ff'];
function routeColor(index){if(index<0)return '#44d6df';if(index<routePalette.length)return routePalette[index];const j=index-routePalette.length;return 'hsl('+((j*137.507764+19)%360).toFixed(2)+' '+[76,88,65][j%3]+'% '+[61,73,54,66][Math.floor(j/3)%4]+'%)';}
const numberLabel=r=>r.kind==='official'?r.company+r.number:r.kind==='reference'?'VVX'+r.number:'SEM Nº OFICIAL';
const routeIndex=r=>results.indexOf(r);
function pairKey(r){return [r.dep.i,r.arr.i].sort().join('>');}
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
function clearMapRoutes(){mapRenderSeq++;clearPointerInteraction();invalidateHitCache();mapKey='';lineRegistry.clear();hoverIndex=-1;if(routeLayer)routeLayer.clearLayers();if(airportLayer)airportLayer.clearLayers();if(selectionLayer)selectionLayer.clearLayers();if(map)map.closePopup();}
function hideResults(){if(expanded)closeExpanded();searchSeq++;clearMapRoutes();results=[];selected=null;listFiltered=false;$('results').hidden=true;$('route-list').replaceChildren();}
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
  allOrigins=p&&model?E.origins(records,model,airports,p,operation,{routes,company}):[];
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
  options($('origin'),filtered.map(o=>[o.airport.i,o.airport.i+' — '+o.airport.n+' ('+o.aircraft.length+')'+(o.officialOnly?' · somente malha oficial (alerta de pista)':'')]),'Todos os elegíveis',keep.origin);
  filtered=filtered.filter(o=>!$('origin').value||o.airport.i===$('origin').value);
  const n=filtered.reduce((s,o)=>s+o.aircraft.length,0);
  if(!model)$('origin-info').textContent='Escolha um modelo para localizar a frota.';
  else if(!p)$('origin-info').textContent='Modelo disponível na frota, mas ainda sem perfil técnico de triagem. É necessário cadastrar seus parâmetros antes de sugerir rotas.';
  else if(!filtered.length)$('origin-info').textContent='Nenhuma aeronave deste modelo e operação está registrada em aeroporto elegível pelos filtros e pela malha ou triagem técnica.';
  else $('origin-info').textContent=fmt.format(n)+' aeronaves registradas · '+fmt.format(filtered.length)+' aeroportos elegíveis para partida. Localização não confirma reserva em tempo real.'+(filtered.some(o=>o.officialOnly)?' Origens com alerta de pista: somente rotas oficiais que autorizam expressamente o modelo.':'');
  $('search').disabled=!model||!p||!filtered.length;
  for(const id of ['country','region','city','origin'])$(id).disabled=!allOrigins.length;
}
function makeFilters(){return {target:Number($('hours').value)*60+Number($('minutes').value),tolerance:Number($('tolerance').value),country:$('country').value,region:$('region').value,city:$('city').value,origin:$('origin').value,operation:$('operation').value};}
function timeDelta(r){const d=r.duration-makeFilters().target;return d===0?'Tempo desejado':(d>0?'+':'−')+Math.abs(d)+' min';}
function flightNumberMarkup(r){
  if(r.kind==='free')return '<small class="vri-free-number">'+esc(numberLabel(r))+'</small>';
  const label=r.kind==='reference'?'REF. VVX':'Nº DO VOO';
  return '<span class="vri-flight-number"><span class="vri-flight-number-label">'+label+'</span><strong class="vri-flight-number-value">'+esc(numberLabel(r))+'</strong></span>';
}
function warningLabel(r){
  const warnings=r.warnings||[],codes=[...new Set(warnings.filter(w=>w.kind==='runway').map(w=>w.icao))];
  const parts=[];
  if(codes.length)parts.push('Pista: '+codes.join(', '));
  if(warnings.some(w=>w.kind==='range'))parts.push('Alcance');
  return parts.length?'Atenção à triagem · '+parts.join(' · '):'';
}
function warningText(w){
  if(w.kind==='range')return 'Alcance: distância estimada de '+fmt.format(Math.round(w.estimatedNm))+' NM excede o parâmetro de '+fmt.format(w.maxNm)+' NM.';
  const role=w.role==='origin'?'Origem':'Destino';
  const available=w.runway?'Maior pista pavimentada registrada: '+fmt.format(w.runway.length)+' × '+fmt.format(w.runway.width)+' m.':'Sem dados de dimensões de pista pavimentada na base.';
  return role+' '+w.icao+': '+available+' Nenhuma pista atende aos parâmetros de triagem de '+fmt.format(w.minLength)+' × '+fmt.format(w.minWidth)+' m.';
}
function warningDetail(r){
  if(!r.warnings?.length)return '';
  return '<div class="vri-technical-warning"><strong><i class="fas fa-exclamation-triangle" aria-hidden="true"></i> Atenção à triagem técnica</strong><ul>'+r.warnings.map(w=>'<li>'+esc(warningText(w))+'</li>').join('')+'</ul><p>Modelo autorizado na malha oficial. A sugestão não comprova performance operacional; valide as condições no simulador, EFB ou planejador antes de voar.</p></div>';
}
function updateListSelection(){
  $('selection-bar').hidden=!selected;
  $('selection-count').textContent=listFiltered&&selected?'1 de '+fmt.format(results.length)+' rota(s) · seleção no mapa':'Rota selecionada';
  $('selection-bar').classList.toggle('is-filtered',listFiltered&&!!selected);
  $('clear-selection').setAttribute('aria-label',listFiltered?'Limpar seleção do mapa e exibir todas as rotas':'Limpar seleção da rota');
}
function renderPage(){
  const list=$('route-list');list.replaceChildren();const slice=listFiltered&&selected?[selected]:results.slice(page*pageSize,(page+1)*pageSize);
  if(!slice.length){const e=document.createElement('p');e.className='vri-empty';e.textContent='Nenhuma rota atende a todos os critérios. Ajuste a duração, a tolerância ou a região de origem.';list.append(e);}
  for(const r of slice){const index=routeIndex(r),b=document.createElement('button');b.type='button';b.className='vri-route';b.setAttribute('aria-pressed',String(selected===r));b.style.setProperty('--vri-route-color',routeColor(index));
    b.innerHTML='<div class="vri-route-head"><span class="vri-route-kind"><i class="vri-route-swatch" aria-hidden="true"></i><span class="vri-badge '+esc(r.kind)+'">'+esc(kind(r))+'</span></span>'+flightNumberMarkup(r)+'</div><div class="vri-route-airports"><div><strong>'+esc(r.dep.i)+'</strong><small>'+esc(r.dep.city||r.dep.n)+'</small></div><span class="vri-route-arrow" aria-hidden="true">→</span><div><strong>'+esc(r.arr.i)+'</strong><small>'+esc(r.arr.city||r.arr.n)+'</small></div></div><div class="vri-route-meta"><strong>'+esc(time(r.duration))+'</strong><span>'+fmt.format(Math.round(r.nm))+' NM</span><span>'+esc(timeDelta(r))+'</span><span>'+r.aircraft.length+' aeronave(s)</span></div>'+(warningLabel(r)?'<span class="vri-route-warning"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i> '+esc(warningLabel(r))+'</span>':'');
    b.addEventListener('click',()=>selectRoute(r));b.addEventListener('pointerenter',()=>highlightRoute(index));b.addEventListener('pointerleave',()=>highlightRoute(-1));list.append(b);b.dataset.index=String(index);}
  const pages=Math.max(1,Math.ceil(results.length/pageSize));$('pagination').hidden=listFiltered||pages<=1;$('page').textContent=(page+1)+' / '+pages;$('prev').disabled=listFiltered||page===0;$('next').disabled=listFiltered||page+1>=pages;updateListSelection();
}
// The map keeps the exact local Natural Earth layer of V1.0.0.
async function showMap(){
  if(!window.L){$('map').textContent='Visualizador de mapa indisponível.';return false;}
  if(!map){
    map=L.map($('map'),{minZoom:0,maxZoom:8,worldCopyJump:false,attributionControl:true}).setView([5,0],2);
    map.attributionControl.setPrefix('Leaflet');map.attributionControl.addAttribution('Natural Earth');
    // Separate panes guarantee late-arriving land polygons never cover clickable routes.
    for(const [name,z] of [['vri-base',350],['vri-lines',420],['vri-airports',430],['vri-selection',440]]){
      const pane=map.createPane(name);pane.style.zIndex=String(z);
      pane.style.pointerEvents='none';
    }
    mapLayer=L.layerGroup().addTo(map);routeLayer=L.layerGroup().addTo(map);
    airportLayer=L.layerGroup().addTo(map);selectionLayer=L.layerGroup().addTo(map);
    geoPromise=fetch(config.map).then(r=>{if(!r.ok)throw Error('Mapa base indisponível');return r.json();}).then(g=>{
      for(const offset of [-360,0,360])L.geoJSON(g,{pane:'vri-base',interactive:false,coordsToLatLng:c=>L.latLng(c[1],c[0]+offset),style:{color:'#34566a',weight:.6,fillColor:'#1a3948',fillOpacity:.9}}).addTo(mapLayer);
      $('map-status').hidden=true;
    }).catch(e=>{$('map-status').textContent='Mapa de contorno indisponível; as rotas ainda podem ser visualizadas.';$('map-status').hidden=false;console.warn(e);});
    map.on('zoomend',refreshOffsets);
    map.on('moveend resize viewreset',invalidateHitCache);
    // One permanent hit-test handler for the map, independent of SVG path
    // ordering, selected labels, tooltip DOM, or the fullscreen layout.
    map.on('click',handleMapRouteClick);
    map.on('mousemove',handleMapRouteHover);
    map.on('mouseout',clearPointerInteraction);
    map.on('movestart zoomstart',clearPointerInteraction);
    if(typeof ResizeObserver==='function'){mapObserver=new ResizeObserver(()=>{if(map&&$('map').clientWidth&&$('map').clientHeight)map.invalidateSize({pan:true,animate:false,debounceMoveend:true});});mapObserver.observe($('map'));}
  }
  await new Promise(resolve=>requestAnimationFrame(resolve));
  map.invalidateSize({pan:true,animate:false});return true;
}
function visibleRouteIndices(){
  if(mapMode==='single')return selected?[routeIndex(selected)].filter(i=>i>=0):[];
  const limit=mapLimit==='all'?results.length:Math.min(Number(mapLimit),results.length);
  const indices=Array.from({length:limit},(_,i)=>i),active=routeIndex(selected);
  // A card beyond the current display limit remains selectable: replace the last
  // displayed route rather than invisibly exceeding the requested number.
  if(limit&&active>=limit)indices[limit-1]=active;
  return indices;
}
function alignTrack(r,anchor){
  const raw=E.track(r.dep,r.arr),middle=raw[Math.floor(raw.length/2)][1];
  const shift=360*Math.round((anchor-middle)/360);
  return raw.map(([lat,lon])=>[lat,lon+shift]);
}
function chooseAnchor(indices){
  if(!indices.length)return 0;
  // Use a circular mean of route midpoints, preserving a continuous world
  // copy around the antimeridian when routes are concentrated there.
  let x=0,y=0;
  for(const i of indices){const r=results[i],pts=E.track(r.dep,r.arr),m=pts[Math.floor(pts.length/2)][1]*Math.PI/180;x+=Math.cos(m);y+=Math.sin(m);}
  return Math.hypot(x,y)<1e-7?0:Math.atan2(y,x)*180/Math.PI;
}
function offsetTrack(raw,offset){
  if(!offset||!map)return raw;
  const zoom=map.getZoom(),pts=raw.map(p=>map.project(p,zoom));
  return pts.map((p,i)=>{
    if(i===0||i===pts.length-1)return raw[i];
    const a=pts[i-1],b=pts[i+1],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    if(!len)return raw[i];
    const d=offset*Math.sin(Math.PI*i/(pts.length-1)),q=map.unproject([p.x-d*dy/len,p.y+d*dx/len],zoom);
    return [q.lat,q.lng];
  });
}
function refreshOffsets(){
  for(const e of lineRegistry.values())if(e.offset){e.drawn=offsetTrack(e.raw,e.offset);e.line.setLatLngs(e.drawn);}
  invalidateHitCache();
}
function invalidateHitCache(){hitCache=null;}
function clearPointerInteraction(){
  if(hoverFrame){cancelAnimationFrame(hoverFrame);hoverFrame=0;}
  lastPointerEvent=null;routeHoverIndex=-1;
  if(routeHoverTooltip){routeHoverTooltip.remove();routeHoverTooltip=null;}
  if(map)map.getContainer().style.cursor='';
  if(hoverIndex!==-1)highlightRoute(-1);
}
function segmentDistanceSquared(px,py,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
  const t=len?Math.max(0,Math.min(1,((px-a.x)*dx+(py-a.y)*dy)/len)):0;
  return (px-a.x-t*dx)**2+(py-a.y-t*dy)**2;
}
function geometryForHitTest(){
  if(hitCache)return hitCache;
  hitCache=[];
  for(const [index,e] of lineRegistry){
    const points=(e.drawn||e.raw).map(p=>map.latLngToLayerPoint(p));
    if(points.length<2)continue;
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const p of points){minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);}
    hitCache.push({index,points,minX,minY,maxX,maxY});
  }
  return hitCache;
}
function routesAtPoint(event,radius=12){
  if(!map||!lineRegistry.size)return [];
  const p=event.layerPoint||(event.latlng?map.latLngToLayerPoint(event.latlng):null);
  if(!p)return [];
  const found=[],radius2=radius*radius;
  for(const g of geometryForHitTest()){
    if(p.x<g.minX-radius||p.x>g.maxX+radius||p.y<g.minY-radius||p.y>g.maxY+radius)continue;
    let dist2=Infinity;
    for(let j=1;j<g.points.length;j++){dist2=Math.min(dist2,segmentDistanceSquared(p.x,p.y,g.points[j-1],g.points[j]));if(dist2===0)break;}
    if(dist2<=radius2)found.push({index:g.index,distance:Math.sqrt(dist2)});
  }
  return found.sort((a,b)=>a.distance-b.distance||a.index-b.index);
}
function handleMapRouteClick(event){
  // Click coordinates are resolved anew every time. In particular, do not use
  // the previous selection or stored hover target as the click candidate.
  const radius=(event.originalEvent?.pointerType==='touch'||event.originalEvent?.sourceCapabilities?.firesTouchEvents)?20:12;
  const hits=routesAtPoint(event,radius);
  clearPointerInteraction();
  if(!hits.length)return;
  const winner=hits[0],entry=lineRegistry.get(winner.index);
  if(map)map.closePopup();
  selectMapRoute(winner.index);
  // At crossings or identical tracks, offer the genuinely ambiguous choices.
  // A separate visible path is selected immediately, even when a prior result
  // has already filtered the left-hand card list.
  const tied=hits.filter(h=>h.distance<=winner.distance+2.25).map(h=>h.index);
  const candidates=[...new Set([winner.index,...(entry?.group||[]),...tied])];
  if(candidates.length>1&&event.latlng)showCoincident(candidates,event.latlng);
}
function handleMapRouteHover(event){
  lastPointerEvent=event;
  if(hoverFrame)return;
  hoverFrame=requestAnimationFrame(()=>{
    hoverFrame=0;const e=lastPointerEvent;
    if(!e||!map)return;
    const hit=routesAtPoint(e,9)[0];
    if(!hit){clearPointerInteraction();return;}
    if(routeHoverIndex!==hit.index){
      if(routeHoverTooltip)routeHoverTooltip.remove();
      routeHoverIndex=hit.index;
      const r=results[hit.index],group=lineRegistry.get(hit.index)?.group||[hit.index];
      routeHoverTooltip=L.tooltip({direction:'top',offset:[0,-12],interactive:false,opacity:.97,className:'vri-route-tip'}).setLatLng(e.latlng).setContent(routeTooltip(r,hit.index,group)).addTo(map);
      highlightRoute(hit.index);
    }else if(routeHoverTooltip)routeHoverTooltip.setLatLng(e.latlng);
    map.getContainer().style.cursor='pointer';
  });
}
function routeTooltip(r,index,group){
  const box=document.createElement('div');box.innerHTML='<strong>'+esc(r.dep.i+' → '+r.arr.i)+'</strong><br>'+esc(numberLabel(r))+' · '+esc(kind(r))+'<br>'+esc(time(r.duration))+' · '+fmt.format(Math.round(r.nm))+' NM'+(warningLabel(r)?'<small class="vri-tooltip-warning">'+esc(warningLabel(r))+'</small>':'')+(group.length>1?'<small>'+group.length+' voos neste trecho · clique para escolher</small>':'');
  return box;
}
function highlightRoute(index){
  hoverIndex=index;
  const active=routeIndex(selected);
  for(const [i,e] of lineRegistry){
    const focus=i===active,hover=i===index;
    e.line.setStyle({weight:focus?5:hover?4.5:3,opacity:focus||hover?1:active<0?.86:.67});
  }
  // Preserve the selected line above the others; hover is temporarily foremost.
  if(lineRegistry.has(active))lineRegistry.get(active).line.bringToFront();
  if(lineRegistry.has(index))lineRegistry.get(index).line.bringToFront();
  for(const b of $('route-list').querySelectorAll('button[data-index]'))b.classList.toggle('is-map-hover',Number(b.dataset.index)===index);
}
function selectMapRoute(index){
  const r=results[index];if(!r)return;
  selectRoute(r,{fromMap:true});
}
function showCoincident(group,latlng){
  if(group.length<2||mapMode!=='all')return;
  const content=document.createElement('div');content.className='vri-coincident-list';
  const heading=document.createElement('div');heading.className='vri-coincident-title';heading.textContent='Escolha a rota neste ponto';content.append(heading);
  for(const i of group){
    const r=results[i],b=document.createElement('button');b.type='button';b.style.setProperty('--vri-route-color',routeColor(i));
    b.innerHTML='<i class="vri-route-swatch" aria-hidden="true"></i>'+esc(r.dep.i+' → '+r.arr.i)+' · '+esc(numberLabel(r))+' · '+esc(time(r.duration));b.addEventListener('click',()=>{map.closePopup();selectMapRoute(i);});content.append(b);
  }
  L.popup({maxWidth:300,autoClose:true,closeButton:true}).setLatLng(latlng).setContent(content).openOn(map);
}
function drawSelection(){
  if(!selectionLayer)return;selectionLayer.clearLayers();
  const index=routeIndex(selected),entry=lineRegistry.get(index);if(!entry)return;
  const r=selected,pts=entry.raw;
  for(const [i,a] of [[0,r.dep],[pts.length-1,r.arr]]){
    const start=i===0,tooltip=document.createElement('span');tooltip.textContent=a.i+(start?' · origem':' · destino');
    L.circleMarker(pts[i],{pane:'vri-selection',interactive:false,radius:7,weight:3,color:start?'#62e59a':'#ffb068',fillColor:'#112b40',fillOpacity:1}).bindTooltip(tooltip,{permanent:true,direction:start?'left':'right',offset:[start?-8:8,0]}).addTo(selectionLayer);
  }
}
function rebuildMap(indices){
  clearPointerInteraction();invalidateHitCache();routeLayer.clearLayers();airportLayer.clearLayers();selectionLayer.clearLayers();lineRegistry.clear();map.closePopup();
  mapAnchor=chooseAnchor(indices);
  const groups=new Map(),points=new Map();
  for(const i of indices){const key=pairKey(results[i]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);}
  for(const index of indices){
    const r=results[index],raw=alignTrack(r,mapAnchor),group=groups.get(pairKey(r)),slot=group.indexOf(index)-(group.length-1)/2;
    // Coincident directions get parallel color lanes, fading to the true endpoints.
    const offset=slot*6*(r.dep.i<=r.arr.i?1:-1),drawn=offsetTrack(raw,offset),line=L.polyline(drawn,{pane:'vri-lines',interactive:false,color:routeColor(index),weight:3,opacity:.85,dashArray:r.kind==='free'?'9 8':null,lineCap:'round'});
    line.addTo(routeLayer);lineRegistry.set(index,{line,raw,drawn,offset,group});
    for(const [a,p] of [[r.dep,raw[0]],[r.arr,raw[raw.length-1]]]){
      const key=a.i+':'+Math.round(p[1]*1000);
      if(!points.has(key))points.set(key,p);
    }
  }
  if(mapMode==='all')for(const p of points.values())L.circleMarker(p,{pane:'vri-airports',interactive:false,radius:3.5,weight:1.5,color:'#a9c6d4',fillColor:'#142b40',fillOpacity:1}).addTo(airportLayer);
}
function fitRoutes(){
  if(!map)return;
  const pts=[...lineRegistry.values()].flatMap(e=>e.raw);
  if(pts.length){map.invalidateSize({pan:false});map.fitBounds(L.latLngBounds(pts),{padding:[52,52],maxZoom:7,animate:false});refreshOffsets();}
  else map.setView([5,0],2);
}
function updateMapControls(){
  $('map-all').setAttribute('aria-pressed',String(mapMode==='all'));$('map-single').setAttribute('aria-pressed',String(mapMode==='single'));
  $('map-limit').disabled=mapMode==='single';$('map-single').disabled=!selected;$('fit').disabled=!results.length;
  const indices=visibleRouteIndices();
  $('map-count').textContent=fmt.format(indices.length)+' de '+fmt.format(results.length)+' rota(s) no mapa';
  $('map-caption').textContent=selected?selected.dep.i+' → '+selected.arr.i+' · '+kind(selected):'Nenhuma rota selecionada';
  updateExpandedContext();
}
async function renderMap({fit=false}={}){
  const seqBefore=++mapRenderSeq;
  updateMapControls();
  if(!await showMap()||seqBefore!==mapRenderSeq||$('results').hidden)return;
  const visible=visibleRouteIndices(),key=mapMode+':'+visible.join(',');
  if(mapKey!==key){rebuildMap(visible);mapKey=key;fit=true;}
  drawSelection();highlightRoute(-1);
  if(fit)fitRoutes();
}
// V1.2.0: expand the existing workspace; never clone/recreate its map or cards.
function updateExpandedContext(){
  $('expanded-context').textContent=[company,$('aircraft').value,fmt.format(results.length)+' rota(s)'].filter(Boolean).join(' · ');
}
function refreshExpandedMapSize(){
  const ticket=++resizeTransition;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(ticket!==resizeTransition||!map||$('results').hidden)return;
    // Leaflet's pan correction preserves geographical center and existing zoom.
    map.invalidateSize({pan:true,animate:false,debounceMoveend:true});
    refreshOffsets();
  }));
}
function applyExpandedUI(active){
  const workspace=$('workspace'),root=document.getElementById('vri');
  workspace.classList.toggle('is-expanded',active);
  root.classList.toggle('vri-expanded-root',active);
  $('expanded-header').hidden=!active;
  $('expand').hidden=active;
  $('expand').setAttribute('aria-expanded',String(active));
  if(active){
    workspace.setAttribute('role','dialog');workspace.setAttribute('aria-modal','true');workspace.setAttribute('aria-labelledby','vri-expanded-title');
    updateExpandedContext();
  }else{
    workspace.removeAttribute('role');workspace.removeAttribute('aria-modal');workspace.removeAttribute('aria-labelledby');
  }
}
async function openExpanded(){
  if(expanded||$('results').hidden)return;
  const workspace=$('workspace'),ticket=++expandTransition;expanded=true;
  scrollBackup={body:document.body.style.overflow,html:document.documentElement.style.overflow,x:window.scrollX,y:window.scrollY};
  document.body.style.overflow='hidden';document.documentElement.style.overflow='hidden';
  applyExpandedUI(true);
  $('close-expanded').focus({preventScroll:true});
  refreshExpandedMapSize();
  // Native fullscreen is optional. CSS fixed viewport remains fully functional
  // on browsers/devices that reject or do not implement requestFullscreen().
  if(typeof workspace.requestFullscreen==='function'&&document.fullscreenEnabled!==false&&!document.fullscreenElement){
    try{
      await workspace.requestFullscreen();
      if(ticket!==expandTransition||!expanded){
        if(document.fullscreenElement===workspace&&typeof document.exitFullscreen==='function')await document.exitFullscreen();
        return;
      }
      nativeFullscreen=document.fullscreenElement===workspace;
      refreshExpandedMapSize();
    }catch(e){if(ticket===expandTransition&&expanded)refreshExpandedMapSize();}
  }
}
async function closeExpanded({exitNative=true}={}){
  if(!expanded)return;
  const workspace=$('workspace'),ticket=++expandTransition,backup=scrollBackup;
  expanded=false;scrollBackup=null;nativeFullscreen=false;
  if(exitNative&&document.fullscreenElement===workspace&&typeof document.exitFullscreen==='function'){
    try{await document.exitFullscreen();}catch(e){/* CSS state is restored regardless. */}
  }
  if(ticket!==expandTransition||expanded)return;
  applyExpandedUI(false);
  if(backup){document.body.style.overflow=backup.body;document.documentElement.style.overflow=backup.html;window.scrollTo({left:backup.x,top:backup.y,behavior:'instant'});}
  $('expand').focus({preventScroll:true});
  refreshExpandedMapSize();
}
function onFullscreenChange(){
  if(document.fullscreenElement===$('workspace')){
    if(!expanded){if(typeof document.exitFullscreen==='function')document.exitFullscreen().catch(()=>{});return;}
    nativeFullscreen=true;refreshExpandedMapSize();
  }else if(nativeFullscreen){
    nativeFullscreen=false;if(expanded)closeExpanded({exitNative:false});
  }
}
function expandedKeydown(e){
  if(!expanded)return;
  if(e.key==='Escape'){e.preventDefault();closeExpanded();return;}
  // Keep keyboard navigation within the expanded workspace, even in CSS fallback.
  if(e.key!=='Tab')return;
  const items=[...$('workspace').querySelectorAll('a[href],button,select,input,textarea,[tabindex]')].filter(n=>!n.disabled&&n.tabIndex>=0&&n.getClientRects().length);
  if(!items.length)return;
  const first=items[0],last=items[items.length-1],active=document.activeElement;
  if(e.shiftKey&&(active===first||!$('workspace').contains(active))){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&(active===last||!$('workspace').contains(active))){e.preventDefault();first.focus();}
}
function setMapMode(mode){
  if(mode==='single'&&!selected)return;
  mapMode=mode;renderMap({fit:true});
}
function clearRouteSelection(){
  // Restore the previous list page and original search results, without refetch.
  clearPointerInteraction();selected=null;listFiltered=false;hoverIndex=-1;
  if(map)map.closePopup();
  if(mapMode==='single')mapMode='all';
  $('detail').innerHTML='<p>Selecione uma rota no mapa ou na lista para visualizar seus detalhes.</p>';
  renderPage();renderMap();
}
function selectRoute(r,{fromMap=false,fit=false}={}){
  const index=routeIndex(r);if(index<0)return;selected=r;
  // A click on the map isolates that result only in the left-hand list.
  // The list page is deliberately unchanged so clearing restores the previous page.
  if(fromMap){listFiltered=true;renderPage();}
  else{
    for(const b of $('route-list').querySelectorAll('button'))b.setAttribute('aria-pressed',String(results[Number(b.dataset.index)]===r));
    updateListSelection();
  }
  $('map-caption').textContent=r.dep.i+' → '+r.arr.i+' · '+kind(r);
  const p=profile(),qual=a=>{const paved=a.r.filter(x=>x[2]==='paved').sort((x,y)=>y[0]-x[0]);const runway=paved.find(x=>x[0]>=p.runwayM&&x[1]>=p.widthM),known=runway||paved[0];return known?fmt.format(known[0])+' × '+fmt.format(known[1])+' m'+(runway?' (atende à triagem)':' (fora da triagem)'):'Dados de pista indisponíveis';};
  const cells=[['Origem',r.dep.i+' · '+r.dep.n],['Destino',r.arr.i+' · '+r.arr.n],['Pista na origem',qual(r.dep)],['Pista no destino',qual(r.arr)],['Distância direta',fmt.format(Math.round(r.nm))+' NM'],[r.kind==='free'?'Flight Time estimado':'Duração cadastrada na malha',time(r.duration)],['Block Time',r.kind==='free'?time(r.block):'Não informado pela malha'],['Operação',types[r.type]||r.type]];
  $('detail').innerHTML='<h3 class="vri-detail-title" style="--vri-route-color:'+routeColor(index)+'"><i class="vri-route-swatch" aria-hidden="true"></i>'+esc(r.dep.i+' → '+r.arr.i)+'</h3>'+warningDetail(r)+'<div class="vri-detail-grid">'+cells.map(([l,v])=>'<div class="vri-detail-cell"><span>'+esc(l)+'</span><strong>'+esc(v)+'</strong></div>').join('')+'</div><strong>'+r.aircraft.length+' aeronave(s) registrada(s) na origem · '+esc($('aircraft').value)+'</strong><div class="vri-regs">'+r.aircraft.map(x=>'<span class="vri-reg">'+esc(x.name.split(' - ')[0]||x.id||'Sem matrícula')+'</span>').join('')+'</div><p>Triagem de pista e alcance para simulação. Não confirma disponibilidade real nem performance em condições específicas.</p>';
  renderMap({fit:fit||mapMode==='single'});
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
    clearMapRoutes();results=out.routes;page=0;selected=null;listFiltered=false;
    for(const [key,value] of Object.entries({origins:out.origins,official:out.officialCount,reference:out.referenceCount,free:out.freeCount}))$('stat-'+key).textContent=fmt.format(value);
    $('reference-stat').hidden=company!=='VAX';
    $('summary').textContent=fmt.format(out.total)+' resultado(s) · faixa '+time(out.lo)+' a '+time(out.hi)+(out.total>results.length?' · '+results.length+' melhores exibidos':'')+'. '+(!out.officialCount&&!out.referenceCount?'Sem rota da malha compatível; pesquisados Free Flights.':'Prioridade para a malha existente.');
    $('results').hidden=false;renderPage();
    if(results.length)selectRoute(results[0],{fit:true});else{$('map-caption').textContent='Nenhuma rota selecionada';$('detail').replaceChildren();await renderMap({fit:true});}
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
$('form').addEventListener('submit',run);$('clear-selection').addEventListener('click',clearRouteSelection);$('prev').addEventListener('click',()=>{if(!listFiltered&&page>0){page--;renderPage();}});$('next').addEventListener('click',()=>{if(!listFiltered&&(page+1)*pageSize<results.length){page++;renderPage();}});
$('expand').addEventListener('click',openExpanded);$('close-expanded').addEventListener('click',()=>closeExpanded());
document.addEventListener('fullscreenchange',onFullscreenChange);document.addEventListener('keydown',expandedKeydown);
$('map-all').addEventListener('click',()=>setMapMode('all'));$('map-single').addEventListener('click',()=>setMapMode('single'));
$('map-limit').addEventListener('change',()=>{mapLimit=$('map-limit').value;renderMap({fit:true});});
$('fit').addEventListener('click',()=>fitRoutes());
$('world').addEventListener('click',()=>{if(map){const size=map.getSize(),zoom=Math.max(0,Math.min(2,Math.floor(Math.log2(Math.max(256,Math.min(size.x,size.y*2))/256))));map.setView([5,mapAnchor],zoom);}});
$('top').addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));window.addEventListener('scroll',()=>$('top').hidden=window.scrollY<400,{passive:true});
})();
