/* VOLAR Performance Center V2.0 — Preview 1.
   Estrutura isolada; não altera V1.2.13, Worker, D1 ou menu.
   DADOS: agregados reais fornecidos no inventário de 17/12/2026;
   séries diárias dos gráficos ilustrativas até existir API D1 de leitura.
*/
(() => {
  'use strict';
  const root = document.getElementById('vpf2');
  if (!root) return;
  const $ = id => document.getElementById(id);
  const fmt = new Intl.NumberFormat('pt-BR', {maximumFractionDigits:1});
  const fmtInt = new Intl.NumberFormat('pt-BR', {maximumFractionDigits:0});
  const fixed = (v, d=2) => Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
  const esc = v => String(v ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ico = c => `<i class="fa-solid fa-${c}" aria-hidden="true"></i>`;
  const pretty = v => v == null ? '—' : fmt.format(v);
  const months = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const monthLabel = m => { if (!/^\d{4}-\d{2}$/.test(m)) return m; return `${months[Number(m.slice(5))-1]} de ${m.slice(0,4)}`; };
  const shortMonth = m => `${months[Number(m.slice(5))-1].slice(0,3).toUpperCase()}/${m.slice(0,4)}`;
  const previousMonth = m => { const [y,mm] = m.split('-').map(Number); return mm===1?`${y-1}-12`:`${y}-${String(mm-1).padStart(2,'0')}`; };
  const monthDays = m => new Date(Number(m.slice(0,4)),Number(m.slice(5)),0).getDate();
  const state = {scope:'all',period:'month',month:'2026-12',day:'2026-12-17',year:'2026',topic:null,rankingMetric:'flights'};
  // Resultados do inventário real, agregados por mês, no horário de Brasília.
  const monthly = {
    '2026-10': {vvx:{flights:23,hours:31.8},vax:{flights:18,hours:29.0}},
    '2026-11': {vvx:{flights:126,hours:199.1},vax:{flights:175,hours:208.9}},
    '2026-12': {vvx:{flights:121,hours:108.9},vax:{flights:43,hours:68.2}}
  };
  const historic = {
    all: {flights:506,pilots:19,hours:646.0,pax:83405,cargo:16712,landings:501,fpm:497,network:290,simulator:501,delays:176,revenue:15253871,expenses:7419562,penalties:2927755,balance:4906554,fuel:2545595},
    vvx: {flights:270,pilots:13,hours:339.8,pax:40548,cargo:10865,landings:267,fpm:265,network:184,simulator:267,delays:85,revenue:8492548,expenses:3694074,penalties:1628490,balance:3169984,fuel:1314520},
    vax: {flights:236,pilots:15,hours:306.2,pax:42857,cargo:5847,landings:234,fpm:232,network:106,simulator:234,delays:91,revenue:6761323,expenses:3725488,penalties:1299265,balance:1736570,fuel:1231075}
  };
  const pilots = [
    ['683cf4ccdac6dc5765f13af5','Big Jamanta',98,32,66,119.8,42801,7.73],
    ['6ae50b5af7e01a708906782d','Marcos Neves',84,44,40,126.7,52185,8.84],
    ['69e51bfda5e61d69a7c902ae','Victor Lodder',72,16,56,54.5,19433,9.69],
    ['68dc6b913f0641c7f68ff7ec','Marcos Bastos',67,50,17,65.2,24417,9.54],
    ['695cf9993dc76275ba11b822','Wilson Rocha',37,35,2,36.9,14562,9.89],
    ['6af5f1a5d962ff40f16482f7','Anderson Venom',29,11,18,49.1,19837,8.50],
    ['6a42746a5760ec7cdb66d57f','Dalyson Silva',27,19,8,36.4,12338,9.14],
    ['6a35533ea5e61d69a7811bb8','Paulo Monteiro',19,16,3,76.1,35237,9.75],
    ['699dfcab9da57b990a16c549','Alessandro Jose',18,18,0,18.4,6994,9.20],
    ['6a6f26d5ef75cc3330146e45','Guilherme Santiago',17,17,0,17.5,6763,8.29],
    ['6a0669d7a5e61d69a7c15cfa','Oliveira Igor',16,0,16,22.2,9106,7.56],
    ['688956a97b42cc3804afe46f','Alexandre Silva',7,7,0,6.4,2379,7.09],
    ['6af7857ad962ff40f183bfa0','Sofa Cockpit Crew',5,2,3,5.6,2056,9.75],
    ['65e125738c7b620ac2d7a773','Igor Rodrigues',3,3,0,4.2,1597,9.12],
    ['6afb1aa8d962ff40f1cf1abf','Geraldo Gonçalves',2,0,2,1.3,454,9.59],
    ['6b1c3fbbd962ff40f1eff868','Douglas Henrique Alecrim',2,0,2,1.8,707,9.43],
    ['6994ae3c9da57b990a1f93ce','Marcos Vaz',1,0,1,1.3,483,9.34],
    ['6adcf800f7e01a708955362f','Thomson Saddick',1,0,1,0.9,270,8.47],
    ['6b17a377d962ff40f1a6d0fb','Uilian Ferreira',1,0,1,1.4,441,6.16]
  ].map(([id,name,flights,vvx,vax,hours,distance,rating])=>({id,name,flights,vvx,vax,hours,distance,rating}));
  const fleet = [
    {name:'A20N',vvx:67,vax:64},{name:'B738',vvx:96,vax:34},{name:'A320',vvx:11,vax:31},
    {name:'A21N',vvx:19,vax:10},{name:'C750',vvx:18,vax:1},{name:'BCS3',vvx:1,vax:18},
    {name:'B739',vvx:7,vax:7},{name:'E195',vvx:4,vax:7},{name:'B77L',vvx:8,vax:5},{name:'E55P',vvx:12,vax:6}
  ];
  const routes = [
    ['VVX','SBFL','SBNF',12,6,8.37],['VAX','SBGR','SBCT',11,5,7.75],
    ['VAX','SBBR','SBGR',10,4,8.98],['VAX','SBGR','SBBR',9,5,8.56],
    ['VAX','SBFZ','SBSG',8,1,9.56],['VAX','SBSG','SBFZ',8,2,9.89],
    ['VAX','SBCT','SBBR',7,4,8.61],['VAX','SBCT','SBGR',7,4,7.64],
    ['VVX','SBPA','SBFL',7,6,9.47],['VAX','SBFZ','SBJU',6,1,9.53],
    ['VVX','SBCT','SBSJ',6,5,8.11],['VVX','SBGL','SBCB',6,5,9.63]
  ];
  const topics = [
    {id:'pilots',title:'Pilotos & Rankings',description:'Quem mais voou, evoluiu e se destacou na Volar.',icon:'trophy',accent:'#e4bf76',tag:'CLASSIFICAÇÕES & PRÊMIOS'},
    {id:'landings',title:'Qualidade dos Pousos',description:'FPM, força G, qualidade do toque e penalidades.',icon:'plane-arrival',accent:'#a996f0',tag:'LANDING INTELLIGENCE'},
    {id:'operations',title:'Operações de Voo',description:'Atividade, atrasos, combustível e eficiência.',icon:'gauge-high',accent:'#5bdad6',tag:'FLIGHT OPERATIONS'},
    {id:'fleet',title:'Frota & Aeronaves',description:'Quais modelos voamos e como eles performam.',icon:'plane',accent:'#89bfff',tag:'FLEET INTELLIGENCE'},
    {id:'routes',title:'Rotas & Aeroportos',description:'Rotas populares, origens, destinos e hubs.',icon:'route',accent:'#71dcb1',tag:'ROUTE INTELLIGENCE'},
    {id:'transport',title:'Passageiros & Carga',description:'Pessoas, carga transportada e tipos de operação.',icon:'people-group',accent:'#efbe88',tag:'TRANSPORT INTELLIGENCE'},
    {id:'finance',title:'Resultados Financeiros',description:'Receitas, despesas e saldo da economia virtual.',icon:'coins',accent:'#e3c97d',tag:'VIRTUAL ECONOMY'},
    {id:'networks',title:'Simuladores & Redes',description:'Conectividade, simuladores e participação online.',icon:'tower-broadcast',accent:'#a5c5ea',tag:'NETWORK INTELLIGENCE'},
    {id:'data',title:'Dados & Atualizações',description:'Cobertura, atualização e integridade do histórico.',icon:'database',accent:'#97c1ce',tag:'DATA HEALTH'}
  ];
  const avatarIds = new Map();
  const getScopeCount = (p,scope) => scope==='vvx'?p.vvx:scope==='vax'?p.vax:p.flights;
  const companyLabel = () => state.scope==='all'?'Volar consolidada':state.scope.toUpperCase();
  const monthlyValue = (month,scope) => {
    const r=monthly[month]; if(!r)return null;
    return scope==='all'?{flights:r.vvx.flights+r.vax.flights,hours:Math.round((r.vvx.hours+r.vax.hours)*10)/10}:r[scope];
  };
  const periodValue = () => {
    if(state.period==='month')return monthlyValue(state.month,state.scope);
    if(state.period==='year' && state.year==='2026')return {flights:historic[state.scope].flights,hours:historic[state.scope].hours};
    return null;
  };
  const periodCaption = () => state.period==='day'?`Dia ${state.day.split('-').reverse().join('/')}`:state.period==='year'?`Ano ${state.year}`:monthLabel(state.month);
  const maxDemoMonth = m => m==='2026-12'?17:m==='2026-10'?6:monthDays(m);
  // Distribuições determinísticas criadas exclusivamente para demonstração visual.
  // Nunca tratá-las como registros reais. Quando houver API, substituir por buckets D1.
  function illustrative(total,days,salt,integer){
    if(total==null)return [];
    const units=Math.round(total*(integer?1:10));
    const weights=Array.from({length:days},(_,i)=>Math.max(.16,1+.37*Math.sin((i+salt)*1.71)+.22*Math.cos((i+salt)*.78)));
    const wsum=weights.reduce((a,b)=>a+b,0);
    const quotas=weights.map(w=>units*w/wsum), result=quotas.map(Math.floor);
    let remain=units-result.reduce((a,b)=>a+b,0);
    const order=quotas.map((v,i)=>({i,delta:v-Math.floor(v)})).sort((a,b)=>b.delta-a.delta);
    for(let k=0;k<remain;k++)result[order[k].i]++;
    return result.map(v=>v/(integer?1:10));
  }
  const trend = vals => {
    const n=vals.length;if(n<2)return vals.map(()=>vals[0]||0);
    const sumX=n*(n-1)/2, sumXX=n*(n-1)*(2*n-1)/6, sy=vals.reduce((a,b)=>a+b,0);
    const sxy=vals.reduce((a,y,i)=>a+i*y,0), b=(n*sxy-sumX*sy)/(n*sumXX-sumX*sumX),a=(sy-b*sumX)/n;
    return vals.map((_,i)=>a+b*i);
  };
  function drawChart(id,active,previous,unit,currentLabel,prevLabel){
    const box=$(id), width=800,height=270,left=45,right=777,top=23,bottom=222;
    if(!active.length&&!previous.length){box.innerHTML='<div class="vpf2-tiny" style="padding:70px 14px;text-align:center">Dados diários indisponíveis para este período.</div>';return;}
    const n=Math.max(active.length,previous.length), peaks=[...active,...previous,...trend(active),...trend(previous)];
    const topValue=Math.max(unit==='flights'?3:2,...peaks.filter(Number.isFinite))*1.13;
    const x=i=>left+(n<=1?0:(right-left)*i/(n-1)),y=v=>bottom-(Math.max(0,v)/topValue)*(bottom-top);
    const path=(arr)=>arr.length?arr.map((v,i)=>`${i?'L':'M'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join(' '):'';
    let svg=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Prévia ilustrativa de ${unit==='flights'?'voos':'horas'} diárias de ${esc(currentLabel)} e ${esc(prevLabel)} com tendências calculadas">`;
    for(let i=0;i<=4;i++){
      const value=topValue*i/4, yy=y(value);svg+=`<line x1="${left}" x2="${right}" y1="${yy}" y2="${yy}" class="vpf2-line-grid"/><text x="${left-10}" y="${yy+4}" text-anchor="end" class="vpf2-axis-label">${unit==='flights'?Math.round(value):fmt.format(value)}</text>`;
    }
    for(let i=0;i<n;i+=Math.max(1,Math.round(n/7)))svg+=`<text x="${x(i)}" y="${bottom+22}" text-anchor="middle" class="vpf2-axis-label">${i+1}</text>`;
    svg+=`<path class="vpf2-line-trend" stroke="#40c5cb" d="${path(trend(active))}"/>`;
    if(previous.length)svg+=`<path class="vpf2-line-trend" stroke="#b398ee" d="${path(trend(previous))}"/>`;
    if(previous.length)svg+=`<path class="vpf2-line-previous" d="${path(previous)}"/>`;
    svg+=`<path class="vpf2-line-current" d="${path(active)}"/>`;
    for(const [values,color,label] of [[previous,'#b398ee',prevLabel],[active,'#50e1e5',currentLabel]]){
      for(let i=0;i<values.length;i++){
        svg+=`<circle class="vpf2-point" cx="${x(i)}" cy="${y(values[i])}" r="3.3" fill="${color}"><title>Prévia ilustrativa · ${esc(label)} · dia ${i+1}: ${fmt.format(values[i])} ${unit==='flights'?'voos':'horas'}</title></circle>`;
      }
    }
    svg+='</svg>';box.innerHTML=svg;
  }
  function legend(id,now,prev){$(id).innerHTML=`<span class="vpf2-legend-item"><i class="vpf2-legend-dot" style="background:#50e1e5"></i>${esc(now)}</span><span class="vpf2-legend-item"><i class="vpf2-legend-dot" style="background:#b398ee"></i>${esc(prev)}</span><span class="vpf2-legend-item">┄ Tendência calculada</span>`;}
  function renderKPIs(){
    const monthlyStats=periodValue(), exactYear=state.period==='year'&&state.year==='2026';
    const snapshot=historic[state.scope];
    const list=[
      ['Voos realizados',monthlyStats?.flights,'plane-departure','No período selecionado'],
      ['Horas voadas',monthlyStats?.hours!=null?`${fixed(monthlyStats.hours,1)} h`:null,'clock','No período selecionado'],
      ['Pilotos participantes',exactYear?snapshot.pilots:null,'users','Pilotos únicos no histórico'],
      ['Passageiros',exactYear?snapshot.pax:null,'people-group','Transportados no período'],
      ['Carga transportada',exactYear?snapshot.cargo:null,'boxes-stacked','Unidade a confirmar'],
      ['Pousos analisados',exactYear?snapshot.landings:null,'plane-arrival','Com registro de pouso']
    ];
    $('vpf2-kpis').innerHTML=list.map(([label,value,icon,note])=>`<article class="vpf2-kpi"><div class="vpf2-kpi-label"><span class="vpf2-kpi-icon">${ico(icon)}</span>${esc(label)}</div><strong class="vpf2-kpi-value">${value==null?'—':typeof value==='number'?fmtInt.format(value):esc(value)}</strong><div class="vpf2-kpi-note">${value==null?'Aguardando dados detalhados do D1':esc(note)}</div></article>`).join('');
    $('vpf2-kpi-coverage').textContent=periodCaption();
  }
  function renderComparison(){
    const current=state.period==='month'?state.month:'2026-12',prev=previousMonth(current);
    const a=monthlyValue(current,state.scope), b=monthlyValue(prev,state.scope);
    $('vpf2-compare-period').textContent=`${shortMonth(current)} × ${shortMonth(prev)}`;
    const cards=[
      [`Voos · ${shortMonth(current)}`,a?.flights], [`Voos · ${shortMonth(prev)}`,b?.flights],
      [`Horas · ${shortMonth(current)}`,a?.hours], [`Horas · ${shortMonth(prev)}`,b?.hours]
    ];
    $('vpf2-month-summary').innerHTML=cards.map(([label,v])=>`<div class="vpf2-month-stat"><small>${esc(label)}</small><strong>${v==null?'—':fmt.format(v)+(label.startsWith('Horas')?' h':'')}</strong></div>`).join('');
    const activeDays=maxDemoMonth(current),previousDays=maxDemoMonth(prev);
    const f1=a?illustrative(a.flights,activeDays,2,true):[], f0=b?illustrative(b.flights,previousDays,8,true):[];
    const h1=a?illustrative(a.hours,activeDays,4,false):[], h0=b?illustrative(b.hours,previousDays,9,false):[];
    const currentLabel=shortMonth(current),prevLabel=shortMonth(prev);
    drawChart('vpf2-flights-chart',f1,f0,'flights',currentLabel,prevLabel);
    drawChart('vpf2-hours-chart',h1,h0,'hours',currentLabel,prevLabel);
    legend('vpf2-flights-legend',currentLabel,prevLabel);legend('vpf2-hours-legend',currentLabel,prevLabel);
    $('vpf2-compare-note').innerHTML=`${ico('circle-info')} <span><b>Prévia dos gráficos:</b> totais mensais do levantamento real; distribuição dos dias e tendências são ilustrativas. ${current==='2026-12'?'Dezembro contém apenas voos até 17/12 e novembro é completo. ':''}A comparação justa entre dias equivalentes será calculada com os registros diários do D1.</span>`;
  }
  function renderTopics(){
    $('vpf2-topic-grid').innerHTML=topics.map(t=>`<button type="button" class="vpf2-topic" data-topic="${t.id}" style="--accent:${t.accent}" aria-label="Abrir ${esc(t.title)}"><div class="vpf2-topic-top"><span class="vpf2-topic-icon">${ico(t.icon)}</span><span class="vpf2-topic-arrow">${ico('arrow-up-right-from-square')}</span></div><h3>${esc(t.title)}</h3><p>${esc(t.description)}</p><span class="vpf2-topic-footer">${esc(t.tag)} ${ico('arrow-right')}</span></button>`).join('');
  }
  function metricCard(label,value,detail='Histórico disponível'){
    return `<div class="vpf2-detail-card"><small>${esc(label)}</small><strong>${esc(value)}</strong><p>${esc(detail)}</p></div>`;
  }
  const detailGrid = a => `<div class="vpf2-detail-grid">${a.join('')}</div>`;
  const note = s => `<div class="vpf2-detail-note">${ico('circle-info')} ${esc(s)}</div>`;
  const panel=(heading,inside,desc='')=>`<section class="vpf2-detail-panel"><h3>${esc(heading)}</h3>${desc?`<p>${esc(desc)}</p>`:''}${inside}</section>`;
  const table=(headers,rows)=>`<div class="vpf2-table-wrap"><table><thead><tr>${headers.map(v=>`<th>${esc(v)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function bars(list,color='#50e1e5'){
    const max=Math.max(1,...list.map(x=>x[1]));
    return `<div class="vpf2-rail">${list.map(([label,value])=>`<div class="vpf2-rail-row"><span>${esc(label)}</span><div class="vpf2-rail-track"><span style="width:${(value/max*100).toFixed(1)}%;background:linear-gradient(90deg,${color},#6ce1e1)"></span></div><b>${fmt.format(value)}</b></div>`).join('')}</div>`;
  }
  const avatar = p => `<span class="vpf2-avatar" data-pilot-id="${esc(p.id)}">${esc(p.name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())}</span>`;
  function pilotModule(){
    const scope=state.scope;
    const isAll=scope==='all';
    const metric=isAll?state.rankingMetric:'flights';
    const key=metric==='flights'?'flights':metric==='rating'?'rating':metric==='hours'?'hours':'distance';
    const candidates=pilots.filter(p=>getScopeCount(p,scope)>0 && (metric!=='rating'||getScopeCount(p,scope)>=10));
    const ranked=candidates.sort((a,b)=>(key==='flights'?getScopeCount(b,scope)-getScopeCount(a,scope):b[key]-a[key])||a.name.localeCompare(b.name,'pt-BR'));
    const selector=`<label class="vpf2-tiny" for="vpf2-rank-metric" style="display:inline-flex;align-items:center;gap:12px;margin-bottom:15px">Classificar por <select id="vpf2-rank-metric" style="background:#102b43;border:1px solid #345369;color:#f3f9ff;border-radius:7px;padding:8px" ${isAll?'':'disabled'}><option value="flights" ${metric==='flights'?'selected':''}>Mais voos</option><option value="hours" ${metric==='hours'?'selected':''}>Horas voadas</option><option value="distance" ${metric==='distance'?'selected':''}>Distância</option><option value="rating" ${metric==='rating'?'selected':''}>Rating médio (mín. 10 voos)</option></select></label>`;
    const rendered=ranked.slice(0,12);
    const formatMetric=p=>metric==='hours'?`${fixed(p.hours,1)} h`:metric==='distance'?`${fmtInt.format(p.distance)} NM`:metric==='rating'?fixed(p.rating):fmtInt.format(getScopeCount(p,scope));
    const rows=rendered.map((p,i)=>[`${i+1}º`,`<span class="vpf2-pilot-name">${avatar(p)} ${esc(p.name)}</span>`,fmtInt.format(getScopeCount(p,scope)),isAll?`${fixed(p.hours,1)} h`:'—',isAll?fixed(p.rating):'—',formatMetric(p)]);
    return note(`Prévia histórica de pilotos: o filtro de companhia altera os voos. As horas, distância e ratings por companhia e por período serão apurados pela API D1. ${!isAll?'Por isso, a classificação desta prévia está limitada ao número de voos.':'A classificação por rating exige no mínimo 10 voos.'}`)+detailGrid([
      metricCard('Pilotos únicos',fmtInt.format(historic.all.pilots),'Somados VVX e VAX, sem duplicação'),
      metricCard('Maior número de voos','98 voos','Big Jamanta — consolidado'),
      metricCard('Mais horas de voo','126,7 h','Marcos Neves — consolidado')
    ])+panel('Ranking de pilotos — referência histórica',selector+table(['Pos.','Piloto','Voos','Horas*','Rating*','Critério'],rows),'Classificação diária, mensal e anual será habilitada quando a API histórica estiver conectada. *Disponíveis somente no consolidado nesta prévia.');
  }
  function landingsModule(){
    const s=historic[state.scope],scope=state.scope==='all'?'':' · '+state.scope.toUpperCase();
    const examples=[['VVX1674','187 FPM','1,20 G','Ótimo toque'],['VVX8159','399 FPM','1,51 G','Toque médio · penalizado'],['VAX1986','560 FPM','1,78 G','Toque desconfortável · penalizado']];
    return note('Exemplos de voos recentes obtidos nas validações do D1. A classificação complementar pelo G-Force será aplicada apenas quando a avaliação original não for reconhecida.')+detailGrid([
      metricCard('Pousos registrados',fmtInt.format(s.landings),`Histórico${scope}`),
      metricCard('Pousos com FPM',fmtInt.format(s.fpm),'Métrica disponível'),
      metricCard('Cobertura',`${fixed(s.landings/s.flights*100,1)}%`,'Voos com pouso registrado')
    ])+panel('Pousos de referência',table(['Voo','Velocidade no toque','Força G','Avaliação'],examples.map(x=>x.map(esc))),'O ranking definitivo por piloto permitirá ordenar por FPM, G-Force e penalidades, com critérios de desempate definidos.');
  }
  function operationsModule(){
    const s=historic[state.scope];
    const paxFlights=state.scope==='vax'?236:state.scope==='vvx'?259:495;
    const cargoFlights=state.scope==='vax'?0:state.scope==='vvx'?11:11;
    return detailGrid([metricCard('Voos de passageiros',fmtInt.format(paxFlights),'Operação PAX'),metricCard('Voos cargueiros',fmtInt.format(cargoFlights),'Operação Cargo'),metricCard('Voos com atraso',fmtInt.format(s.delays),'Atraso de partida > 0')])+
      panel('Perfil da operação',bars([['Passageiros',paxFlights],['Cargueiros',cargoFlights],['Com atraso',s.delays]],'#56d6d6'),'Os dados de duração, combustível e pontualidade serão comparados por dia, mês, ano, piloto e aeronave após a conexão D1.');
  }
  function fleetModule(){
    const rows=fleet.map(x=>[x.name,state.scope==='vvx'?x.vvx:state.scope==='vax'?x.vax:x.vvx+x.vax]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
    return note('A listagem apresenta os principais modelos identificados nas consultas do inventário, não o inventário completo da frota.')+
      detailGrid([metricCard('Modelo mais utilizado',rows[0]?.[0]||'—',`${fmtInt.format(rows[0]?.[1]||0)} voos`),metricCard('A20N',fmtInt.format(state.scope==='vvx'?67:state.scope==='vax'?64:131),'Voos registrados'),metricCard('B738',fmtInt.format(state.scope==='vvx'?96:state.scope==='vax'?34:130),'Voos registrados')])+
      panel('Modelos com mais voos',bars(rows.slice(0,10)), 'Histórico de voos por código ICAO de aeronave. O detalhamento por matrícula ficará disponível com a API D1.');
  }
  function routesModule(){
    const list=routes.filter(x=>state.scope==='all'||x[0].toLowerCase()===state.scope);
    return note('Amostra das rotas mais utilizadas, extraída do inventário inicial. Os rankings completos serão consultados diretamente no D1.')+
      detailGrid([metricCard('Rota mais voada',`${list[0]?.[1]||'—'} → ${list[0]?.[2]||'—'}`,`${list[0]?.[3]||0} voos na amostra`),metricCard('Hubs principais','SBGR · SBBR','Também SBKP e SBEG'),metricCard('Visões disponíveis','Ida / Volta','Separadas ou agrupadas')])+
      panel('Rotas em destaque',table(['Companhia','Rota','Voos','Pilotos','Rating médio'],list.slice(0,12).map(x=>[esc(x[0]),esc(`${x[1]} → ${x[2]}`),fmt.format(x[3]),fmt.format(x[4]),fixed(x[5])])));
  }
  function transportModule(){
    const s=historic[state.scope], cargoPax=state.scope==='all'?11626:state.scope==='vax'?5847:5779,cargoOnly=state.scope==='vax'?0:5086;
    return detailGrid([metricCard('Passageiros transportados',fmtInt.format(s.pax),'Histórico da companhia'),metricCard('Carga total',fmtInt.format(s.cargo),'Unidade a confirmar'),metricCard('Em voos cargueiros',fmtInt.format(cargoOnly),'Carga em operações Cargo')])+
      panel('Distribuição de carga',bars([['Carga em voos PAX',cargoPax],['Carga em voos Cargo',cargoOnly]],'#e0b68a'),'Voos de passageiros podem transportar carga. Não confundir toda carga transportada com voos cargueiros.');
  }
  function financeModule(){
    const s=historic[state.scope];
    const margin=s.revenue?s.balance/s.revenue*100:0;
    return detailGrid([metricCard('Receita virtual',fmtInt.format(s.revenue),'Moeda virtual NewSky'),metricCard('Despesas virtuais',fmtInt.format(s.expenses),'Histórico consolidado'),metricCard('Saldo virtual',fmtInt.format(s.balance),`Margem virtual: ${fixed(margin,1)}%`)])+
      panel('Movimentação financeira',bars([['Receita',s.revenue],['Despesas',s.expenses],['Penalidades',s.penalties],['Saldo',s.balance]],'#e2c27c'),'Os valores representam a economia virtual NewSky, e não receitas ou despesas financeiras reais da Volar.');
  }
  function networksModule(){
    const s=historic[state.scope];
    return detailGrid([metricCard('Voos no histórico',fmtInt.format(s.flights),'Total consultado'),metricCard('Com rede identificada',fmtInt.format(s.network),`${fixed(s.network/s.flights*100,1)}% do histórico`),metricCard('Com simulador',fmtInt.format(s.simulator),`${fixed(s.simulator/s.flights*100,1)}% do histórico`)])+
      panel('Cobertura de identificação',bars([['Rede informada',s.network],['Simulador informado',s.simulator],['Total de voos',s.flights]],'#89bfff'),'A contagem de campos preenchidos não equivale à distribuição de voos entre IVAO, VATSIM e NewSky.');
  }
  function dataModule(){
    const s=historic[state.scope];
    return detailGrid([metricCard('Voos históricos',fmtInt.format(s.flights),'Base a partir de outubro/2026'),metricCard('Pousos registrados',fmtInt.format(s.landings),'Com dados no banco D1'),metricCard('Campos inventariados','100','Em 5 tabelas')])+
      panel('Cobertura dos dados',bars([['Com pouso',s.landings],['Com FPM',s.fpm],['Com simulador',s.simulator],['Com rede',s.network]],'#77cbb9'),'Tabelas: flight_history, flight_landing_metrics, flight_landing_retry_state, flight_sync_runs e flight_sync_state.')+
      note('A sincronização automática do histórico é executada no Worker existente. Esta página de prévia não acessa diretamente o D1 e não altera a automação.');
  }
  const contents={pilots:pilotModule,landings:landingsModule,operations:operationsModule,fleet:fleetModule,routes:routesModule,transport:transportModule,finance:financeModule,networks:networksModule,data:dataModule};
  function renderDetail(){
    if(!state.topic)return;
    const selected=topics.find(t=>t.id===state.topic);if(!selected)return;
    $('vpf2-detail-icon').innerHTML=ico(selected.icon);
    $('vpf2-detail-title').textContent=selected.title;
    $('vpf2-detail-subtitle').textContent=selected.description;
    $('vpf2-detail-range').textContent=`BASE HISTÓRICA · ${companyLabel().toUpperCase()}`;
    $('vpf2-detail-content').innerHTML=contents[state.topic]();
    $('vpf2-detail').hidden=false;
    enrichAvatars();
  }
  function openTopic(id){
    if(!contents[id])return;
    state.topic=id;$('vpf2-overview').hidden=true;renderDetail();
    $('vpf2-detail').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
  }
  function closeTopic(){
    state.topic=null;$('vpf2-detail').hidden=true;$('vpf2-overview').hidden=false;
    $('vpf2-overview').scrollIntoView({behavior:'smooth',block:'start'});
  }
  function renderFilters(){
    document.querySelectorAll('#vpf2-scopes button').forEach(x=>{let active=x.dataset.scope===state.scope;x.classList.toggle('is-active',active);x.setAttribute('aria-pressed',active);});
    document.querySelectorAll('#vpf2-periods button').forEach(x=>{let active=x.dataset.period===state.period;x.classList.toggle('is-active',active);x.setAttribute('aria-pressed',active);});
    $('vpf2-month').hidden=state.period!=='month';$('vpf2-day').hidden=state.period!=='day';$('vpf2-year').hidden=state.period!=='year';
    $('vpf2-range-label').textContent=`${companyLabel()} · ${periodCaption()}`;
  }
  function refreshAll(){renderFilters();renderKPIs();renderComparison();if(state.topic)renderDetail();}
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button||!root.contains(button))return;
    if(button.dataset.scope){state.scope=button.dataset.scope;state.rankingMetric='flights';refreshAll();return;}
    if(button.dataset.period){state.period=button.dataset.period;refreshAll();return;}
    if(button.dataset.topic){openTopic(button.dataset.topic);return;}
    if(button.id==='vpf2-back'){closeTopic();return;}
  });
  root.addEventListener('change',event=>{
    if(event.target.id==='vpf2-month'){state.month=event.target.value||'2026-12';refreshAll();}
    if(event.target.id==='vpf2-day'){state.day=event.target.value||'2026-12-17';refreshAll();}
    if(event.target.id==='vpf2-year'){state.year=event.target.value||'2026';refreshAll();}
    if(event.target.id==='vpf2-rank-metric'){state.rankingMetric=event.target.value;renderDetail();}
  });
  async function loadAvatars(){
    // Mesmo mecanismo da V1.2.13; não exige login para a prévia.
    const urls=['/dados_pilotos','/dados_cadetes'];
    const responses=await Promise.allSettled(urls.map(url=>fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12000)}).then(r=>r.ok?r.json():null)));
    for(const r of responses){if(r.status!=='fulfilled'||!Array.isArray(r.value?.dados))continue;
      for(const pilot of r.value.dados){
        if(!pilot||!pilot._id||typeof pilot.avatar!=='string'||!pilot.avatar||pilot.avatar==='default')continue;
        avatarIds.set(String(pilot._id),pilot.avatar);
      }
    }
    enrichAvatars();
  }
  function enrichAvatars(){
    root.querySelectorAll('.vpf2-avatar[data-pilot-id]').forEach(el=>{
      if(el.querySelector('img'))return;
      const av=avatarIds.get(el.dataset.pilotId);if(!av)return;
      const img=document.createElement('img');img.alt='';img.loading='lazy';img.src='https://newsky.app/api/pilot/avatar/'+encodeURIComponent(av);img.onerror=()=>img.remove();el.appendChild(img);
    });
  }
  renderTopics();refreshAll();loadAvatars().catch(()=>{});
})();
