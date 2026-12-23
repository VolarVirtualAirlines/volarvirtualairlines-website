/* Volar Route Map 1.0.4 — componente independente do Performance Center.
   Recebe agregações origem/destino, não consulta voos nem simula trajetórias GPS. */
(() => {
  'use strict';
  const SOURCES=[
    'https://cdn.jsdelivr.net/gh/mwgg/Airports@master/airports.json',
    'https://raw.githubusercontent.com/mwgg/Airports/master/airports.json'
  ];
  let indexPromise=null;
  const key=r=>String(r.origin||'')+'|'+String(r.destination||'');
  const icao=v=>String(v??'').trim().toUpperCase();
  const numeric=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
  async function loadAirports(){
    if(!indexPromise){
      indexPromise=(async()=>{
        for(const url of SOURCES){
          const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),16000);
          try{
            const response=await fetch(url,{signal:ctl.signal});
            if(!response.ok)throw Error('HTTP '+response.status);
            const data=await response.json();
            if(!data||typeof data!=='object'||Array.isArray(data)||!data.SBGR)throw Error('Base inválida');
            return data;
          }catch(error){/* tenta a mesma base no servidor alternativo */}
          finally{clearTimeout(timer);}
        }
        throw Error('Base de coordenadas indisponível');
      })().catch(error=>{indexPromise=null;throw error;});
    }
    return indexPromise;
  }
  function coordinate(index,code){
    const a=index?.[icao(code)];
    if(!a||!numeric(a.lat)||!numeric(a.lon))return null;
    const lat=Number(a.lat),lon=Number(a.lon);
    if(lat< -90||lat>90||lon< -180||lon>180)return null;
    return {lat,lon,name:String(a.name||code),country:/^[A-Z]{2}$/.test(String(a.country||''))?a.country:null};
  }
  // Arco geodésico esférico, subdividido na linha internacional de data.
  const rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI;
  function greatCircle(a,b){
    const vec=p=>[Math.cos(rad(p.lat))*Math.cos(rad(p.lon)),Math.cos(rad(p.lat))*Math.sin(rad(p.lon)),Math.sin(rad(p.lat))];
    const v=vec(a),w=vec(b),omega=Math.acos(Math.max(-1,Math.min(1,v.reduce((s,x,i)=>s+x*w[i],0))));
    const steps=Math.max(2,Math.min(72,Math.ceil(deg(omega)/3))),sinOmega=Math.sin(omega);
    const points=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      if(i===0){points.push([a.lat,a.lon]);continue;}
      if(i===steps){points.push([b.lat,b.lon]);continue;}
      if(Math.abs(sinOmega)<1e-7){
        const diff=((b.lon-a.lon+540)%360)-180;
        points.push([a.lat+(b.lat-a.lat)*t,((a.lon+diff*t+540)%360)-180]);continue;
      }
      const f=Math.sin((1-t)*omega)/sinOmega,g=Math.sin(t*omega)/sinOmega;
      const [x,y,z]=v.map((q,j)=>q*f+w[j]*g);
      points.push([deg(Math.atan2(z,Math.hypot(x,y))),deg(Math.atan2(y,x))]);
    }
    const segments=[[points[0]]];
    for(let i=1;i<points.length;i++){
      const [alat,alon]=points[i-1],[blat,blon]=points[i],delta=blon-alon;
      if(Math.abs(delta)>180){
        const border=delta>180?-180:180,unwrapped=blon+(delta>180?-360:360);
        const fraction=(border-alon)/(unwrapped-alon),lat=alat+(blat-alat)*fraction;
        segments.at(-1).push([lat,border]);
        segments.push([[lat,-border],[blat,blon]]);
      }else segments.at(-1).push([blat,blon]);
    }
    return segments;
  }
  const number=v=>Number(v)||0;
  const fmt=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0});
  // Uma ligação física por par de aeroportos, sem perder os sentidos para o filtro.
  const corridorKey=r=>[String(r.origin||''),String(r.destination||'')].sort().join('|');
  const colors={vvx:'#50dce3',vax:'#b18aff',shared:'#4e91ff',unknown:'#9eb0bf'};
  function companyCounts(route,scope){
    const flights=number(route.flights);
    // Em um escopo único, a companhia já é determinada pelo filtro do Worker.
    if(scope==='vvx')return {vvx:flights,vax:0};
    if(scope==='vax')return {vvx:0,vax:flights};
    const vvx=Number(route.vvx_flights),vax=Number(route.vax_flights);
    if(!numeric(route.vvx_flights)||!numeric(route.vax_flights)||!Number.isInteger(vvx)||!Number.isInteger(vax)||vvx<0||vax<0||vvx+vax!==flights)return null;
    return {vvx,vax};
  }
  function describeCounts(counts){
    if(!counts)return 'Companhia não discriminada';
    return [['VVX',counts.vvx],['VAX',counts.vax]].filter(([,n])=>n>0).map(([label,n])=>label+': '+fmt.format(n)).join(' · ');
  }
  const flightLabel=n=>fmt.format(n)+(n===1?' voo':' voos');
  class VolarRouteMap{
    constructor(el,{onSelect=()=>{},onStatus=()=>{}}={}){
      this.el=el;this.onSelect=onSelect;this.onStatus=onStatus;this.revision=0;
      this.map=null;this.layers=new Map();this.routes=new Map();this.selected='';this.bounds=[];
      if(window.L){
        this.map=L.map(el,{preferCanvas:true,worldCopyJump:false,scrollWheelZoom:false,minZoom:1,maxZoom:11,attributionControl:true});
        this.map.attributionControl.setPrefix('<a href="https://leafletjs.com/" target="_blank" rel="noopener">Leaflet</a>');
        this.tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
          maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
        }).addTo(this.map);
        this.lines=L.layerGroup().addTo(this.map);
        this.points=L.layerGroup().addTo(this.map);
        this.endpoints=L.layerGroup().addTo(this.map);
        this.world();
        if(window.ResizeObserver){
          this.resize=new ResizeObserver(()=>{if(this.el.clientWidth&&this.el.clientHeight)this.map.invalidateSize({pan:false});});
          this.resize.observe(el);
        }
      }
    }
    world(){if(this.map){this.map.invalidateSize({pan:false});this.map.setView([15,0],2,{animate:false});}}
    fit(bounds=this.bounds,{selected=false}={}){
      if(!this.map||!bounds?.length)return false;
      this.map.invalidateSize({pan:false});
      const b=L.latLngBounds(bounds);
      if(!b.isValid())return false;
      if(b.getEast()-b.getWest()>300){this.world();return true;}
      // Reserva espaço para as etiquetas nos dois extremos, inclusive em telas estreitas.
      const padding=selected?[Math.min(100,Math.max(36,Math.floor(this.el.clientWidth*.21))),84]:[28,28];
      this.map.fitBounds(b,{padding,maxZoom:8,animate:false});return true;
    }
    clear(){
      this.revision++;this.layers.clear();this.routes.clear();this.bounds=[];this.selected='';
      if(this.map){this.map.closePopup();this.lines.clearLayers();this.points.clearLayers();this.endpoints.clearLayers();}
    }
    async setData(routes=[],airports=[],{scope='all'}={}){
      this.clear();const rev=this.revision;
      if(this.map){this.map.invalidateSize({pan:false});this.world();}
      if(!routes.length&&!airports.length){
        this.onStatus({mappedRoutes:0,missingRoutes:0,mappedFlights:0,countries:0,knownAirports:0,airportCount:0,mapAvailable:!!this.map});return;
      }
      let index;
      try{index=await loadAirports();}
      catch(error){if(rev===this.revision)this.onStatus({error:error.message,mapAvailable:!!this.map,missingRoutes:routes.length,airportCount:airports.length});return;}
      if(rev!==this.revision)return;
      const coords=new Map(), countries=new Set();
      const get=code=>{if(!coords.has(code))coords.set(code,coordinate(index,code));return coords.get(code);};
      let knownAirports=0,countryAirports=0,mappedFlights=0,mappedRoutes=0;
      for(const airport of airports){
        const a=get(airport.icao);if(!a)continue;
        knownAirports++;if(a.country){countries.add(a.country);countryAirports++;}
      }
      const corridors=new Map();
      for(const r of routes){
        this.routes.set(key(r),r);
        const k=corridorKey(r);
        if(!corridors.has(k))corridors.set(k,{directions:[],flights:0,vvx:0,vax:0,complete:true});
        const group=corridors.get(k),counts=companyCounts(r,scope);
        group.directions.push({route:r,counts});group.flights+=number(r.flights);
        if(counts){group.vvx+=counts.vvx;group.vax+=counts.vax;}
        else group.complete=false;
      }
      let max=1;for(const group of corridors.values())max=Math.max(max,group.flights);
      let unknownCorridors=0;
      for(const group of corridors.values()){
        const entries=group.directions,r=entries[0].route;
        const a=get(r.origin),b=get(r.destination);if(!a||!b)continue;
        const segments=greatCircle(a,b),bounds=segments.flat();
        // As métricas continuam por sentido, enquanto o desenho é único.
        mappedRoutes+=entries.length;mappedFlights+=group.flights;this.bounds.push(...bounds);
        if(!this.map)continue;
        const kind=!group.complete?'unknown':group.vvx>0&&group.vax>0?'shared':group.vax>0?'vax':group.vvx>0?'vvx':'unknown';
        if(kind==='unknown')unknownCorridors++;
        const style={color:colors[kind],weight:1.8+4.4*Math.sqrt(group.flights/max),opacity:.8};
        const isLoop=Math.abs(a.lat-b.lat)<1e-6&&Math.abs(a.lon-b.lon)<1e-6;
        const layer=isLoop?L.circleMarker([a.lat,a.lon],{...style,radius:12,fill:false,bubblingMouseEvents:false}):
          L.polyline(segments,{...style,smoothFactor:.75,bubblingMouseEvents:false});
        layer.addTo(this.lines);
        const tooltip=document.createElement('span');
        tooltip.textContent=r.origin+' → '+r.destination+' · '+flightLabel(number(r.flights))+
          (entries.length>1?' / '+flightLabel(group.flights-number(r.flights))+' no sentido inverso':'')+
          ' · '+describeCounts(group.complete?group:null);
        layer.bindTooltip(tooltip,{sticky:true,direction:'top'});
        layer.on('click',event=>{
          if(entries.length>1){
            const box=document.createElement('div'),label=document.createElement('strong');
            label.textContent='Escolha o sentido da rota';box.append(label);
            for(const {route,counts} of entries){
              const button=document.createElement('button');button.type='button';button.className='vpai-button';
              button.textContent=route.origin+' → '+route.destination+' · '+flightLabel(number(route.flights))+' · '+describeCounts(counts);
              button.addEventListener('click',()=>{this.map.closePopup();this.onSelect(key(route));});
              box.append(button);
            }
            L.popup({autoPan:false}).setLatLng(event.latlng).setContent(box).openOn(this.map);
          }else this.onSelect(key(r));
        });
        // Cada sentido referencia o mesmo layer, mas tem origem/destino próprios.
        for(const {route} of entries){
          const origin=get(route.origin),destination=get(route.destination);
          this.layers.set(key(route),{layer,style,bounds,origin:{code:route.origin,...origin},destination:{code:route.destination,...destination},isLoop});
        }
      }
      if(this.map){
        // Inclui aeroportos de rotas incompletas, sem inventar ligações.
        const airportRows=new Map(airports.map(x=>[x.icao,x]));
        for(const [code,a] of coords){
          if(!a)continue;
          const row=airportRows.get(code);
          const marker=L.circleMarker([a.lat,a.lon],{radius:4.5,color:'#071a2c',weight:1.5,fillColor:'#8ef3f3',fillOpacity:1,interactive:true,bubblingMouseEvents:false});
          const label=document.createElement('span');label.textContent=code+' · '+(row?.name||a.name);
          marker.bindTooltip(label,{direction:'top',offset:[0,-4]});
          // Airport dot may overlap a circular local route; route selector remains accessible.
          marker.addTo(this.points);
          this.bounds.push([a.lat,a.lon]);
        }
        if(this.bounds.length)this.fit();
      }
      this.onStatus({mappedRoutes,missingRoutes:routes.length-mappedRoutes,mappedFlights,countries:countries.size,knownAirports,countryAirports,airportCount:airports.length,unknownCorridors,mapAvailable:!!this.map});
    }
    has(routeKey){return this.layers.has(routeKey);}
    endpointMarker(point,role,label,code=point.code){
      const holder=document.createElement('div');
      holder.className='vpai-endpoint-content';
      const dot=document.createElement('span');dot.className='vpai-endpoint-dot';
      const tag=document.createElement('span');tag.className='vpai-endpoint-tag';
      const title=document.createElement('span');title.className='vpai-endpoint-role';title.textContent=label;
      const icaoLabel=document.createElement('strong');icaoLabel.className='vpai-endpoint-icao';icaoLabel.textContent=code;
      tag.append(title,icaoLabel);holder.append(dot,tag);
      const icon=L.divIcon({className:'vpai-endpoint vpai-endpoint-'+role,html:holder,iconSize:[20,20],iconAnchor:[10,10]});
      L.marker([point.lat,point.lon],{icon,interactive:false,keyboard:false,zIndexOffset:1200,alt:label+' '+code}).addTo(this.endpoints);
    }
    showEndpoints(chosen){
      this.endpoints.clearLayers();
      if(!chosen)return;
      const a=chosen.origin,b=chosen.destination;
      if(chosen.isLoop){
        this.endpointMarker(a,'loop','ORIGEM / DESTINO',a.code===b.code?a.code:a.code+' / '+b.code);
      }else{
        this.endpointMarker(a,'origin','ORIGEM');
        this.endpointMarker(b,'destination','DESTINO');
      }
    }
    highlight(routeKey,{fit=false}={}){
      if(!this.map)return false;
      const chosen=this.layers.get(routeKey);
      if(this.selected===routeKey&&!fit)return !!chosen;
      this.selected=chosen?routeKey:'';
      const updated=new Set();
      for(const x of this.layers.values()){
        if(updated.has(x.layer))continue;
        updated.add(x.layer);
        const active=chosen?.layer===x.layer;
        x.layer.setStyle(active?{...x.style,color:'#efbd6c',weight:x.style.weight+2,opacity:1}:{...x.style,opacity:chosen?0.24:x.style.opacity});
      }
      if(chosen){chosen.layer.bringToFront();if(fit)this.fit(chosen.bounds,{selected:true});}
      this.showEndpoints(chosen);
      return !!chosen;
    }
    destroy(){this.clear();this.resize?.disconnect();this.map?.remove();}
  }
  window.VolarRouteMap=VolarRouteMap;
})();
