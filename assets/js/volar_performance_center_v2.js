/* VOLAR Performance Center V2.0 — D1 LIVE / Fase de integracao
   Preserva o layout de cards e 9 centros de inteligencia da V2.0 Preview 1.
   Dados: GET /performance-v2 no Worker; nenhuma estatistica e simulada.
*/
(() => {
  'use strict';
  const root=document.getElementById('vpf2');if(!root)return;
  const $=id=>document.getElementById(id);
  const dedicated=root.dataset?.mode==='individual';
  const API='https://volar-flight-history-sync.volarvirtualairlines.workers.dev/performance-v2';
  const fmt=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
  const fmtInt=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0});
  const num=(v,d=1)=>v==null?'—':Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
  const n=v=>Number(v)||0;
  const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ico=c=>`<i class="fa-solid fa-${c}" aria-hidden="true"></i>`;
  const months=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const titleMonth=m=>/^\d{4}-\d{2}$/.test(m)?`${months[Number(m.slice(5))-1]} de ${m.slice(0,4)}`:m;
  const labelMonth=m=>/^\d{4}-\d{2}$/.test(m)?`${months[Number(m.slice(5))-1].slice(0,3).toUpperCase()}/${m.slice(0,4)}`:m;
  function todayBrazil(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const x=t=>parts.find(p=>p.type===t)?.value;return `${x('year')}-${x('month')}-${x('day')}`;}
  const now=todayBrazil();
  const state={scope:'all',period:'month',month:now.slice(0,7),day:now,year:now.slice(0,4),customStart:now.slice(0,7)+'-01',customEnd:now,customApplied:false,customError:null,chartSelection:null,topic:null,rankingMetric:'hours',rankPage:1,rankQuery:'',loading:false,data:null,error:null,sequence:0};
  const cache=new Map();let abort=null;
  const metricCard=(label,value,detail='No período selecionado')=>`<div class="vpf2-detail-card"><small>${esc(label)}</small><strong>${esc(value)}</strong><p>${esc(detail)}</p></div>`;
  const detailGrid=a=>`<div class="vpf2-detail-grid">${a.join('')}</div>`;
  const note=s=>`<div class="vpf2-detail-note">${ico('circle-info')} ${esc(s)}</div>`;
  const panel=(heading,inside,desc='')=>`<section class="vpf2-detail-panel"><h3>${esc(heading)}</h3>${desc?`<p>${esc(desc)}</p>`:''}${inside}</section>`;
  const table=(headers,rows)=>`<div class="vpf2-table-wrap"><table><thead><tr>${headers.map(v=>`<th>${esc(v)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${headers.length}">Nenhum registro para os filtros selecionados.</td></tr>`}</tbody></table></div>`;
  function bars(items,color='#50e1e5'){
    if(!items?.length)return '<p class="vpf2-tiny">Nenhuma informação disponível neste período.</p>';
    const max=Math.max(1,...items.map(x=>n(x[1])));
    return `<div class="vpf2-rail">${items.map(([label,value])=>`<div class="vpf2-rail-row"><span>${esc(label)}</span><div class="vpf2-rail-track"><span style="width:${(Math.max(0,n(value))/max*100).toFixed(1)}%;background:linear-gradient(90deg,${color},#6ce1e1)"></span></div><b>${fmtInt.format(n(value))}</b></div>`).join('')}</div>`;
  }
  const pct=(a,b)=>n(b)?`${num(n(a)/n(b)*100,1)}%`:'—';
  const duration=m=>m==null?'—':`${num(n(m),1)} h`;
  const currency=v=>v==null?'—':fmtInt.format(n(v));
  const companyLabel=()=>state.scope==='all'?'VVX + VAX':state.scope.toUpperCase();
  const periodDate=()=>state.period==='all'?'all':state.period==='custom'?`${state.customStart}:${state.customEnd}`:state.period==='year'?state.year:state.period==='day'?state.day:state.month;
  const periodCaption=()=>state.period==='all'?'Histórico completo':state.period==='custom'?`${state.customStart.split('-').reverse().join('/')} a ${state.customEnd.split('-').reverse().join('/')}`:state.period==='year'?`Ano ${state.year}`:state.period==='day'?`Dia ${state.day.split('-').reverse().join('/')}`:titleMonth(state.month);
  // Intervalo exato dos voos concluídos da companhia escolhida, retornado pelo D1.
  // A API já fornece 'last' filtrado por VVX/VAX/Geral; não usar datas fixas.
  const dateBR=v=>{
    if(!v)return null;
    const d=new Date(v);
    return Number.isNaN(d.getTime())?null:new Intl.DateTimeFormat('pt-BR',{
      timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric'
    }).format(d);
  };
  function renderHistoryRange(){
    const box=$('vpf2-history-range'),out=$('vpf2-history-range-value');
    if(!box || !out)return;
    box.hidden=state.period!=='all';
    if(box.hidden)return;
    if(state.loading){out.textContent='Consultando período...';return;}
    if(state.error){out.textContent='Período temporariamente indisponível';return;}
    if(!state.data){out.textContent='Aguardando dados...';return;}
    const first=dateBR(state.data.last?.first_flight);
    const last=dateBR(state.data.last?.last_flight);
    out.textContent=first&&last?`${first} a ${last}`:'Nenhum voo concluído disponível';
  }

  const topics=[
    {id:'pilots',title:'Pilotos & Rankings',description:'Horas, voos, evolução e excelência por piloto.',icon:'trophy',accent:'#e4bf76',tag:'CLASSIFICAÇÕES & PRÊMIOS'},
    {id:'landings',title:'Qualidade dos Pousos',description:'FPM, força G, toque e penalidades.',icon:'plane-arrival',accent:'#a996f0',tag:'LANDING INTELLIGENCE'},
    {id:'operations',title:'Operações de Voo',description:'Evolução, horários de pico, pontualidade e perfil operacional.',icon:'gauge-high',accent:'#5bdad6',tag:'FLIGHT OPERATIONS'},
    {id:'fleet',title:'Frota & Aeronaves',description:'Modelos utilizados e produtividade operacional.',icon:'plane',accent:'#89bfff',tag:'FLEET INTELLIGENCE'},
    {id:'routes',title:'Rotas & Aeroportos',description:'Rotas mais voadas e seus indicadores.',icon:'route',accent:'#71dcb1',tag:'ROUTE INTELLIGENCE'},
    {id:'transport',title:'Passageiros & Carga',description:'Pessoas, volume de carga e tipo de voo.',icon:'people-group',accent:'#efbe88',tag:'TRANSPORT INTELLIGENCE'},
    {id:'finance',title:'Resultados Financeiros',description:'Receitas, despesas e economia virtual.',icon:'coins',accent:'#e3c97d',tag:'VIRTUAL ECONOMY'},
    {id:'networks',title:'Simuladores & Redes',description:'Participação em rede e simuladores usados.',icon:'tower-broadcast',accent:'#a5c5ea',tag:'NETWORK INTELLIGENCE'},
    {id:'data',title:'Dados & Atualizações',description:'Cobertura, última sincronização e qualidade.',icon:'database',accent:'#97c1ce',tag:'DATA HEALTH'}
  ];
  const avatars=new Map();
  function renderTopics(){ $('vpf2-topic-grid').innerHTML=topics.map(t=>`<button type="button" class="vpf2-topic" data-topic="${t.id}" style="--accent:${t.accent}" aria-label="Abrir ${esc(t.title)}"><div class="vpf2-topic-top"><span class="vpf2-topic-icon">${ico(t.icon)}</span><span class="vpf2-topic-arrow">${ico('arrow-up-right-from-square')}</span></div><h3>${esc(t.title)}</h3><p>${esc(t.description)}</p><span class="vpf2-topic-footer">${esc(t.tag)} ${ico('arrow-right')}</span></button>`).join(''); }
  function chartTrend(values){const len=values.length;if(len<2)return values.map(()=>values[0]||0);const sx=len*(len-1)/2, sxx=len*(len-1)*(2*len-1)/6, sy=values.reduce((a,b)=>a+b,0),sxy=values.reduce((a,b,i)=>a+i*b,0);const m=(len*sxy-sx*sy)/(len*sxx-sx*sx),a=(sy-m*sx)/len;return values.map((_,i)=>Math.max(0,a+i*m));}
  function drawChart(id,active,previous,kind,nowLabel,prevLabel){
    const el=$(id),width=800,height=270,left=48,right=778,top=22,bottom=218;
    if(!active.length&&!previous.length){el.innerHTML='<div class="vpf2-tiny" style="padding:65px 16px;text-align:center">Sem dados disponíveis.</div>';return;}
    const nLen=Math.max(active.length,previous.length),peaks=[...active,...previous,...chartTrend(active),...chartTrend(previous)];
    const max=Math.max(kind==='flights'?2:1,...peaks)*1.18;
    const x=i=>left+(nLen<=1?0:(right-left)*i/(nLen-1)),y=v=>bottom-Math.max(0,v)/max*(bottom-top);
    const path=a=>a.length?a.map((v,i)=>`${i?'L':'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' '):'';
    const step=kind==='flights'?0:1;
    let s=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(kind==='flights'?'Voos realizados':'Horas voadas')} por período, ${esc(nowLabel)} comparado com ${esc(prevLabel)}">`;
    for(let i=0;i<=4;i++){const v=max*i/4,yy=y(v);s+=`<line x1="${left}" x2="${right}" y1="${yy}" y2="${yy}" class="vpf2-line-grid"/><text x="${left-10}" y="${yy+4}" text-anchor="end" class="vpf2-axis-label">${step?num(v,1):Math.round(v)}</text>`;}
    for(let i=0;i<nLen;i+=Math.max(1,Math.ceil(nLen/8))){const monthKey=state.data?.range?.months?.[i];const dateKey=state.period==='custom'?state.data?.range?.labels?.[i]:null;const b=state.period==='custom'&&dateKey?dateKey.slice(8,10)+'/'+dateKey.slice(5,7):state.period==='all'&&/^\d{4}-\d{2}$/.test(monthKey||'')?`${months[Number(monthKey.slice(5))-1].slice(0,3).toUpperCase()}/${monthKey.slice(2,4)}`:state.period==='day'?`${i}h`:state.period==='year'?months[i].slice(0,3):String(i+1);s+=`<text x="${x(i)}" y="${bottom+22}" text-anchor="middle" class="vpf2-axis-label">${b}</text>`;}
    if(previous.length)s+=`<path class="vpf2-line-trend" stroke="#b398ee" d="${path(chartTrend(previous))}"/><path class="vpf2-line-previous" d="${path(previous)}"/>`;
    if(active.length)s+=`<path class="vpf2-line-trend" stroke="#40c5cb" d="${path(chartTrend(active))}"/><path class="vpf2-line-current" d="${path(active)}"/>`;
    for(const [arr,color,label,series] of [[previous,'#b398ee',prevLabel,'previous'],[active,'#50e1e5',nowLabel,'current']]){
      for(let i=0;i<arr.length;i++){
        const cx=x(i).toFixed(2),cy=y(arr[i]).toFixed(2);
        const selected=state.chartSelection?.series===series && state.chartSelection?.index===i;
        // Área invisível maior para clique/toque/teclado; o ponto visível permanece delicado.
        s+=`<circle class="vpf2-point-hit" cx="${cx}" cy="${cy}" r="11" role="button" tabindex="0" data-chart-point="${series}" data-point-index="${i}" aria-label="Selecionar ${esc(label)}, ponto ${i+1}"/>`;
        s+=`<circle class="vpf2-point${selected?' vpf2-point-selected':''}" cx="${cx}" cy="${cy}" r="${selected?4.7:3}" fill="${color}" data-chart-point="${series}" data-point-index="${i}" aria-hidden="true"/>`;
      }
    }
    el.innerHTML=s+'</svg>';
  }
  function legend(id,nowLabel,prevLabel){$(id).innerHTML=`<span class="vpf2-legend-item"><i class="vpf2-legend-dot" style="background:#50e1e5"></i>${esc(nowLabel)}</span><span class="vpf2-legend-item"><i class="vpf2-legend-dot" style="background:#b398ee"></i>${esc(prevLabel)}</span><span class="vpf2-legend-item">┄ Tendência calculada</span>`;}
  // Seleção única para os dois gráficos. Não depende de API adicional:
  // usamos os buckets 'flights' e 'hours' da mesma resposta do D1.
  const asBRDate=iso=>/^\d{4}-\d{2}-\d{2}$/.test(iso||'')?`${iso.slice(8,10)}/${iso.slice(5,7)}/${iso.slice(0,4)}`:'—';
  const hourMinutes=value=>{
    const whole=Math.max(0,Math.round(n(value)*60));
    return `${String(Math.floor(whole/60)).padStart(2,'0')}h ${String(whole%60).padStart(2,'0')}m`;
  };
  function pointPeriodLabel(series,index){
    const range=state.data?.range||{};
    if(state.period==='all'){
      const key=range.months?.[index]||state.data?.series?.current?.[index]?.bucket;
      return /^\d{4}-\d{2}$/.test(key||'')?`${key.slice(5,7)}/${key.slice(0,4)}`:'—';
    }
    if(state.period==='custom'){
      const start=(series==='previous'?range.previousLabels:range.labels)?.[index];
      if(!start)return '—';
      const days=Math.max(1,Number(range.bucketDays)||1);
      if(days===1)return asBRDate(start);
      // O último bloco pode ser menor; jamais mostrar data fora da seleção.
      const limit=(series==='previous'?range.previousEndDate:range.endDate)||start;
      const startMs=Date.parse(start+'T00:00:00Z');
      const end=new Date(Math.min(startMs+(days-1)*86400000,Date.parse(limit+'T00:00:00Z'))).toISOString().slice(0,10);
      return `${asBRDate(start)}–${asBRDate(end)}`;
    }
    if(state.period==='year'){
      const year=series==='previous'?(range.previousStart||'').slice(0,4):state.year;
      return `${String(index+1).padStart(2,'0')}/${year}`;
    }
    if(state.period==='day'){
      const day=series==='previous'?(range.previousStart||'').slice(0,10):state.day;
      return `${asBRDate(day)} ${String(index).padStart(2,'0')}h`;
    }
    const month=series==='previous'?(range.previousStart||'').slice(0,7):state.month;
    return /^\d{4}-\d{2}$/.test(month)?asBRDate(`${month}-${String(index+1).padStart(2,'0')}`):'—';
  }
  function syncChartSelection(){
    const point=state.chartSelection;
    const rows=state.data?.series?.[point?.series];
    const flight=$('vpf2-flights-selected'), hours=$('vpf2-hours-selected');
    const datum=point&&Array.isArray(rows)?rows[point.index]:null;
    if(!datum){
      for(const el of [flight,hours])if(el){el.hidden=true;el.textContent='';}
      return;
    }
    const flights=n(datum.flights);
    const avg=flights>0?hourMinutes(n(datum.hours)/flights):'—';
    const when=pointPeriodLabel(point.series,point.index);
    const color=point.series==='previous'?'#bfaeff':'#67e3e7';
    const html=`<span class="vpf2-summary-date" style="color:${color}">${esc(when)}</span>`+
      `<span class="vpf2-summary-sep">|</span>${fmtInt.format(flights)} ${flights===1?'voo':'voos'}`+
      `<span class="vpf2-summary-sep">|</span>${hourMinutes(datum.hours)}`+
      `<span class="vpf2-summary-sep">·</span><span class="vpf2-summary-average">Média ${avg}</span>`;
    for(const el of [flight,hours])if(el){el.innerHTML=html;el.hidden=false;}
    for(const circle of root.querySelectorAll('.vpf2-point[data-chart-point]')){
      const match=circle.dataset.chartPoint===point.series && Number(circle.dataset.pointIndex)===point.index;
      circle.classList.toggle('vpf2-point-selected',match);
      circle.setAttribute('r',match?'4.7':'3');
    }
    for(const hit of root.querySelectorAll('.vpf2-point-hit[data-chart-point]')){
      const match=hit.dataset.chartPoint===point.series && Number(hit.dataset.pointIndex)===point.index;
      hit.setAttribute('aria-pressed',match?'true':'false');
    }
  }
  function renderKPIs(){
    const s=state.data?.overview;
    const entries=[['Voos realizados',s?.flights,'plane-departure'],['Horas voadas',s?duration(s.hours):null,'clock'],['Milhas voadas (NM)',s?.distance_nm,'route'],['Pilotos participantes',s?.pilots,'users'],['Passageiros',s?.pax,'people-group'],['Carga transportada',s?.cargo,'boxes-stacked']];
    $('vpf2-kpis').innerHTML=entries.map(([label,value,icon])=>`<article class="vpf2-kpi"><div class="vpf2-kpi-label"><span class="vpf2-kpi-icon">${ico(icon)}</span>${esc(label)}</div><strong class="vpf2-kpi-value">${value==null?'—':typeof value==='number'?fmtInt.format(value):esc(value)}</strong><div class="vpf2-kpi-note">${state.loading?'Atualizando dados…':state.error?'Dados indisponíveis':label==='Carga transportada'?'Unidade registrada pelo NewSky':label==='Milhas voadas (NM)'?'Distância percorrida no período':'No período selecionado'}</div></article>`).join('');
    $('vpf2-kpi-coverage').textContent=periodCaption();
  }
  function sumSeries(rows,key,len){return rows.slice(0,len).reduce((a,r)=>a+n(r[key]),0);}
  function renderComparison(){
    const d=state.data,range=d?.range;
    if(state.period==='custom'){
      $('vpf2-compare-title').innerHTML=`${ico('chart-line')} Comparativo personalizado`;
      $('vpf2-compare-description').textContent='Compare os voos e as horas voadas no intervalo escolhido com o período imediatamente anterior, de mesma duração.';
      const ref=range||{};
      const nowLabel=periodCaption();
      const prevLabel=ref.previousStartDate&&ref.previousEndDate?
        `${ref.previousStartDate.split('-').reverse().join('/')} a ${ref.previousEndDate.split('-').reverse().join('/')}`:'Período anterior';
      $('vpf2-compare-period').textContent='INTERVALOS EQUIVALENTES';
      const unit=ref.bucketDays>1?`BLOCO DE ${ref.bucketDays} DIAS`:'DIA';
      root.querySelectorAll('.vpf2-chart-unit').forEach((el,i)=>{el.textContent=(i?'HORAS':'VOOS')+' / '+unit;});
      if(!d){$('vpf2-month-summary').innerHTML='';$('vpf2-flights-chart').innerHTML='';$('vpf2-hours-chart').innerHTML='';$('vpf2-compare-note').textContent=state.customApplied?'Aguardando dados do D1.':'Defina as duas datas e clique em Aplicar período.';return;}
      const current=d.series?.current||[],previous=d.series?.previous||[];
      const stats=[['Voos · Intervalo escolhido',sumSeries(current,'flights',current.length)],
        ['Voos · Intervalo anterior',sumSeries(previous,'flights',previous.length)],
        ['Horas · Intervalo escolhido',sumSeries(current,'hours',current.length)],
        ['Horas · Intervalo anterior',sumSeries(previous,'hours',previous.length)]];
      $('vpf2-month-summary').innerHTML=stats.map(([lab,val])=>`<div class="vpf2-month-stat"><small>${esc(lab)}</small><strong>${lab.startsWith('Horas')?num(val,1)+' h':fmtInt.format(val)}</strong></div>`).join('');
      drawChart('vpf2-flights-chart',current.map(x=>n(x.flights)),previous.map(x=>n(x.flights)),'flights',nowLabel,prevLabel);
      drawChart('vpf2-hours-chart',current.map(x=>n(x.hours)),previous.map(x=>n(x.hours)),'hours',nowLabel,prevLabel);
      legend('vpf2-flights-legend',nowLabel,prevLabel);
      legend('vpf2-hours-legend',nowLabel,prevLabel);
      $('vpf2-compare-note').innerHTML=`${ico('calendar-days')} <span><b>Comparação de intervalos equivalentes.</b> ${esc(nowLabel)} versus ${esc(prevLabel)}. Cada gráfico agrega ${ref.bucketDays===1?'1 dia':ref.bucketDays+' dias'} por ponto; último bloco pode ser menor. Apenas voos encerrados e não excluídos, no horário de Brasília.</span>`;
      return;
    }
    if(state.period==='all'){
      $('vpf2-compare-period').textContent='HISTÓRICO COMPLETO';
      $('vpf2-compare-title').innerHTML=`${ico('chart-line')} Evolução histórica mensal`;
      $('vpf2-compare-description').textContent='Acompanhe a evolução mensal de todos os voos e das horas voadas no histórico disponível. Linhas tracejadas indicam a tendência calculada.';
      root.querySelectorAll('.vpf2-chart-unit').forEach((el,i)=>{el.textContent=(i?'HORAS':'VOOS')+' / MÊS';});
      if(!d){$('vpf2-month-summary').innerHTML='';$('vpf2-flights-chart').innerHTML='';$('vpf2-hours-chart').innerHTML='';$('vpf2-compare-note').textContent=state.error?'Erro ao consultar o histórico do D1.':'Aguardando consulta ao histórico do D1.';return;}
      const hist=d.series?.current||[],o=d.overview||{};
      const first=d.availability?.first_flight?.slice(0,10)||'—';
      const last=d.availability?.last_flight?.slice(0,10)||'—';
      const stats=[['Voos no histórico',n(o.flights),''],['Horas acumuladas',n(o.hours),' h'],['Pilotos participantes',n(o.pilots),''],['Meses analisados',hist.length,'']];
      $('vpf2-month-summary').innerHTML=stats.map(([label,v,suffix])=>`<div class="vpf2-month-stat"><small>${esc(label)}</small><strong>${suffix?num(v,1)+suffix:fmtInt.format(v)}</strong></div>`).join('');
      drawChart('vpf2-flights-chart',hist.map(x=>n(x.flights)),[],'flights','Histórico completo','');
      drawChart('vpf2-hours-chart',hist.map(x=>n(x.hours)),[],'hours','Histórico completo','');
      for(const legendId of ['vpf2-flights-legend','vpf2-hours-legend']) $(legendId).innerHTML=`<span class="vpf2-legend-item"><i class="vpf2-legend-dot" style="background:#50e1e5"></i> Histórico mês a mês</span><span class="vpf2-legend-item">┄ Tendência calculada</span>`;
      $('vpf2-compare-note').innerHTML=`${ico('database')} <span><b>Histórico real do D1.</b> Evolução por mês, do primeiro voo registrado até o período atual, sem comparação com mês anterior. Apenas voos encerrados e não excluídos; horários de Brasília.</span>`;
      return;
    }
    const selected=periodDate(),old=range?.previousStart?.slice(0,state.period==='year'?4:state.period==='month'?7:10)||'—';
    const labNow=state.period==='month'?labelMonth(selected):state.period==='year'?selected:selected.split('-').reverse().join('/');
    const labPrev=state.period==='month'?labelMonth(old):state.period==='year'?old:old.split('-').reverse().join('/');
    $('vpf2-compare-period').textContent=`${labNow} × ${labPrev}`;
    $('vpf2-compare-title').innerHTML=`${ico('chart-line')} Evolução comparativa`;
    $('vpf2-compare-description').textContent='Compare os voos e as horas do período selecionado com o período anterior. Linhas tracejadas indicam a tendência calculada.';
    const unit=state.period==='year'?'MÊS':state.period==='day'?'HORA':'DIA';
    root.querySelectorAll('.vpf2-chart-unit').forEach((el,i)=>{el.textContent=(i?'HORAS':'VOOS')+' / '+unit;});
    if(!d){$('vpf2-month-summary').innerHTML='';$('vpf2-flights-chart').innerHTML='';$('vpf2-hours-chart').innerHTML='';$('vpf2-compare-note').textContent=state.error?'Erro ao consultar os dados reais do D1.':'Aguardando consulta ao D1.';return;}
    const c=d.series.current||[],p=d.series.previous||[];
    const isCurrent=state.period==='year'?selected===now.slice(0,4):state.period==='month'?selected===now.slice(0,7):selected===now;
    const currCount=state.period==='year'?Number(now.slice(5,7)):state.period==='month'?Number(now.slice(8,10)):Number(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'}).format(new Date()))+1;
    const matching=isCurrent?Math.min(currCount,c.length,p.length):p.length;
    const prevComp=isCurrent?p.slice(0,matching):p;
    const stats=[['Voos · '+labNow,sumSeries(c,'flights',c.length)],['Voos · '+labPrev,sumSeries(prevComp,'flights',prevComp.length)],['Horas · '+labNow,sumSeries(c,'hours',c.length)],['Horas · '+labPrev,sumSeries(prevComp,'hours',prevComp.length)]];
    $('vpf2-month-summary').innerHTML=stats.map(([lab,val])=>`<div class="vpf2-month-stat"><small>${esc(lab)}</small><strong>${lab.startsWith('Horas')?num(val,1)+' h':fmtInt.format(val)}</strong></div>`).join('');
    drawChart('vpf2-flights-chart',c.map(v=>n(v.flights)),p.map(v=>n(v.flights)),'flights',labNow,labPrev);
    drawChart('vpf2-hours-chart',c.map(v=>n(v.hours)),p.map(v=>n(v.hours)),'hours',labNow,labPrev);
    legend('vpf2-flights-legend',labNow,labPrev);legend('vpf2-hours-legend',labNow,labPrev);
    $('vpf2-compare-note').innerHTML=`${ico('shield-halved')} <span><b>Dados reais do D1.</b> ${isCurrent?'O período ainda está em andamento. O resumo compara com o período anterior até o mesmo ponto; a linha histórica mostra o período anterior completo.':'Comparação de períodos completos quando há histórico disponível.'} Tendências calculadas a partir dos registros reais. Horários de Brasília.</span>`;
  }
  const avatar=p=>`<span class="vpf2-avatar" data-pilot-id="${esc(p.id)}">${esc(String(p.name||'Piloto').split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())}</span>`;
  // V2.7 — Pilot Leaderboard & Hall of Excellence.
  // A classificação usa o intervalo selecionado no D1. A experiência não muda
  // com os filtros: reutiliza a regra oficial da V1 (stats.time em minutos).
  const pilotRoster=new Map();
  let rosterComplete=false;
  const validMinutes=v=>v!==null&&v!==undefined&&v!==''&&(typeof v==='number'||typeof v==='string')&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
  const pilotDuration=v=>{
    const m=validMinutes(v);
    if(m===null)return '—';
    const whole=Math.floor(m);
    return `${fmtInt.format(Math.floor(whole/60))}h ${String(whole%60).padStart(2,'0')}min`;
  };
  const pilotName=p=>p.name||'Piloto Volar';
  function pilotExperience(p){
    const r=pilotRoster.get(String(p.id));
    const memberships=r?['vvx','vax'].filter(k=>r[k]):[];
    const official=memberships.map(k=>validMinutes(r[k].stats?.time));
    const total=rosterComplete&&memberships.length&&official.every(v=>v!==null)?official.reduce((a,b)=>a+b,0):null;
    const historical=validMinutes(p.historical_minutes);
    const minutes=total!==null?total:historical;
    const source=total!==null?'NewSky':historical!==null?'D1':null;
    const vvx=rosterComplete&&memberships.length?Boolean(r.vvx):n(p.historical_vvx)>0;
    const vax=rosterComplete&&memberships.length?Boolean(r.vax):n(p.historical_vax)>0;
    return {minutes,source,stars:minutes===null?null:Math.floor(minutes/6000),
      membership:vvx&&vax?'VVX + VAX':vvx?'VVX':vax?'VAX':'—',
      membershipSource:rosterComplete&&memberships.length?'Cadastro NewSky':'Histórico D1'};
  }
  function starBadge(p){
    const ex=pilotExperience(p),stars=ex.stars;
    const value=stars===null||stars===0?'—':stars>5?`★ × ${stars}`:'★'.repeat(stars);
    const source=ex.source==='NewSky'?'Experiência oficial NewSky (VVX + VAX)':ex.source==='D1'?'Experiência calculada do histórico disponível no D1 (VVX + VAX)':'Experiência indisponível';
    const desc=stars===null?source:`${stars} ${stars===1?'estrela':'estrelas'} · ${pilotDuration(ex.minutes)} · ${source}`;
    return `<span class="vpf2-rank-stars" title="${esc(desc)}" aria-label="${esc(desc)}">${esc(value)}${ex.source==='D1'?'<small>D1</small>':''}</span>`;
  }
  function pilotMembership(p){
    const ex=pilotExperience(p);
    return `<span class="vpf2-rank-membership" title="${esc(ex.membershipSource)}">${esc(ex.membership)}</span>`;
  }
  const pilotMetrics={
    hours:{label:'Horas voadas',score:p=>Math.floor(n(p.minutes)),format:pilotDuration},
    flights:{label:'Voos realizados',score:p=>n(p.flights),format:v=>`${fmtInt.format(v)} voos`},
    distance:{label:'Distância percorrida',score:p=>Math.round(n(p.distance_nm)*10)/10,format:v=>`${num(v,1)} NM`},
    rating:{label:'Rating médio',score:p=>n(p.rating_count)>=10&&p.rating!=null?Number(p.rating):null,format:v=>num(v,2)},
    rating_vvx:{label:'Rating VVX',score:p=>n(p.rating_vvx_count)>=10&&p.rating_vvx!=null?Number(p.rating_vvx):null,format:v=>num(v,2)},
    rating_vax:{label:'Rating VAX',score:p=>n(p.rating_vax_count)>=10&&p.rating_vax!=null?Number(p.rating_vax):null,format:v=>num(v,2)},
    ivao:{label:'Voos na IVAO',score:p=>n(p.ivao_flights),format:v=>`${fmtInt.format(v)} voos`}
  };
  function rankPilots(list,key){
    const metric=pilotMetrics[key];
    const ordered=list.map(p=>({p,value:metric.score(p)}))
      .filter(x=>x.value!==null&&Number.isFinite(x.value)&&(key.startsWith('rating')||x.value>0))
      .sort((a,b)=>b.value-a.value||pilotName(a.p).localeCompare(pilotName(b.p),'pt-BR')||String(a.p.id).localeCompare(String(b.p.id)));
    let position=0,previous=null;
    return ordered.map((x,i)=>{
      if(i===0||x.value!==previous)position=i+1;
      previous=x.value;
      return {...x,position};
    });
  }
  function pilotPodium(ranked,key){
    if(!ranked.length)return '<p class="vpf2-rank-empty">Nenhum piloto elegível para este critério e período.</p>';
    const metric=pilotMetrics[key];
    return `<div class="vpf2-podium" aria-label="Pódio do ranking">${[2,1,3].map(pos=>{
      const peers=ranked.filter(x=>x.position===pos);
      if(!peers.length)return '';
      return `<article class="vpf2-podium-place vpf2-place-${pos}">
        <div class="vpf2-podium-rank">${ico(pos===1?'trophy':'medal')} ${pos}º LUGAR${peers.length>1?' · EMPATE':''}</div>
        <div class="vpf2-podium-peers">${peers.map(({p,value})=>`<div class="vpf2-podium-pilot">
          ${avatar(p)}<strong class="vpf2-podium-name">${esc(pilotName(p))}</strong>
          <strong class="vpf2-podium-value">${esc(metric.format(value))}</strong>
          ${pilotMembership(p)}${starBadge(p)}
        </div>`).join('')}</div>
      </article>`;
    }).join('')}</div>`;
  }
  function hallOfExcellence(list){
    const awards=[
      ['Master of Flight Hours','Mais horas de voo','hours','clock'],
      ['Master of Flight Operations','Mais voos realizados','flights','plane-departure'],
      ...(state.scope!=='vax'?[['Excellence · VVX','Melhor rating VVX · mín. 10 voos avaliados','rating_vvx','award']]:[]),
      ...(state.scope!=='vvx'?[['Excellence · VAX','Melhor rating VAX · mín. 10 voos avaliados','rating_vax','graduation-cap']]:[]),
      ['IVAO Ambassador','Mais voos na IVAO','ivao','tower-broadcast'],
      ['Beyond Horizons','Maior distância percorrida','distance','globe']
    ];
    return `<div class="vpf2-hall-grid">${awards.map(([title,description,key,icon])=>{
      const winners=rankPilots(list,key).filter(x=>x.position===1);
      return `<article class="vpf2-hall-award"><span class="vpf2-hall-icon">${ico(icon)}</span>
        <div class="vpf2-hall-label"><h4>${esc(title)}</h4><p>${esc(description)}</p></div>
        <div class="vpf2-hall-winners">${winners.length?winners.map(({p,value})=>`<div class="vpf2-hall-winner">${avatar(p)}<div><strong>${esc(pilotName(p))}</strong><span>${esc(pilotMetrics[key].format(value))}</span></div></div>`).join(''):'<span class="vpf2-hall-empty">Sem piloto elegível</span>'}${winners.length>1?'<small class="vpf2-hall-tie">Empate</small>':''}</div>
      </article>`;
    }).join('')}</div>`;
  }
  // V2.8 — paginação da lista completa, mantendo a posição global.
  const RANK_PAGE_SIZE=10;
  const normalizedName=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
  function rankPage(list,key,query,page){
    const ranked=rankPilots(list,key);
    const eligible=new Set(ranked.map(x=>String(x.p.id)));
    const others=list.filter(p=>!eligible.has(String(p.id))).sort((a,b)=>pilotName(a).localeCompare(pilotName(b),'pt-BR')||String(a.id).localeCompare(String(b.id)))
      .map(p=>({p,value:null,position:null}));
    const full=[...ranked,...others],search=normalizedName(query);
    const filtered=search?full.filter(x=>normalizedName(pilotName(x.p)).includes(search)):full;
    const pages=Math.max(1,Math.ceil(filtered.length/RANK_PAGE_SIZE));
    const current=Math.min(pages,Math.max(1,Number.isInteger(Number(page))?Number(page):1));
    const start=(current-1)*RANK_PAGE_SIZE;
    return {ranked,full,filtered,pages,current,start,rows:filtered.slice(start,start+RANK_PAGE_SIZE)};
  }
  function pilotRankTable(view){
    const rows=view.rows.map(({p,position})=>{
      const values=[
        position===null?'<span class="vpf2-rank-position" title="Não classificado neste critério">—</span>':`<span class="vpf2-rank-position ${position<=3?'vpf2-rank-medal vpf2-rank-medal-'+position:''}">${position}º</span>`,
        `<span class="vpf2-pilot-name">${avatar(p)} <span>${esc(pilotName(p))}${position===null?'<small class="vpf2-unranked">Não classificado</small>':''}</span></span>`,
        pilotMembership(p),esc(fmtInt.format(n(p.flights))),esc(pilotDuration(p.minutes)),
        esc(`${num(n(p.distance_nm),1)} NM`),
        p.rating==null?'—':`<span title="${esc(fmtInt.format(n(p.rating_count))+' voos avaliados')}"${n(p.rating_count)<10?' class="vpf2-rating-insufficient"':''}>${esc(num(p.rating,2))}</span>`,
        starBadge(p),
        `<a class="vpf2-pilot-performance-btn" href="${esc(pilotPageURL(p.id,detailContext()))}" target="_blank" rel="noopener noreferrer" aria-label="Ver performance de ${esc(pilotName(p))} em nova aba" title="Abrir performance individual em nova aba">${ico('chart-simple')} <span>Ver Performance</span> ${ico('arrow-up-right-from-square')}</a>`
      ];
      return `<tr class="vpf2-pilot-row" data-pilot-open="${esc(p.id)}">${values.map(v=>`<td>${v}</td>`).join('')}</tr>`;
    }).join('');
    const labels=['Pos.','Piloto','Vínculo','Voos','Horas de voo','Distância','Rating','Experiência Volar','Análise Individual'];
    return `<div class="vpf2-table-wrap"><table><thead><tr>${labels.map(v=>`<th scope="col">${esc(v)}</th>`).join('')}</tr></thead><tbody>${rows||`<tr><td colspan="${labels.length}">Nenhum piloto para a pesquisa ou período selecionado.</td></tr>`}</tbody></table></div>`;
  }
  function rankPagination(view){
    const from=view.filtered.length?view.start+1:0,to=Math.min(view.start+RANK_PAGE_SIZE,view.filtered.length);
    const wanted=new Set([1,view.pages,view.current-1,view.current,view.current+1].filter(p=>p>=1&&p<=view.pages));
    let last=0;
    const numbers=[...wanted].sort((a,b)=>a-b).map(p=>{
      const gap=p-last>1?'<span class="vpf2-rank-page-ellipsis" aria-hidden="true">…</span>':'';
      last=p;return gap+`<button type="button" class="vpf2-rank-page-btn ${p===view.current?'is-active':''}" data-rank-page="${p}"${p===view.current?' aria-current="page"':''} aria-label="Página ${p}">${p}</button>`;
    }).join('');
    return `<div class="vpf2-rank-pagination"><span role="status" class="vpf2-rank-page-info">Exibindo ${from}–${to} de ${fmtInt.format(view.filtered.length)} pilotos${view.filtered.length!==view.full.length?` · ${fmtInt.format(view.full.length)} no período`:''}</span>${view.pages>1?`<nav class="vpf2-rank-pages" aria-label="Páginas do ranking"><button type="button" class="vpf2-rank-page-btn" data-rank-page="${view.current-1}" aria-label="Página anterior"${view.current<=1?' disabled':''}>${ico('chevron-left')}</button>${numbers}<button type="button" class="vpf2-rank-page-btn" data-rank-page="${view.current+1}" aria-label="Próxima página"${view.current>=view.pages?' disabled':''}>${ico('chevron-right')}</button></nav>`:''}</div>`;
  }
  function rankListMarkup(list){
    const view=rankPage(list,state.rankingMetric,state.rankQuery,state.rankPage);
    state.rankPage=view.current;
    return pilotRankTable(view)+rankPagination(view);
  }
  function refreshRankList(focusPage=false){
    const el=$('vpf2-rank-list');
    if(!el||!Array.isArray(state.data?.pilotRankings))return;
    el.innerHTML=rankListMarkup(state.data.pilotRankings);enrichAvatars();
    if(focusPage)el.querySelector('[aria-current="page"]')?.focus({preventScroll:true});
  }
  function pilotsModule(){
    if(!Array.isArray(state.data?.pilotRankings))return note('A classificação precisa da API do Worker V1.4.5. Confira a versão publicada.');
    const list=state.data.pilotRankings;
    const key=state.rankingMetric;
    const ranked=rankPilots(list,key),metric=pilotMetrics[key];
    const cols=['hours','flights','distance','rating'];
    const leader=ranked.filter(x=>x.position===1);
    const rated=list.filter(p=>n(p.rating_count)>0&&p.rating!=null);
    const totalRated=rated.reduce((a,p)=>a+n(p.rating_count),0);
    const avg=totalRated?rated.reduce((a,p)=>a+n(p.rating_sum),0)/totalRated:null;
    const select=`<div class="vpf2-rank-controls"><div><span class="vpf2-rank-count">${fmtInt.format(ranked.length)} ${ranked.length===1?'piloto classificado':'pilotos classificados'}${list.length>ranked.length?` · ${fmtInt.format(list.length-ranked.length)} sem classificação`:''}</span><p>Empates compartilham a posição.${key==='rating'?' Mínimo de 10 voos com rating válido.':''}</p></div>
      <label for="vpf2-rank-metric">Classificar por<select id="vpf2-rank-metric">${cols.map(k=>`<option value="${k}" ${k===key?'selected':''}>${esc(pilotMetrics[k].label)}${k==='rating'?' (mín. 10 voos avaliados)':''}</option>`).join('')}</select></label></div>`;
    const search=`<div class="vpf2-rank-searchbar"><label for="vpf2-rank-search">${ico('magnifying-glass')}<input id="vpf2-rank-search" type="search" maxlength="120" autocomplete="off" placeholder="Buscar piloto" value="${esc(state.rankQuery)}" aria-label="Buscar piloto por nome"></label><span>${ico('chart-simple')} Clique em <strong>Ver Performance</strong> ou na linha do piloto para abrir uma nova aba.</span></div>`;
    const extras=`<p class="vpf2-rank-footnote">Estrelas: uma a cada 100 horas acumuladas na VVX + VAX, independentemente dos filtros. A indicação D1 identifica uma estimativa baseada no histórico disponível, quando o total oficial do cadastro não está disponível.</p>`;
    return detailGrid([
      metricCard('Pilotos ativos no período',fmtInt.format(list.length),'Pilotos com decolagem registrada'),
      metricCard('Líder · '+metric.label,leader.length>1?`${leader.length} pilotos empatados`:leader[0]?pilotName(leader[0].p):'—',leader[0]?metric.format(leader[0].value):'Nenhum piloto elegível'),
      metricCard('Rating médio',avg===null?'—':num(avg,2),`${fmtInt.format(totalRated)} voos avaliados · ratings de 0 a 10`)
    ])+
      `<section class="vpf2-detail-panel vpf2-ranking-panel"><h3>${ico('trophy')} Pilot Leaderboard</h3>${select}${pilotPodium(ranked,key)}${search}<div id="vpf2-rank-list">${rankListMarkup(list)}</div>${extras}</section>`+
      `<section class="vpf2-detail-panel vpf2-hall-panel"><h3>${ico('award')} Hall of Excellence</h3><p>Destaques de ${esc(companyLabel())} · ${esc(periodCaption())}</p>${hallOfExcellence(list)}</section>`;
  }
  // V2.9.0 — navegação nativa em nova aba, filtros compartilháveis por URL.
  const INDIVIDUAL_API=API+'/pilot',pilotDetailCache=new Map();
  let individual=null, dedicatedPilot=null;
  const detailContext=()=>({scope:state.scope,period:state.period,date:periodDate(),start:state.customStart,end:state.customEnd,caption:periodCaption(),company:companyLabel()});
  function filterParams(context){
    const q=new URLSearchParams({scope:context.scope,period:context.period});
    if(context.period==='custom'){q.set('start',context.start);q.set('end',context.end);}
    else if(context.period!=='all')q.set('date',context.date);
    return q;
  }
  function pilotPageURL(id,context){
    const q=filterParams(context);q.set('pilot_id',String(id));
    return 'volar_individual_performance.html?'+q.toString();
  }
  function rankingPageURL(context){
    const q=filterParams(context);q.set('topic','pilots');
    return 'volar_performance_center_v2.html?'+q.toString();
  }
  function individualURL(id,context){
    const q=filterParams(context);q.set('pilot_id',id);
    return INDIVIDUAL_API+'?'+q.toString();
  }
  function renderPilotHeader(){
    if(!individual)return;
    const p=individual.p,ex=pilotExperience(p),name=pilotName(p);
    const caption=dedicated&&state.period==='custom'&&!state.customApplied?'Selecione o período':individual.context.caption;
    $('vpf2-individual-heading').innerHTML=`${avatar(p)}<div class="vpf2-individual-identity"><h2 id="vpf2-individual-title">${esc(name)}</h2><p>${esc(individual.context.company)} · ${esc(caption)}</p><div class="vpf2-individual-experience">${pilotMembership(p)}${starBadge(p)}${ex.minutes!==null?`<small>${esc(pilotDuration(ex.minutes))} acumuladas${ex.source==='D1'?' · D1':''}</small>`:''}</div></div>`;
    if(dedicated)document.title=name+' | Volar Individual Performance Center';
    enrichAvatars();
  }
  function updatePilotIdentity(data){
    if(!dedicated||!dedicatedPilot||!individual)return;
    if(typeof data?.summary?.name==='string'&&data.summary.name.trim())dedicatedPilot.name=data.summary.name.trim();
    const roster=pilotRoster.get(dedicatedPilot.id);
    const rosterName=[roster?.vvx,roster?.vax].map(p=>p?.fullname).find(x=>typeof x==='string'&&x.trim());
    if(!dedicatedPilot.name&&rosterName)dedicatedPilot.name=rosterName.trim();
    renderPilotHeader();
  }
  async function loadPilotHistoricalIdentity(){
    // Fallback único quando o cadastro oficial não fornece as horas ou o vínculo.
    const p=dedicatedPilot;if(!p)return;
    const r=pilotRoster.get(p.id);
    const official=rosterComplete&&r&&['vvx','vax'].filter(k=>r[k]).length>0&&['vvx','vax'].filter(k=>r[k]).every(k=>validMinutes(r[k].stats?.time)!==null);
    if(official)return;
    try{
      const response=await fetch(API+'?scope=all&period=all',{cache:'no-store',signal:AbortSignal.timeout(20000),headers:{accept:'application/json'}});
      if(!response.ok)return;
      const data=await response.json();
      const match=data.pilotRankings?.find(x=>String(x.id)===p.id);
      if(match){p.historical_minutes=match.historical_minutes;p.historical_vvx=match.historical_vvx;p.historical_vax=match.historical_vax;if(!p.name)p.name=match.name;updatePilotIdentity();}
    }catch{/* A experiência fica indisponível; as métricas do período continuam independentes. */}
  }
  async function loadPilotDetails(d){
    const body=$('vpf2-individual-body');
    if(individual!==d||!body)return;
    d.distanceController?.abort();d.distanceStatus='idle';d.distanceError='';d.distanceCoverage=null;
    d.data=null;d.controller?.abort();const controller=new AbortController();d.controller=controller;
    if(dedicated){state.loading=true;renderLoadingBar();body.setAttribute('aria-busy','true');}
    body.innerHTML='<div class="vpf2-pilot-state" role="status"><span class="vpf2-pilot-spinner"></span> Consultando o desempenho individual no D1…</div>';
    const url=individualURL(d.p.id,d.context);
    const memo=pilotDetailCache.get(url);
    if(memo&&Date.now()-memo.time<60000){
      d.data=memo.data;updatePilotIdentity(d.data);renderPilotBody();
      if(dedicated){state.loading=false;renderLoadingBar();body.setAttribute('aria-busy','false');}return;
    }
    let timedOut=false;
    const timer=setTimeout(()=>{timedOut=true;controller.abort();},20000);
    try{
      const r=await fetch(url,{signal:controller.signal,cache:'no-store',headers:{accept:'application/json'}});
      if(!r.ok)throw Error(r.status===404?'O Worker publicado ainda não possui a consulta individual. Confira a versão V1.4.6.':`Consulta individual indisponível (HTTP ${r.status}).`);
      const data=await r.json();
      if(data?.pilot_id!==String(d.p.id)||data.scope!==d.context.scope||data.range?.period!==d.context.period||!data.summary||
         !Array.isArray(data.series)||!Array.isArray(data.routes)||!Array.isArray(data.aircraft))throw Error('Resposta individual incompleta da API.');
      if(individual!==d||d.controller!==controller)return;
      if(pilotDetailCache.size>=30)pilotDetailCache.delete(pilotDetailCache.keys().next().value);
      pilotDetailCache.set(url,{data,time:Date.now()});d.data=data;updatePilotIdentity(data);renderPilotBody();
    }catch(e){
      if(individual!==d||d.controller!==controller||e?.name==='AbortError'&&!timedOut)return;
      body.innerHTML=`<div class="vpf2-pilot-state vpf2-pilot-error" role="status"><p>${esc(timedOut?'A consulta excedeu o tempo de espera.':e?.message||'Consulta indisponível.')}</p><button type="button" class="vpf2-pilot-action" data-pilot-retry>${ico('rotate-right')} Tentar novamente</button></div>`;
    }finally{clearTimeout(timer);if(dedicated&&individual===d&&d.controller===controller){state.loading=false;renderLoadingBar();body.setAttribute('aria-busy','false');}}
  }
  function loadDedicatedPilot(){
    if(!dedicatedPilot)return;
    individual?.controller?.abort();individual?.distanceController?.abort();
    const body=$('vpf2-individual-body'),share=$('vpf2-pilot-share');
    $('vpf2-pilot-share-status').hidden=true;
    const pending=state.period==='custom'&&!state.customApplied;
    individual={p:dedicatedPilot,context:detailContext(),data:null,chartMode:'hours',year:'all',bucket:null,allRoutes:false,allAircraft:false,controller:null,distanceController:null,distanceStatus:'idle',distanceError:'',distanceCoverage:null};
    renderFilters();
    if(pending){
      state.loading=false;renderLoadingBar();body.setAttribute('aria-busy','false');share.disabled=true;
      renderPilotHeader();
      body.innerHTML=note('Defina as duas datas e clique em Aplicar período para consultar a performance.');
      return;
    }
    const url=pilotPageURL(dedicatedPilot.id,individual.context);
    history.replaceState(null,'',url);
    $('vpf2-pilot-back').href=rankingPageURL(individual.context);
    share.disabled=false;
    renderPilotHeader();loadPilotDetails(individual);
  }
  function readPageFilters(q){
    const scope=q.get('scope'),period=q.get('period'),date=q.get('date');
    if(['all','vvx','vax'].includes(scope))state.scope=scope;
    if(['all','day','month','year','custom'].includes(period))state.period=period;
    const validDay=x=>typeof x==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(x)&&x>='2020-01-01'&&Number.isFinite(Date.parse(x+'T12:00:00Z'))&&new Date(Date.parse(x+'T12:00:00Z')).toISOString().slice(0,10)===x;
    if(state.period==='day'&&validDay(date)){state.day=date;state.month=date.slice(0,7);state.year=date.slice(0,4);}
    if(state.period==='month'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(date||'')&&date>='2020-01'){state.month=date;state.year=date.slice(0,4);state.day=date===now.slice(0,7)?now:date+'-01';}
    if(state.period==='year'&&/^20\d{2}$/.test(date||'')&&date>='2020'){state.year=date;state.month=date===now.slice(0,4)?now.slice(0,7):date+'-01';state.day=date===now.slice(0,4)?now:date+'-01-01';}
    if(state.period==='custom'){
      state.customStart=q.get('start')||state.customStart;state.customEnd=q.get('end')||state.customEnd;
      state.customError=customDatesValid();state.customApplied=!state.customError;
      if(validDay(state.customEnd)){state.day=state.customEnd;state.month=state.day.slice(0,7);state.year=state.day.slice(0,4);}
    }
  }
  function initDedicatedPilot(){
    const q=new URLSearchParams(location.search),id=q.get('pilot_id')||'';
    if(!/^[A-Za-z0-9_-]{1,64}$/.test(id)){
      $('vpf2-individual-heading').innerHTML='<div><h2>Selecione um piloto</h2><p>Abra a análise individual pelo ranking da Volar.</p></div>';
      $('vpf2-filterbar').hidden=true;$('vpf2-individual-body').innerHTML=note('O link não contém um identificador de piloto válido.');return;
    }
    readPageFilters(q);
    const lastYear=Math.max(Number(now.slice(0,4)),Number(state.year));
    $('vpf2-year').innerHTML=Array.from({length:lastYear-2019},(_,i)=>lastYear-i).map(y=>`<option value="${y}">${y}</option>`).join('');
    dedicatedPilot={id,name:null};
    loadDedicatedPilot();updatePilotIdentity();
    loadAvatars().catch(()=>{loadPilotHistoricalIdentity();});
  }
  async function copyPilotLink(){
    const out=$('vpf2-pilot-share-status');
    try{await navigator.clipboard.writeText(location.href);out.textContent='Link copiado!';}
    catch{out.textContent='Copie o endereço na barra do navegador para compartilhar.';}
    out.hidden=false;
  }
  const shortDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')?d.slice(8,10)+'/'+d.slice(5,7):'—';
  function pilotBucketLabels(item,granularity,withYear){
    if(granularity==='hour')return {short:String(item.hour).padStart(2,'0')+':00',full:`${asBRDate(item.start)} · ${String(item.hour).padStart(2,'0')}:00–${String(item.hour).padStart(2,'0')}:59`};
    const range=item.start===item.end?asBRDate(item.start):`${asBRDate(item.start)} a ${asBRDate(item.end)}`;
    if(granularity==='month'){
      const month=months[Number(String(item.key).slice(5,7))-1]||'';
      return {short:month.slice(0,3).toUpperCase()+(withYear?'/'+String(item.key).slice(2,4):''),full:titleMonth(String(item.key))+' · '+range};
    }
    if(granularity==='week')return {short:shortDate(item.start),full:range};
    return {short:shortDate(item.start),full:range};
  }
  // V2.12.3 — Distâncias reais por bucket via API JÁ PUBLICADA /pilot/aircraft.
  // Operação somente leitura, sob demanda; preserva os gráficos de horas/voos.
  const INDIVIDUAL_AIRCRAFT_API=API+'/pilot/aircraft';
  const distanceDetailCache=new Map();
  const pilotBrazilTime=new Intl.DateTimeFormat('en-US',{
    timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'
  });
  function pilotFlightBrazilTime(value){
    let input=String(value||'').trim();
    if(!input)return null;
    // Campo UTC do D1: normalize também strings sem designador explícito.
    if(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(input))input=input.replace(' ','T')+'Z';
    const stamp=Date.parse(input);
    if(!Number.isFinite(stamp))return null;
    const parts=pilotBrazilTime.formatToParts(new Date(stamp));
    const part=k=>parts.find(x=>x.type===k)?.value;
    const year=part('year'),month=part('month'),day=part('day'),hour=Number(part('hour'));
    if(!year||!month||!day||!Number.isInteger(hour))return null;
    return {date:`${year}-${month}-${day}`,month:`${year}-${month}`,hour};
  }
  function pilotBucketForFlight(buckets,granularity,when){
    if(!when)return null;
    if(granularity==='hour')return buckets.find(b=>b.start===when.date&&Number(b.hour)===when.hour)||null;
    if(granularity==='day')return buckets.find(b=>String(b.key)===when.date)||null;
    if(granularity==='month')return buckets.find(b=>String(b.key)===when.month)||null;
    if(granularity==='week')return buckets.find(b=>when.date>=b.start&&when.date<=b.end)||null;
    return null;
  }
  function pilotKnownDistance(value){
    if(value===null||value===undefined||value===''||!Number.isFinite(Number(value))||Number(value)<0)return null;
    return Number(value);
  }
  function pilotAircraftFilters(d,model,page){
    const p=filterParams(d.context);
    p.set('pilot_id',String(d.p.id));p.set('model',model);
    p.set('view','rows');p.set('page_size','100');p.set('page',String(page));
    return p;
  }
  async function pilotFetchAircraftModel(d,model,signal){
    const flights=[];
    for(let page=1;page<=1000;page++){
      const url=INDIVIDUAL_AIRCRAFT_API+'?'+pilotAircraftFilters(d,model,page);
      const timeout=AbortSignal.timeout(28000);
      const r=await fetch(url,{signal:AbortSignal.any([signal,timeout]),cache:'no-store',headers:{accept:'application/json'}});
      if(!r.ok)throw Error(`Consulta de voos de ${model} indisponível (HTTP ${r.status}).`);
      const data=await r.json();
      if(data.pilot_id!==String(d.p.id)||data.model!==model||data.scope!==d.context.scope||data.range?.period!==d.context.period||!Array.isArray(data.rows))
        throw Error(`Resposta do histórico de ${model} incompatível.`);
      flights.push(...data.rows);
      const total=Number(data.total),pages=Number(data.pages);
      if(!Number.isInteger(total)||total<0||!Number.isInteger(pages)||pages<1)
        throw Error('Paginação do histórico de aeronaves incompleta.');
      if(page>=pages||flights.length>=total)return flights;
      if(data.rows.length===0)throw Error('Uma página de voos veio vazia antes do fim do histórico.');
    }
    throw Error('O histórico excedeu o limite de páginas por consulta.');
  }
  function pilotAggregateDistances(d,flights){
    const series=d.data.series,byBucket=new Map(series.map(b=>[String(b.key),{count:0,known:0,missing:0,total:0}]));
    let unassigned=0,duplicate=0;
    const seen=new Set();
    for(const row of flights){
      // Não deduplicar com dados de voo incompletos: só IDs de fato únicos.
      const rawId=row.id??row.flight_id;
      if(rawId!==null&&rawId!==undefined&&String(rawId)!==''){
        const ident=String(rawId);
        if(seen.has(ident)){duplicate++;continue;}
        seen.add(ident);
      }
      const b=pilotBucketForFlight(series,d.data.granularity,pilotFlightBrazilTime(row.departure_at));
      if(!b){unassigned++;continue;}
      const slot=byBucket.get(String(b.key));
      slot.count++;
      const value=pilotKnownDistance(row.distance_nm);
      if(value===null)slot.missing++;
      else{slot.known++;slot.total+=value;}
    }
    let partial=unassigned>0;
    for(const b of series){
      const slot=byBucket.get(String(b.key));
      if(slot.known>0||n(b.flights)===0)b.distance_nm=slot.total;
      else delete b.distance_nm;
      b.distance_partial=slot.missing>0||slot.count!==n(b.flights);
      if(b.distance_partial)partial=true;
    }
    const summary=pilotKnownDistance(d.data.summary?.distance_nm);
    const known=series.reduce((sum,b)=>sum+(pilotKnownDistance(b.distance_nm)??0),0);
    if(summary!==null&&Math.abs(known-summary)>Math.max(.5,summary*.00001))partial=true;
    return {partial,known,summary,unassigned,duplicate,rows:flights.length};
  }
  function ensureIndividualDistance(d){
    if(!d?.data||d.distanceStatus==='loading'||d.distanceStatus==='ready')return;
    if(d.data.series.every(b=>n(b.flights)===0||pilotBucketDistance(b)!==null)){
      d.distanceStatus='ready';d.distanceCoverage={partial:false};return;
    }
    const cacheKey=individualURL(d.p.id,d.context);
    const memo=distanceDetailCache.get(cacheKey);
    if(memo&&Date.now()-memo.time<120000){
      const byKey=new Map(memo.buckets.map(b=>[b.key,b]));
      for(const bucket of d.data.series){
        const item=byKey.get(String(bucket.key));if(!item)continue;
        if(item.distance_nm===null)delete bucket.distance_nm;
        else bucket.distance_nm=item.distance_nm;
        bucket.distance_partial=item.partial;
      }
      d.distanceStatus='ready';d.distanceCoverage=memo.coverage;
      return;
    }
    d.distanceStatus='loading';d.distanceError='';
    const ctl=new AbortController();d.distanceController=ctl;
    const models=[...new Set((d.data.aircraft||[]).map(x=>String(x.model||'').toUpperCase()).filter(x=>/^[A-Z0-9]{1,8}$/.test(x)))];
    (async()=>{
      if(!models.length&&n(d.data.summary?.flights)>0)throw Error('Não há código de aeronave no histórico para consultar distâncias.');
      const rows=[];
      let cursor=0;
      async function worker(){
        while(cursor<models.length){
          const model=models[cursor++];
          const result=await pilotFetchAircraftModel(d,model,ctl.signal);
          rows.push(...result);
        }
      }
      await Promise.all(Array.from({length:Math.min(3,models.length)},worker));
      if(ctl.signal.aborted||individual!==d)return;
      const coverage=pilotAggregateDistances(d,rows);
      const buckets=d.data.series.map(b=>({key:String(b.key),distance_nm:pilotBucketDistance(b),partial:!!b.distance_partial}));
      distanceDetailCache.set(cacheKey,{time:Date.now(),buckets,coverage});
      if(distanceDetailCache.size>15)distanceDetailCache.delete(distanceDetailCache.keys().next().value);
      d.distanceCoverage=coverage;d.distanceStatus='ready';
      refreshIndividualChart();
    })().catch(error=>{
      if(ctl.signal.aborted||individual!==d)return;
      d.distanceStatus='error';d.distanceError=error?.message||'Consulta detalhada indisponível.';
      refreshIndividualChart();
    });
  }
  // V2.12.3 — Gráficos de horas/voos continuam na série da API individual.
  // Distância por intervalo vem dos voos já fornecidos pela /pilot/aircraft.
  // Não distribuir artificialmente summary.distance_nm entre datas.
  function pilotBucketDistance(b){
    for(const key of ['distance_nm','distance']){
      const value=b?.[key];
      if(value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0)
        return Number(value);
    }
    return null;
  }
  const pilotDistanceLabel=b=>{
    const d=pilotBucketDistance(b);
    return d===null?'Distância não informada neste intervalo':`${num(d,1)} NM`;
  };
  function pilotChartScales(visible){
    const max=fn=>Math.max(0,...visible.map(b=>Math.max(0,n(fn(b)))));
    const distance=max(b=>pilotBucketDistance(b));
    const step=distance>=400?100:distance>=40?10:distance>=4?1:.25;
    return {
      flights:Math.max(4,Math.ceil(max(b=>b.flights)/4)*4),
      hours:Math.max(60,Math.ceil(max(b=>b.minutes)/60)*60),
      distance:Math.max(step*4,Math.ceil(distance/(step*4))*step*4)
    };
  }
  function pilotCombinedChart(d,visible,groups){
    const scales=pilotChartScales(visible),granularity=d.data.granularity;
    const totalFlights=visible.reduce((a,b)=>a+n(b.flights),0);
    const totalMinutes=visible.reduce((a,b)=>a+n(b.minutes),0);
    const distanceBuckets=visible.filter(b=>pilotBucketDistance(b)!==null);
    const distanceComplete=visible.every(b=>n(b.flights)===0||(pilotBucketDistance(b)!==null&&!b.distance_partial))&&!d.distanceCoverage?.partial;
    const knownDistance=distanceBuckets.reduce((sum,b)=>sum+pilotBucketDistance(b),0);
    const overviewDistance=d.year==='all'&&d.data?.summary?.distance_nm!=null?n(d.data.summary.distance_nm):null;
    const distanceTotal=distanceComplete?`${num(knownDistance,1)} NM`:overviewDistance!==null?`${num(overviewDistance,1)} NM`:'—';
    const totals=[
      ['flights','Voos',fmtInt.format(totalFlights)+' voos',fmtInt.format(scales.flights)+' voos',''],
      ['hours','Horas',pilotDuration(totalMinutes),pilotDuration(scales.hours),''],
      ['distance','Distância',distanceTotal,`${num(scales.distance,1)} NM`,distanceComplete?'':overviewDistance!==null?'Total geral da consulta; detalhe por intervalo indisponível.':'Detalhe por intervalo indisponível.']
    ].map(([key,label,total,scale,hint])=>`<div class="vpf2-ops-combo-total is-${key}"><div><i aria-hidden="true"></i><span>${label}</span></div><strong>${esc(total)}</strong><small class="vpf2-ops-combo-mobile-scale">Escala: 0–${esc(scale)}</small>${hint?`<small>${esc(hint)}</small>`:''}</div>`).join('');

    // Posições alinhadas com as barras já existentes; cada unidade tem escala própria.
    function pathFor(kind){
      let linked=false;
      return visible.map((b,i)=>{
        if(b.start>now&&n(b.flights)===0){linked=false;return '';}
        const v=kind==='hours'?Math.max(0,n(b.minutes)):pilotBucketDistance(b);
        if(v===null){linked=false;return '';}
        const command=linked?'L':'M';linked=true;
        return command+((i+.5)*100).toFixed(2)+' '+(1000*(1-Math.min(1,v/scales[kind]))).toFixed(2);
      }).filter(Boolean).join(' ');
    }
    const paths=['hours','distance'].map(key=>({key,path:pathFor(key)})).filter(x=>x.path);
    const lineSvg=paths.map(({key,path})=>`<path class="vpf2-ops-combo-path-shadow is-${key}" d="${path}" vector-effect="non-scaling-stroke"/>`).join('')+
      paths.map(({key,path})=>`<path class="vpf2-ops-combo-path is-${key}" d="${path}" vector-effect="non-scaling-stroke"/>`).join('');
    const bars=visible.map(b=>{
      const flights=Math.max(0,n(b.flights)),labels=pilotBucketLabels(b,granularity,false);
      const future=b.start>now&&flights===0;
      const description=`${labels.full} · ${fmtInt.format(flights)} voos · ${pilotDuration(b.minutes)} · ${pilotDistanceLabel(b)}`;
      const points=['hours','distance'].map(key=>{
        const v=key==='hours'?Math.max(0,n(b.minutes)):pilotBucketDistance(b);
        if(v===null||future)return '';
        return `<span aria-hidden="true" class="vpf2-ops-combo-point is-${key}" style="--point-y:${(Math.min(1,v/scales[key])*100).toFixed(3)}%"></span>`;
      }).join('');
      return `<button type="button" data-pilot-bucket="${esc(b.key)}" class="vpf2-pilot-bar ${flights===0?'is-zero':''} ${future?'is-future':''}" aria-pressed="${d.bucket===b.key}" aria-label="${esc(description)}" title="${esc(description)}"><span class="vpf2-pilot-bar-track"><span class="vpf2-pilot-bar-fill" style="--bar-height:${(flights/scales.flights*100).toFixed(3)}%"></span>${points}</span><span class="vpf2-pilot-bar-label">${esc(labels.short)}</span></button>`;
    }).join('');
    const years=groups.some(g=>g.title)?`<div class="vpf2-ops-combo-years">${groups.map(g=>`<span style="grid-column:span ${g.items.length}">${esc(g.title)}</span>`).join('')}</div>`:'';
    const noteText=d.distanceStatus==='loading'?'Carregando as distâncias reais para completar a linha amarela…':
      d.distanceStatus==='error'?`Distâncias temporariamente indisponíveis: ${d.distanceError}`:
      distanceComplete?'Linhas de horas e distância em escalas independentes.':
      'Alguns voos estão sem distância detalhada; a linha mostra apenas valores reais identificados.';
    const caption=`<div class="vpf2-ops-combo-caption"><span>Escalas independentes por unidade. Compare a evolução, não a altura entre séries.</span><span>${esc(noteText)}</span></div>`;
    const chart=visible.length?`<div class="vpf2-pilot-barplot vpf2-ops-barplot vpf2-ops-combo-plot is-flights" aria-label="Gráfico combinado de voos, horas e distância"><div class="vpf2-ops-combo-left">${opsComboAxis('flights',scales.flights)}</div><div class="vpf2-pilot-chart-scroll vpf2-ops-combo-scroll"><div class="vpf2-ops-combo-inner" style="--bucket-count:${visible.length};min-width:${Math.max(240,visible.length*(granularity==='week'?58:36))}px"><div class="vpf2-ops-combo-columns">${bars}<svg class="vpf2-ops-combo-lines" viewBox="0 0 ${visible.length*100} 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">${lineSvg}</svg></div>${years}</div></div><div class="vpf2-ops-combo-right">${opsComboAxis('hours',scales.hours)}${opsComboAxis('distance',scales.distance)}</div></div>`:'<p class="vpf2-pilot-empty">Nenhum intervalo disponível.</p>';
    return `<div class="vpf2-ops-combo-totals">${totals}</div>`+chart+caption;
  }
  function individualChart(d){
    const data=d.data,monthly=data.granularity==='month',allYears=d.context.period==='all';
    const years=[...new Set(data.series.map(b=>b.year).filter(Boolean))];
    const visible=data.series.filter(b=>!allYears||d.year==='all'||b.year===d.year);
    const totalFlights=visible.reduce((a,b)=>a+n(b.flights),0),totalMinutes=visible.reduce((a,b)=>a+n(b.minutes),0);
    const distanceComplete=visible.every(b=>n(b.flights)===0||(pilotBucketDistance(b)!==null&&!b.distance_partial))&&!d.distanceCoverage?.partial;
    const knownDistance=visible.reduce((a,b)=>a+n(pilotBucketDistance(b)),0);
    const overviewDistance=d.year==='all'&&data.summary?.distance_nm!=null?n(data.summary.distance_nm):null;
    const mode=['hours','flights','distance','combined'].includes(d.chartMode)?d.chartMode:'hours';
    const value=b=>mode==='hours'?n(b.minutes):mode==='distance'?pilotBucketDistance(b)??0:n(b.flights);
    const peak=Math.max(0,...visible.map(value));
    const totalLabel=mode==='hours'?pilotDuration(totalMinutes):mode==='flights'?fmtInt.format(totalFlights)+' voos':
      mode==='distance'?(distanceComplete?`${num(knownDistance,1)} NM`:overviewDistance!==null?`${num(overviewDistance,1)} NM`:'—'):'';
    const scaleLabel=mode==='hours'?pilotDuration(peak):mode==='distance'?`${num(peak,1)} NM`:fmtInt.format(peak)+' voos';
    const selected=visible.find(b=>b.key===d.bucket)||null;
    const groups=[];
    for(const b of visible){
      const title=monthly&&allYears?b.year:'';
      if(!groups.length||groups.at(-1).title!==title)groups.push({title,items:[]});
      groups.at(-1).items.push(b);
    }
    const unit={hour:'Por hora · horário de Brasília',day:'Por dia · horário de Brasília',week:'Semanas de 7 dias a partir da data inicial',month:'Por mês · horário de Brasília'}[data.granularity]||'Período selecionado';
    const controls=`<div class="vpf2-pilot-chart-controls"><div class="vpf2-pilot-toggle" role="group" aria-label="Métrica do gráfico">${[['hours','Horas voadas'],['flights','Voos realizados'],['distance','Distância percorrida'],['combined','Mesclar gráficos']].map(([k,label])=>`<button type="button" data-pilot-chart-mode="${k}" aria-pressed="${mode===k}" class="${mode===k?'is-active':''}">${label}</button>`).join('')}</div>${allYears&&years.length>1?`<label>Ano <select id="vpf2-pilot-year"><option value="all"${d.year==='all'?' selected':''}>Todos os anos</option>${years.map(y=>`<option value="${esc(y)}"${d.year===y?' selected':''}>${esc(y)}</option>`).join('')}</select></label>`:''}</div>`;
    let chart;
    if(mode==='combined'){
      chart=pilotCombinedChart(d,visible,groups);
    }else if(mode==='distance'&&d.distanceStatus==='loading'){
      chart='<div class="vpf2-pilot-state" role="status"><span class="vpf2-pilot-spinner" aria-hidden="true"></span> Consultando as distâncias reais dos voos…</div>';
    }else if(mode==='distance'&&d.distanceStatus==='error'){
      chart=`<p class="vpf2-pilot-empty">Não foi possível consultar as distâncias individuais: ${esc(d.distanceError)}. As métricas de horas e voos continuam disponíveis.</p>`;
    }else if(mode==='distance'&&!visible.some(b=>pilotBucketDistance(b)!==null)){
      chart='<p class="vpf2-pilot-empty">Não há distâncias individuais disponíveis para estes filtros.</p>';
    }else{
      chart=visible.length?`<div class="vpf2-pilot-barplot ${mode==='flights'?'is-flights':mode==='distance'?'vpf2-ops-barplot is-distance':''}" aria-label="Gráfico de ${mode==='hours'?'horas':mode==='distance'?'distância percorrida':'voos'}"><div class="vpf2-pilot-bar-axis" aria-hidden="true"><span>${esc(scaleLabel)}</span><span>0</span></div><div class="vpf2-pilot-chart-scroll"><div class="vpf2-pilot-chart-groups">${groups.map(group=>`<div class="vpf2-pilot-chart-group" style="flex-basis:${Math.max(42,group.items.length*(data.granularity==='week'?56:38))}px;flex-grow:${group.items.length}"><div class="vpf2-pilot-chart-columns">${group.items.map(b=>{
        const v=value(b),pct=peak>0?Math.max(0,v)/peak*100:0,labels=pilotBucketLabels(b,data.granularity,monthly&&!group.title&&allYears);
        const description=`${labels.full} · ${fmtInt.format(n(b.flights))} voos · ${pilotDuration(b.minutes)}${pilotBucketDistance(b)!==null?' · '+pilotDistanceLabel(b):''}`;
        return `<button type="button" data-pilot-bucket="${esc(b.key)}" class="vpf2-pilot-bar ${v===0?'is-zero':''}" aria-pressed="${selected?.key===b.key}" aria-label="${esc(description)}" title="${esc(description)}"><span class="vpf2-pilot-bar-track"><span class="vpf2-pilot-bar-fill" style="--bar-height:${pct.toFixed(3)}%"></span></span><span class="vpf2-pilot-bar-label">${esc(labels.short)}</span></button>`;
      }).join('')}</div>${group.title?`<div class="vpf2-pilot-chart-group-year">${esc(group.title)}</div>`:''}</div>`).join('')}</div></div></div>`:'<p class="vpf2-pilot-empty">Nenhum intervalo disponível.</p>';
    }
    const detail=selected?`<strong>${esc(pilotBucketLabels(selected,data.granularity,false).full)}</strong><span>${esc(fmtInt.format(n(selected.flights)))} voos</span><span>${esc(pilotDuration(selected.minutes))}</span><span>${esc(pilotDistanceLabel(selected))}${selected.distance_partial?' (parcial)':''}</span>`:'<span>Selecione um intervalo para consultar voos, horas e distância percorrida.</span>';
    const total=mode==='combined'?'':`<div class="vpf2-pilot-chart-total"><strong>${esc(totalLabel)}</strong><span>${esc(d.year==='all'?'No intervalo exibido':d.year)}${mode==='distance'&&!distanceComplete?' · Total do período; detalhamento em carregamento ou parcial':''}</span></div>`;
    return `<div class="vpf2-pilot-section-head"><div><h3>${ico('chart-column')} Evolução operacional</h3><p>${esc(unit)}${allYears&&d.year!=='all'?' · '+esc(d.year):''}</p></div>${controls}</div>${total}${chart}<div class="vpf2-pilot-bucket-info" role="status">${detail}</div>`;
  }
  // V2.11.5 — CTA visível por modelo, com links nativos e filtros preservados.
  function individualBars(items,kind,expanded){
    const list=expanded?items:items.slice(0,10);
    const route=kind==='routes',heading=route?'Rotas mais voadas':'Aeronaves mais utilizadas';
    const name=x=>route?`${x.origin} → ${x.destination}`:x.model;
    const max=Math.max(1,...items.map(x=>n(x.flights)));
    const canDrill=!route&&dedicated&&individual?.p?.id;
    const rows=list.map(x=>{
      const content=`<strong translate="no">${esc(name(x))}</strong><div class="vpf2-pilot-rail-track"><span style="width:${(Math.max(0,n(x.flights))/max*100).toFixed(2)}%"></span></div><span class="vpf2-pilot-rail-value">${fmtInt.format(n(x.flights))} ${n(x.flights)===1?'voo':'voos'}</span>`;
      const title=esc(name(x)+' · '+pilotDuration(x.minutes));
      if(canDrill&&/^[A-Z0-9]{1,8}$/.test(String(x.model||''))){
        const q=filterParams(individual.context);q.set('pilot_id',individual.p.id);q.set('model',x.model);
        return `<a class="vpf2-pilot-rail-row vpf2-aircraft-drilldown" href="volar_pilot_aircraft_intelligence.html?${esc(q.toString())}" title="Explorar voos de ${esc(x.model)}" aria-label="Ver rotas e histórico de ${esc(x.model)}, ${fmtInt.format(n(x.flights))} ${n(x.flights)===1?'voo':'voos'}">${content}<span class="vpf2-aircraft-cta" aria-hidden="true"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i><span>Ver rotas</span><i class="fa-solid fa-chevron-right vpf2-aircraft-cta-arrow" aria-hidden="true"></i></span></a>`;
      }
      return `<div class="vpf2-pilot-rail-row" title="${title}">${content}</div>`;
    }).join('');
    return `<div class="vpf2-pilot-section-head"><div><h3>${ico(route?'route':'plane')} ${heading}</h3><p>${route?'Por sentido da rota (origem → destino)':'Por modelo ICAO'} · ordenado por voos${canDrill?' · Explore as rotas e o histórico de cada aeronave':''}</p></div>${items.length>10?`<button type="button" class="vpf2-pilot-action" data-pilot-expand="${kind}" aria-expanded="${expanded}">${expanded?'Mostrar top 10':`Ver todas (${items.length})`}</button>`:''}</div>${list.length?`<div class="vpf2-pilot-rail">${rows}</div>`:'<p class="vpf2-pilot-empty">Nenhum registro disponível para este indicador.</p>'}`;
  }
  function individualAirports(data){
    const rows=Array.isArray(data.airports)?data.airports:null;
    const title=`<h3>${ico('location-dot')} Top 3 Most Active Airports</h3><p>Aeroportos com mais movimentos no período</p>`;
    if(!rows)return `<article class="vpf2-pilot-highlight vpf2-pilot-airports">${title}<small>Disponível após atualizar o Worker V1.4.6.</small></article>`;
    if(!rows.length)return `<article class="vpf2-pilot-highlight vpf2-pilot-airports">${title}<small>Nenhum movimento com aeroporto identificado.</small></article>`;
    const peak=Math.max(1,...rows.map(x=>n(x.movements)));
    const list=rows.map(x=>{
      const departures=Math.max(0,n(x.departures)),arrivals=Math.max(0,n(x.arrivals));
      const counts=`${fmtInt.format(departures)} ${departures===1?'decolagem':'decolagens'} · ${fmtInt.format(arrivals)} ${arrivals===1?'chegada':'chegadas'}`;
      return `<li class="vpf2-airport-row"><div class="vpf2-airport-line"><span class="vpf2-airport-position is-place-${n(x.position)}">${fmtInt.format(n(x.position))}º</span><strong>${esc(x.icao)}</strong><b>${fmtInt.format(n(x.movements))} mov.</b></div>${x.name?`<span class="vpf2-airport-name">${esc(x.name)}</span>`:''}<div class="vpf2-airport-track" aria-hidden="true"><span class="vpf2-airport-dep" style="width:${(departures/peak*100).toFixed(3)}%"></span><span class="vpf2-airport-arr" style="width:${(arrivals/peak*100).toFixed(3)}%"></span></div><small class="vpf2-airport-counts">${esc(counts)}</small></li>`;
    }).join('');
    return `<article class="vpf2-pilot-highlight vpf2-pilot-airports">${title}<ul class="vpf2-airport-list">${list}</ul><div class="vpf2-airport-legend"><span><i class="vpf2-airport-dep"></i> Decolagens</span><span><i class="vpf2-airport-arr"></i> Chegadas confirmadas</span></div>${new Set(rows.map(x=>x.position)).size<rows.length?'<small>Empates compartilham a posição.</small>':''}</article>`;
  }
  function individualHighlights(data){
    const x=data.longestFlight,top=data.aircraft[0],favorites=top?data.aircraft.filter(a=>n(a.flights)===n(top.flights)):[];
    const metadata=x?[x.airline&&x.flight_number?`${x.airline}${x.flight_number}`:x.flight_number, dateBR(x.dep_time_utc),x.model,pilotDuration(x.minutes)].filter(Boolean).join(' · '):'';
    return `<div class="vpf2-pilot-highlights"><article class="vpf2-pilot-highlight"><h3>${ico('globe')} Longest Flight</h3><p>Voo de maior distância</p>${x?`<strong>${esc(num(x.distance_nm,1))} NM</strong><b>${esc(x.origin||'—')} → ${esc(x.destination||'—')}</b><small>${esc(metadata)}</small>`:'<strong>—</strong><small>Sem distância positiva registrada neste período.</small>'}</article><article class="vpf2-pilot-highlight"><h3>${ico('plane')} Favorite Aircraft</h3><p>Aeronave mais utilizada${favorites.length>1?' · empate':''}</p>${top?`<strong>${esc(favorites.map(a=>a.model).join(' · '))}</strong><b>${fmtInt.format(n(top.flights))} voos${favorites.length>1?' por modelo':''}</b><small>${favorites.length===1?esc(pilotDuration(top.minutes)):'Horas por modelo no gráfico de aeronaves.'}</small>`:'<strong>—</strong><small>Nenhum modelo ICAO identificado neste período.</small>'}</article>${individualAirports(data)}</div>`;
  }
  function renderPilotBody(){
    const d=individual;if(!d?.data)return;
    const data=d.data,s=data.summary;
    const stats=detailGrid([
      metricCard('Voos realizados',fmtInt.format(n(s.flights)),'Decolagem registrada'),
      metricCard('Horas voadas',pilotDuration(s.minutes),'Duração registrada'),
      metricCard('Distância percorrida',`${num(n(s.distance_nm),1)} NM`,'Distância registrada'),
      metricCard('Rating médio',s.rating==null?'—':num(s.rating,2),`${fmtInt.format(n(s.rating_count))} voos avaliados`)
    ]);
    $('vpf2-individual-body').innerHTML=stats+(n(s.flights)?'':note('Nenhum voo elegível neste intervalo.'))+
      `<section class="vpf2-pilot-section" id="vpf2-pilot-chart">${individualChart(d)}</section>${individualHighlights(data)}<div class="vpf2-pilot-analysis-grid"><section class="vpf2-pilot-section" id="vpf2-pilot-routes">${individualBars(data.routes,'routes',d.allRoutes)}</section><section class="vpf2-pilot-section" id="vpf2-pilot-aircraft">${individualBars(data.aircraft,'aircraft',d.allAircraft)}</section></div><p class="vpf2-pilot-footer">Voos encerrados, não excluídos e com decolagem registrada. Rotas e aeronaves sem código informado não aparecem nos respectivos gráficos. Fonte: histórico D1.</p>`;
  }
  function refreshIndividualChart(focusAttr,focusValue){
    if(!individual?.data)return;
    const el=$('vpf2-pilot-chart');if(!el)return;
    const scroll=el.querySelector('.vpf2-pilot-chart-scroll')?.scrollLeft||0;
    el.innerHTML=individualChart(individual);
    const scroller=el.querySelector('.vpf2-pilot-chart-scroll');if(scroller)scroller.scrollLeft=scroll;
    if(focusAttr)Array.from(el.querySelectorAll(`[${focusAttr}]`)).find(x=>x.getAttribute(focusAttr)===focusValue)?.focus({preventScroll:true});
  }
  function toggleIndividualList(kind){
    if(!individual?.data||!['routes','aircraft'].includes(kind))return;
    const prop=kind==='routes'?'allRoutes':'allAircraft';individual[prop]=!individual[prop];
    const el=$('vpf2-pilot-'+kind);if(el){el.innerHTML=individualBars(individual.data[kind],kind,individual[prop]);el.querySelector('[data-pilot-expand]')?.focus({preventScroll:true});}
  }
  // V2.10 — Landing Leaderboard. API dedicada, posição global por filtro de
  // companhia/período, busca e paginação no D1. Não consulta NewSky.
  const landingView={page:1,search:'',status:'all',controller:null,timer:null,data:null,cache:new Map()};
  const landingStatuses={all:'Todas as avaliações',excellent:'Excelência',penalty:'Com penalidades',unverified:'Não verificado'};
  const landingValue=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
  const landingFpmFormat=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3});
  const flightFpm=v=>landingValue(v)===null?'—':`−${landingFpmFormat.format(Math.abs(Number(v)))} FPM`;
  const landingG=v=>landingValue(v)===null?'—':`${num(v,2)} G`;
  const flightCode=x=>{
    const c=String(x.airline||''),f=String(x.flight_number||'').trim();
    return f?(f.toUpperCase().startsWith(c)?f:c+f):c+' —';
  };
  const landingTranslation=[
    [/^(great touchdown|ótimo toque)\b/i,'Ótimo toque'],[/^good touchdown\b/i,'Bom toque'],[/^average touchdown\b/i,'Toque médio'],
    [/^excellent touchdown\b/i,'Excelente toque'],[/^perfect touchdown\b/i,'Toque perfeito'],
    [/^normal touchdown\b/i,'Toque normal'],[/^acceptable touchdown\b/i,'Toque aceitável'],
    [/^uncomfortable touchdown\b/i,'Toque desconfortável'],[/^very hard touchdown\b/i,'Toque muito duro'],
    [/^hard touchdown\b/i,'Toque duro'],[/^firm touchdown\b/i,'Toque firme'],[/^soft touchdown\b/i,'Toque suave'],
    [/^dangerous touchdown\b/i,'Toque perigoso'],[/^(poor|bad) touchdown\b/i,'Toque ruim'],
    [/^crash/i,'Acidente'],[/long landing|pouso longo/i,'Pouso longo'],[/short landing|pouso curto/i,'Pouso curto'],
    [/off.centerline|centerline deviation|desvio do eixo/i,'Desvio do eixo'],[/bounce|bounced|ressalto/i,'Toque com ressalto'],
    [/unstable approach|aproximação instável/i,'Aproximação instável']
  ];
  const cleanLanding=s=>String(s??'').replace(/<br\s*\/?>/gi,' · ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
  function landingLabel(raw){const text=cleanLanding(raw);return landingTranslation.find(([re])=>re.test(text))?.[1]||text;}
  function landingAssessment(x){
    const raw=Array.isArray(x.issues)?x.issues.filter(v=>typeof v==='string'&&v.trim()):[];
    let quality=landingLabel(x.quality)||'Avaliação indisponível';
    // Recuperar a tradução do título original quando consta das ocorrências.
    // Sem um título registrado, não inferir avaliação do NewSky por FPM/G.
    if(['Avaliação indisponível','Avaliação não classificada'].includes(quality)){
      const touch=raw.find(t=>/^(great|good|average|excellent|perfect|normal|acceptable|uncomfortable|very hard|hard|firm|soft|dangerous|poor|bad) touchdown\b/i.test(cleanLanding(t)));
      if(touch)quality=landingLabel(touch);
    }
    const issues=[...new Set(raw.map(landingLabel).filter(t=>t&&t!==quality))];
    const status=Object.hasOwn(landingStatuses,x.status)&&x.status!=='all'?x.status:'unverified';
    const penalty=landingValue(x.penalties);
    const statusLabel=landingStatuses[status];
    const secondary=issues.length?issues.join(' · '):status==='penalty'?(penalty===null?'Com penalidades':`${fmtInt.format(penalty)} ${penalty===1?'penalidade registrada':'penalidades registradas'}`):status==='unverified'?'Não verificado':'';
    return {quality,issues,raw,status,statusLabel,secondary,penalty};
  }
  function landingAircraft(x){
    const name=String(x.aircraft_name||'').trim(),registration=String(x.aircraft_registration||'').trim();
    return name?(registration&&!name.toUpperCase().includes(registration.toUpperCase())?registration+' - '+name:name):[registration,x.aircraft_icao].filter(Boolean).join(' - ')||'Aeronave não informada';
  }
  const landingRankBadge=pos=>`<span class="vpf2-landing-position ${pos===1?'is-gold':pos===2?'is-silver':pos===3?'is-bronze':''}">${fmtInt.format(pos)}º</span>`;
  function landingRows(data){
    const rows=data.rows||[];
    const cols=['Pos.','Voo / companhia','Piloto','Rota / data','FPM','G-Force','Rating','Avaliação do pouso','Dist. toque'];
    return `<div class="vpf2-table-wrap vpf2-landing-table-wrap"><table class="vpf2-landing-table"><colgroup>${cols.map(()=>'<col>').join('')}</colgroup><thead><tr>${cols.map(t=>`<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(x=>{
      const a=landingAssessment(x),code=flightCode(x),aircraft=landingAircraft(x),route=`${x.origin||'—'} → ${x.destination||'—'}`,day=dateBR(x.departure_at)||'—';
      const full=[a.quality,a.secondary,a.statusLabel,a.penalty===null?'Quantidade de penalidades não informada':`${fmtInt.format(a.penalty)} penalidade(s) identificada(s)`].filter(Boolean).join(' · ');
      return `<tr><td>${landingRankBadge(x.position)}</td><td><div class="vpf2-landing-flight-line"><strong title="${esc(code)}">${esc(code)}</strong><span class="vpf2-landing-company ${x.airline==='VAX'?'is-vax':'is-vvx'}">${esc(x.airline)}</span></div><small class="vpf2-landing-ellipsis" title="${esc(aircraft)}">${esc(aircraft)}</small></td><td><div class="vpf2-landing-pilot">${avatar({id:x.pilot_id||'',name:x.pilot_name})}<span class="vpf2-landing-ellipsis" title="${esc(x.pilot_name||'Piloto não informado')}">${esc(x.pilot_name||'Piloto não informado')}</span></div></td><td><span class="vpf2-landing-ellipsis" title="${esc(route)}">${esc(route)}</span><small class="vpf2-landing-ellipsis">${esc(day)}</small></td><td>${esc(flightFpm(x.fpm))}</td><td>${esc(landingG(x.g))}</td><td>${landingValue(x.rating)===null?'—':esc(num(x.rating,2))}</td><td><button type="button" class="vpf2-landing-assessment is-${a.status}" data-landing-detail="${esc(x.id)}" title="${esc(full)}" aria-label="${esc('Ver avaliação de '+code+': '+full)}"><span class="vpf2-landing-ellipsis">${esc(a.quality)}</span>${a.secondary?`<small class="vpf2-landing-ellipsis">${esc(a.secondary)}</small>`:''}</button></td><td>${landingValue(x.threshold_distance_m)===null?'—':`${fmtInt.format(x.threshold_distance_m)} m`}</td></tr>`;
    }).join(''):`<tr><td colspan="${cols.length}" class="vpf2-landing-empty">Nenhum pouso com FPM válido para os filtros selecionados.</td></tr>`}</tbody></table></div>`;
  }
  function landingPages(data){
    const page=data.page,pages=data.pages,from=data.total?(page-1)*data.page_size+1:0,to=Math.min(page*data.page_size,data.total);
    const wanted=[...new Set([1,page-1,page,page+1,pages].filter(x=>x>=1&&x<=pages))].sort((a,b)=>a-b);
    let last=0;
    const buttons=wanted.map(p=>{const dots=p-last>1?'<span class="vpf2-rank-page-ellipsis" aria-hidden="true">…</span>':'';last=p;return dots+`<button type="button" class="vpf2-rank-page-btn ${p===page?'is-active':''}" data-landing-page="${p}" ${p===page?'aria-current="page"':''} aria-label="Página ${p}">${p}</button>`;}).join('');
    return `<div class="vpf2-rank-pagination"><span role="status" class="vpf2-rank-page-info">Exibindo ${from}–${to} de ${fmtInt.format(data.total)} pousos${data.total!==n(data.summary.ranked)?` · ${fmtInt.format(n(data.summary.ranked))} classificados no período`:''}</span>${pages>1?`<nav class="vpf2-rank-pages" aria-label="Páginas do ranking de pousos"><button type="button" class="vpf2-rank-page-btn" data-landing-page="${page-1}" aria-label="Página anterior"${page===1?' disabled':''}>${ico('chevron-left')}</button>${buttons}<button type="button" class="vpf2-rank-page-btn" data-landing-page="${page+1}" aria-label="Próxima página"${page===pages?' disabled':''}>${ico('chevron-right')}</button></nav>`:''}</div>`;
  }
  function landingsModule(){
    return `<div id="vpf2-landing-summary"></div><section class="vpf2-detail-panel vpf2-landing-panel"><div class="vpf2-landing-head"><div><h3>${ico('trophy')} Landing Leaderboard</h3><p>Classificação por voo · menor módulo do FPM</p></div><span class="vpf2-landing-context">${esc(companyLabel())} · ${esc(periodCaption())}</span></div><div class="vpf2-landing-controls"><label class="vpf2-landing-search-label">${ico('magnifying-glass')}<input id="vpf2-landing-search" type="search" maxlength="120" autocomplete="off" placeholder="Buscar piloto, voo, aeronave ou aeroporto" value="${esc(landingView.search)}" aria-label="Buscar pousos"></label><label for="vpf2-landing-status">Avaliação<select id="vpf2-landing-status">${Object.entries(landingStatuses).map(([key,label])=>`<option value="${key}"${landingView.status===key?' selected':''}>${esc(label)}</option>`).join('')}</select></label></div><div id="vpf2-landing-results" aria-busy="true"><div class="vpf2-pilot-state" role="status"><span class="vpf2-pilot-spinner"></span> Consultando o ranking de pousos no D1…</div></div><p class="vpf2-landing-footnote">Posições mantidas na busca e nos filtros de avaliação. Desempates: G-Force mais próxima de 1,0 G e menor número de penalidades de pouso registradas. O D1 não guarda a quantidade de penalidades gerais; igualdade nos critérios disponíveis compartilha a posição.</p><dialog id="vpf2-landing-dialog" class="vpf2-landing-dialog" aria-labelledby="vpf2-landing-dialog-title"><div id="vpf2-landing-dialog-body"></div><button type="button" class="vpf2-pilot-action" id="vpf2-landing-dialog-close">Fechar</button></dialog></section>`;
  }
  function landingSummary(data){
    const a=data.summary;
    return `<div class="vpf2-detail-grid vpf2-landing-kpis">${[
      metricCard('Pousos classificados',fmtInt.format(n(a.ranked)),`${fmtInt.format(n(a.analyzed))} com métricas · ${pct(a.analyzed,a.flights)} dos voos realizados`),
      metricCard('FPM médio',flightFpm(a.avg_fpm),'Média do módulo do FPM válido'),
      metricCard('G-Force média',landingG(a.avg_g),`${fmtInt.format(n(a.with_g))} medições de força G`),
      metricCard('Pousos de excelência',fmtInt.format(n(a.excellent)),`${pct(a.excellent,a.analyzed)} dos pousos analisados`)
    ].join('')}</div><p class="vpf2-landing-coverage">${fmtInt.format(n(a.penalized))} com penalidades · ${fmtInt.format(n(a.unverified))} não verificados · ${fmtInt.format(Math.max(0,n(a.analyzed)-n(a.ranked)))} sem FPM válido (fora do ranking) · ${fmtInt.format(Math.max(0,n(a.flights)-n(a.analyzed)))} voos sem métricas.</p>`;
  }
  function cancelLandingRequest(){
    clearTimeout(landingView.timer);landingView.timer=null;
    landingView.controller?.abort();landingView.controller=null;
    landingView.data=null;
    const dialog=$('vpf2-landing-dialog');if(dialog?.open)dialog.close();
  }
  function renderLandingData(data){
    const results=$('vpf2-landing-results'),summary=$('vpf2-landing-summary');if(!results||!summary)return;
    landingView.data=data;landingView.page=data.page;
    summary.innerHTML=landingSummary(data);
    results.innerHTML=landingRows(data)+landingPages(data);
    results.setAttribute('aria-busy','false');enrichAvatars();
  }
  async function loadLandings(){
    if(state.topic!=='landings'||state.loading||state.error||!state.data)return;
    const result=$('vpf2-landing-results');if(!result)return;
    clearTimeout(landingView.timer);landingView.timer=null;
    landingView.controller?.abort();const controller=new AbortController();landingView.controller=controller;landingView.data=null;
    const query=filterParams(detailContext());query.set('page',String(landingView.page));query.set('status',landingView.status);
    if(landingView.search.trim())query.set('q',landingView.search.trim());
    const key=query.toString(),url=API+'/landings?'+key;
    const cached=landingView.cache.get(key);
    if(cached&&Date.now()-cached.time<60000){renderLandingData(cached.data);return;}
    result.setAttribute('aria-busy','true');
    result.innerHTML='<div class="vpf2-pilot-state" role="status"><span class="vpf2-pilot-spinner"></span> Consultando o ranking de pousos no D1…</div>';
    let timedOut=false;
    const timer=setTimeout(()=>{timedOut=true;controller.abort();},20000);
    try{
      const res=await fetch(url,{headers:{accept:'application/json'},cache:'no-store',signal:controller.signal});
      if(!res.ok)throw Error(res.status===401||res.status===404?'A consulta precisa do Worker V1.4.7. Confira a versão publicada.':`Consulta indisponível (HTTP ${res.status}).`);
      const data=await res.json();
      if(data?.scope!==state.scope||data.range?.period!==state.period||data.status!==landingView.status||data.search!==landingView.search.trim()||!Array.isArray(data.rows)||!data.summary||!Number.isInteger(data.page)||!Number.isInteger(data.pages)||data.page_size!==10)throw Error('Resposta incompleta do ranking.');
      if(landingView.controller!==controller||state.topic!=='landings')return;
      if(landingView.cache.size>=40)landingView.cache.delete(landingView.cache.keys().next().value);
      landingView.cache.set(key,{data,time:Date.now()});renderLandingData(data);
    }catch(e){
      if(landingView.controller!==controller||state.topic!=='landings'||(e?.name==='AbortError'&&!timedOut))return;
      result.innerHTML=`<div class="vpf2-pilot-state vpf2-pilot-error" role="status"><p>${esc(timedOut?'Tempo de consulta excedido.':e.message||'Consulta indisponível.')}</p><button type="button" class="vpf2-pilot-action" data-landing-retry>${ico('rotate-right')} Tentar novamente</button></div>`;
      result.setAttribute('aria-busy','false');
    }finally{clearTimeout(timer);}
  }
  function debounceLandingSearch(value){
    landingView.search=value;landingView.page=1;cancelLandingRequest();
    const result=$('vpf2-landing-results');if(result){result.setAttribute('aria-busy','true');result.innerHTML='<div class="vpf2-pilot-state" role="status">Pesquisando pousos…</div>';}
    landingView.timer=setTimeout(loadLandings,320);
  }
  function openLandingDetail(id){
    const row=landingView.data?.rows.find(x=>String(x.id)===String(id)),dialog=$('vpf2-landing-dialog');
    if(!row||!dialog)return;
    const a=landingAssessment(row);
    $('vpf2-landing-dialog-body').innerHTML=`<h3 id="vpf2-landing-dialog-title">${esc(flightCode(row))} · Avaliação do pouso</h3><p>${esc(row.pilot_name||'—')} · ${esc(row.origin||'—')} → ${esc(row.destination||'—')} · ${esc(dateBR(row.departure_at)||'—')}</p><p>${esc(landingAircraft(row))}</p><div class="vpf2-landing-detail-quality is-${a.status}"><strong>${esc(a.quality)}</strong><span>${esc(a.statusLabel)}</span></div><p>${esc(flightFpm(row.fpm))} · ${esc(landingG(row.g))} · Dist. toque: ${landingValue(row.threshold_distance_m)===null?'—':fmtInt.format(row.threshold_distance_m)+' m'}</p><h4>Ocorrências registradas${a.penalty===null?'':` · ${fmtInt.format(a.penalty)}`}</h4>${a.raw.length?`<ul>${a.raw.map(x=>`<li>${esc(landingLabel(x))}${landingLabel(x)!==cleanLanding(x)?`<small>${esc(cleanLanding(x))}</small>`:''}</li>`).join('')}</ul>`:'<p>Nenhum detalhe de ocorrência armazenado.</p>'}`;
    if(!dialog.open)dialog.showModal();
  }
  // V2.11 — operational behaviour only; no duplicated pilot, fleet or route rankings.
  const operationsView={data:null,controller:null,cache:new Map(),mode:'flights',year:'all',bucket:null};
  const opsMetrics={flights:{label:'Voos',key:'flights',format:v=>fmtInt.format(v)+' voos'},hours:{label:'Horas',key:'minutes',coverage:'with_minutes',format:pilotDuration},distance:{label:'Distância',key:'distance_nm',coverage:'with_distance',format:v=>num(v,1)+' NM'}};
  const opsWeekdays={'1':'Seg','2':'Ter','3':'Qua','4':'Qui','5':'Sex','6':'Sáb','0':'Dom'};
  const opsCount=(rows,key)=>n(rows.find(x=>x.key===key)?.flights);
  const opsNumber=v=>fmtInt.format(n(v));
  function opsKnown(value,count,format){return n(count)>0?format(n(value)):'—';}
  function opsRangeDetail(b,granularity){
    const minutes=opsKnown(b.minutes,b.with_minutes,pilotDuration),distance=opsKnown(b.distance_nm,b.with_distance,v=>num(v,1)+' NM');
    return `${pilotBucketLabels(b,granularity,false).full} · ${opsNumber(b.flights)} voos · ${minutes} · ${distance}`;
  }
  // Combined view: each series has its own unit and scale. Flight columns
  // share the exact grid with the data paths; future or unknown values break lines.
  function opsComboFuture(b,data){
    if(n(b.flights)>0)return false;
    if(b.start>data.today)return true;
    if(data.granularity==='hour'&&b.start===data.today){
      const local=new Date(Date.now()-3*3600000);
      return local.toISOString().slice(0,10)===data.today&&n(b.hour)>local.getUTCHours();
    }
    return false;
  }
  function opsComboValue(b,m,data){
    if(opsComboFuture(b,data))return null;
    if(n(b.flights)>0&&!n(b[m.coverage]))return null;
    return Math.max(0,n(b[m.key]));
  }
  function opsComboText(b,key,data){
    const m=opsMetrics[key],v=opsComboValue(b,m,data);
    return v===null?'—':m.format(v);
  }
  function opsComboScales(visible){
    const max=k=>Math.max(0,...visible.map(b=>Math.max(0,n(b[k]))));
    const dist=max('distance_nm'),step=dist>=400?100:dist>=40?10:1;
    return {flights:Math.max(4,Math.ceil(max('flights')/4)*4),hours:Math.max(60,Math.ceil(max('minutes')/60)*60),distance:Math.max(4,Math.ceil(dist/(step*4))*step*4)};
  }
  function opsComboPath(visible,m,scale,data){
    let connected=false;
    return visible.map((b,i)=>{
      const v=opsComboValue(b,m,data);
      if(v===null){connected=false;return '';}
      const command=connected?'L':'M';
      connected=true;
      return command+((i+.5)*100).toFixed(2)+' '+(1000*(1-Math.min(1,v/scale))).toFixed(2);
    }).filter(Boolean).join(' ');
  }
  function opsComboAxis(key,scale){
    const label={flights:'Voos',hours:'Horas (h)',distance:'Distância (NM)'}[key];
    const format=key==='hours'?v=>num(v/60,2).replace(/,00$/,'').replace(/(,\d)0$/,'$1'):v=>fmtInt.format(v);
    return `<div class="vpf2-ops-combo-axis is-${key}" aria-label="${label}, escala de zero a ${esc(format(scale))}"><span class="vpf2-ops-combo-axis-title">${label}</span><div class="vpf2-ops-combo-axis-ticks" aria-hidden="true">${[1,.75,.5,.25,0].map(f=>`<span>${esc(format(scale*f))}</span>`).join('')}</div></div>`;
  }
  function opsCombinedChart(data,visible,groups){
    const scales=opsComboScales(visible),view=operationsView;
    const flights=visible.reduce((a,b)=>a+n(b.flights),0);
    const series=['flights','hours','distance'].map(key=>{
      const m=opsMetrics[key],sum=visible.reduce((a,b)=>a+n(b[m.key]),0),coverage=m.coverage?visible.reduce((a,b)=>a+n(b[m.coverage]),0):null;
      const total=coverage!==null&&flights>0&&!coverage?'—':m.format(sum);
      const detail=coverage!==null&&coverage<flights?`${opsNumber(coverage)} de ${opsNumber(flights)} voos com medição`:'';
      return `<div class="vpf2-ops-combo-total is-${key}"><div><i aria-hidden="true"></i><span>${esc(m.label)}</span></div><strong>${esc(total)}</strong><small class="vpf2-ops-combo-mobile-scale">Escala: 0–${esc(m.format(scales[key]))}</small>${detail?`<small>${esc(detail)}</small>`:''}</div>`;
    }).join('');
    const lineData=['hours','distance'].map(key=>({key,path:opsComboPath(visible,opsMetrics[key],scales[key],data)})).filter(x=>x.path);
    // Paint both outlines first, so the lavender line remains visible
    // between the gold dashes when values coincide in normalized space.
    const paths=lineData.map(({key,path})=>`<path class="vpf2-ops-combo-path-shadow is-${key}" d="${path}" vector-effect="non-scaling-stroke"/>`).join('')+
      lineData.map(({key,path})=>`<path class="vpf2-ops-combo-path is-${key}" d="${path}" vector-effect="non-scaling-stroke"/>`).join('');
    const bars=visible.map((b)=>{
      const v=Math.max(0,n(b.flights)),labels=pilotBucketLabels(b,data.granularity,false),future=opsComboFuture(b,data);
      const label=`${labels.full} · ${opsMetrics.flights.format(v)} · ${opsComboText(b,'hours',data)} · ${opsComboText(b,'distance',data)}`+(future?' · Data futura':'')+(v>0&&(n(b.with_minutes)<v||n(b.with_distance)<v)?' · Medições ausentes':'');
      const points=['hours','distance'].map(key=>{
        const m=opsMetrics[key],y=opsComboValue(b,m,data);
        return y===null?'':`<span aria-hidden="true" class="vpf2-ops-combo-point is-${key}${v>0&&n(b[m.coverage])<v?' is-partial':''}" style="--point-y:${(Math.min(1,y/scales[key])*100).toFixed(3)}%"></span>`;
      }).join('');
      return `<button type="button" data-ops-bucket="${esc(b.key)}" class="vpf2-pilot-bar ${v===0?'is-zero':''} ${future?'is-future':''}" aria-pressed="${view.bucket===b.key}" aria-label="${esc(label)}" title="${esc(label)}"><span class="vpf2-pilot-bar-track"><span class="vpf2-pilot-bar-fill" style="--bar-height:${(v/scales.flights*100).toFixed(3)}%"></span>${points}</span><span class="vpf2-pilot-bar-label">${esc(labels.short)}</span></button>`;
    }).join('');
    const years=groups.some(g=>g.title)?`<div class="vpf2-ops-combo-years">${groups.map(g=>`<span style="grid-column:span ${g.items.length}">${esc(g.title)}</span>`).join('')}</div>`:'';
    const hint=`<div class="vpf2-ops-combo-caption"><span>Escalas independentes por unidade. Compare a evolução, não a altura entre séries.</span><span>Linhas interrompidas quando não há medição ou o intervalo é futuro.</span>${visible.some(b=>n(b.flights)>0&&['with_minutes','with_distance'].some(k=>n(b[k])>0&&n(b[k])<n(b.flights)))?'<span>Pontos vazados: medição parcial.</span>':''}</div>`;
    const plot=visible.length?`<div class="vpf2-pilot-barplot vpf2-ops-barplot vpf2-ops-combo-plot is-flights" aria-label="Gráfico combinado de voos, horas e distância"><div class="vpf2-ops-combo-left">${opsComboAxis('flights',scales.flights)}</div><div class="vpf2-pilot-chart-scroll vpf2-ops-combo-scroll"><div class="vpf2-ops-combo-inner" style="--bucket-count:${visible.length};min-width:${Math.max(240,visible.length*(data.granularity==='week'?58:36))}px"><div class="vpf2-ops-combo-columns">${bars}<svg class="vpf2-ops-combo-lines" viewBox="0 0 ${visible.length*100} 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">${paths}</svg></div>${years}</div></div><div class="vpf2-ops-combo-right">${opsComboAxis('hours',scales.hours)}${opsComboAxis('distance',scales.distance)}</div></div>`:'<p class="vpf2-pilot-empty">Nenhum intervalo disponível.</p>';
    return `<div class="vpf2-ops-combo-totals">${series}</div>${plot}${hint}`;
  }
  function operationsChart(data){
    const view=operationsView,mode=opsMetrics[view.mode]||opsMetrics.flights,allYears=data.range.period==='all';
    const monthly=data.granularity==='month',years=[...new Set(data.series.map(b=>b.year).filter(Boolean))];
    const visible=data.series.filter(b=>!allYears||view.year==='all'||b.year===view.year);
    const value=b=>n(b[mode.key]);
    const total=visible.reduce((sum,b)=>sum+value(b),0),coverage=mode.coverage?visible.reduce((sum,b)=>sum+n(b[mode.coverage]),0):null;
    const flights=visible.reduce((sum,b)=>sum+n(b.flights),0);
    const peak=Math.max(0,...visible.map(value)),groups=[];
    for(const b of visible){
      const title=monthly&&(allYears||years.length>1)?b.year:'';
      if(!groups.length||groups.at(-1).title!==title)groups.push({title,items:[]});
      groups.at(-1).items.push(b);
    }
    const controls=`<div class="vpf2-pilot-chart-controls"><div class="vpf2-pilot-toggle vpf2-ops-mode-toggle" role="group" aria-label="Indicador operacional">${Object.entries({...opsMetrics,combined:{label:'Mesclar gráficos'}}).map(([key,m])=>`<button type="button" data-ops-mode="${key}" class="${view.mode===key?'is-active':''}" aria-pressed="${view.mode===key}">${esc(m.label)}</button>`).join('')}</div>${allYears&&years.length>1?`<label>Ano do gráfico <select id="vpf2-ops-year"><option value="all"${view.year==='all'?' selected':''}>Todos os anos</option>${years.map(y=>`<option value="${esc(y)}"${view.year===y?' selected':''}>${esc(y)}</option>`).join('')}</select></label>`:''}</div>`;
    const chart=view.mode==='combined'?'':`<div class="vpf2-pilot-barplot vpf2-ops-barplot is-${esc(view.mode)}" aria-label="Gráfico de ${esc(mode.label)}"><div class="vpf2-pilot-bar-axis" aria-hidden="true"><span>${esc(mode.format(peak))}</span><span>0</span></div><div class="vpf2-pilot-chart-scroll"><div class="vpf2-pilot-chart-groups">${groups.map(group=>`<div class="vpf2-pilot-chart-group" style="flex-basis:${Math.max(45,group.items.length*(data.granularity==='week'?58:36))}px;flex-grow:${group.items.length}"><div class="vpf2-pilot-chart-columns">${group.items.map(b=>{
      const v=value(b),labels=pilotBucketLabels(b,data.granularity,false);
      const future=b.start>data.today&&!n(b.flights),unknown=mode.coverage&&n(b.flights)>0&&!n(b[mode.coverage]);
      const label=opsRangeDetail(b,data.granularity)+(future?' · Data futura':'')+(unknown?' · Medição indisponível':'');
      return `<button type="button" data-ops-bucket="${esc(b.key)}" class="vpf2-pilot-bar ${v===0?'is-zero':''} ${future?'is-future':''} ${unknown?'is-unknown':''}" aria-pressed="${view.bucket===b.key}" aria-label="${esc(label)}" title="${esc(label)}"><span class="vpf2-pilot-bar-track"><span class="vpf2-pilot-bar-fill" style="--bar-height:${(peak>0?v/peak*100:0).toFixed(3)}%"></span></span><span class="vpf2-pilot-bar-label">${esc(labels.short)}</span></button>`;
    }).join('')}</div>${group.title?`<div class="vpf2-pilot-chart-group-year">${esc(group.title)}</div>`:''}</div>`).join('')}</div></div></div>`;
    const selected=visible.find(b=>b.key===view.bucket);
    const detail=selected?`<strong>${esc(pilotBucketLabels(selected,data.granularity,false).full)}</strong><span>${opsNumber(selected.flights)} voos</span><span>${esc(view.mode==='combined'?opsComboText(selected,'hours',data):opsKnown(selected.minutes,selected.with_minutes,pilotDuration))}</span><span>${esc(view.mode==='combined'?opsComboText(selected,'distance',data):opsKnown(selected.distance_nm,selected.with_distance,v=>num(v,1)+' NM'))}</span>${(view.mode==='combined'?opsComboFuture(selected,data):selected.start>data.today&&!n(selected.flights))?'<small>Data futura</small>':''}${n(selected.flights)>0&&(n(selected.with_minutes)<n(selected.flights)||n(selected.with_distance)<n(selected.flights))?'<small>Há medições ausentes neste intervalo.</small>':''}`:'<span>Selecione uma barra para consultar todos os indicadores do intervalo.</span>';
    const unit={hour:'Por hora · Brasília',day:'Por dia · Brasília',week:'Semanas de 7 dias a partir da data inicial',month:'Por mês · Brasília'}[data.granularity];
    const totalLabel=coverage!==null&&flights>0&&!coverage?'—':mode.format(total);
    return `<div class="vpf2-pilot-section-head"><div><h3>${ico('chart-column')} Evolução operacional</h3><p>${esc(unit||'Período selecionado')}</p></div>${controls}</div>${view.mode==='combined'?opsCombinedChart(data,visible,groups):`<div class="vpf2-pilot-chart-total"><strong>${esc(totalLabel)}</strong><span>${view.year==='all'?'No intervalo exibido':'No gráfico de '+esc(view.year)}${coverage!==null&&coverage<flights?' · '+opsNumber(coverage)+' de '+opsNumber(flights)+' voos com medição':''}</span></div>${visible.length?chart:'<p class="vpf2-pilot-empty">Nenhum intervalo disponível.</p>'}`}<div class="vpf2-pilot-bucket-info" role="status">${detail}</div>`;
  }
  function opsSummary(data){
    const s=data.summary,nKnown=n(s.with_delay),p=data.profiles.punctuality,ontime=opsCount(p,'ontime'),late=opsCount(p,'late');
    const cards=[
      metricCard('Voos realizados',opsNumber(s.flights),'Encerrados com decolagem registrada'),
      metricCard('Horas voadas',opsKnown(s.minutes,s.with_minutes,pilotDuration),opsNumber(s.with_minutes)+' voos com duração'),
      metricCard('Distância percorrida',opsKnown(s.distance_nm,s.with_distance,v=>num(v,1)+' NM'),opsNumber(s.with_distance)+' voos com distância'),
      metricCard('Duração média',s.avg_minutes==null?'—':pilotDuration(Math.round(n(s.avg_minutes))),'Por voo com duração registrada'),
      metricCard('Média de voos por dia',s.avg_flights_per_day==null?'—':num(s.avg_flights_per_day,2),opsNumber(s.elapsed_days)+' dias decorridos no período'),
      metricCard('Pontualidade',nKnown?pct(ontime,nKnown):'—',opsNumber(ontime)+' de '+opsNumber(nKnown)+' partidas avaliáveis'),
      metricCard('Partidas atrasadas',nKnown?opsNumber(late):'—','Atraso superior a 15 minutos'),
      metricCard('Combustível registrado',opsKnown(s.fuel,s.with_fuel,v=>num(v,1)),opsNumber(s.with_fuel)+' voos · unidade original NewSky')
    ];
    return `<div class="vpf2-detail-grid vpf2-ops-kpis">${cards.join('')}</div>`;
  }
  function opsPeakLabel(rows,label){
    const valid=rows.filter(x=>x.key!=='unknown'),peak=Math.max(0,...valid.map(x=>n(x.flights)));
    if(!peak)return 'Sem movimento registrado';
    const winners=valid.filter(x=>n(x.flights)===peak),names=winners.map(x=>label(x.key));
    return `${winners.length>1?'Picos: ':'Pico: '}${names.slice(0,3).join(' · ')}${names.length>3?' +'+(names.length-3):''} · ${opsNumber(peak)} voos`;
  }
  function opsProfilePlot(rows,label,hourly){
    const valid=rows.filter(x=>x.key!=='unknown'),peak=Math.max(0,...valid.map(x=>n(x.flights))),unknown=opsCount(rows,'unknown');
    return `<div class="vpf2-ops-profile-scroll"><div class="vpf2-ops-profile-plot ${hourly?'is-hourly':''}" role="img" aria-label="${esc(valid.map(x=>label(x.key)+': '+opsNumber(x.flights)+' voos').join('; '))}">${valid.map(x=>{
      const count=n(x.flights),height=peak?count/peak*100:0,labelText=label(x.key);
      return `<div class="vpf2-ops-profile-column" title="${esc(labelText+': '+opsNumber(count)+' voos')}"><div class="vpf2-ops-profile-track"><div class="vpf2-ops-profile-fill ${count===peak&&peak?'is-peak':''}" style="--height:${height.toFixed(2)}%"><span>${count?opsNumber(count):''}</span></div></div><small>${esc(labelText)}</small></div>`;
    }).join('')}</div></div><div class="vpf2-ops-profile-peak">${ico('chart-simple')} ${esc(opsPeakLabel(rows,label))}</div>${unknown?`<small class="vpf2-ops-note">${opsNumber(unknown)} voos sem hora/dia válido.</small>`:''}`;
  }
  function opsDistribution(rows,labels,colors,denominator){
    return `<div class="vpf2-ops-dist">${rows.map(x=>{
      const count=n(x.flights),label=labels[x.key]||x.key,color=colors[x.key]||'#698399',width=denominator?count/denominator*100:0;
      return `<div class="vpf2-ops-dist-row"><div><span>${esc(label)}</span><strong>${opsNumber(count)} <small>· ${denominator?num(width,1)+'%':'—'}</small></strong></div><div class="vpf2-ops-dist-track"><span style="width:${width.toFixed(2)}%;background:${color}"></span></div></div>`;
    }).join('')}</div>`;
  }
  const opsProfileCard=(icon,title,caption,body)=>`<article class="vpf2-pilot-section vpf2-ops-profile-card"><h3>${ico(icon)} ${esc(title)}</h3><p>${esc(caption)}</p>${body}</article>`;
  function opsProfiles(data){
    const p=data.profiles,s=data.summary,total=n(s.flights),known=n(s.with_delay);
    const punctualLabels={early:'Antecipadas',ontime:'Pontuais',late:'Atrasadas'},punctualColors={early:'#87bbee',ontime:'#65d6b0',late:'#e9b879'};
    const colors={pax:'#54cbd4',cargo:'#ac97ee',other:'#e7c18a',lt60:'#58cfd4','60to120':'#73bce8','120to240':'#aa96ed',gte240:'#dbb67b',lt250:'#58cfd4','250to1000':'#73bce8','1000to2500':'#aa96ed',gte2500:'#dbb67b'};
    const punctual=p.punctuality.filter(x=>x.key!=='unknown');
    const punctualBody=`<div class="vpf2-ops-punctual-line"><strong>${known?pct(opsCount(p.punctuality,'ontime'),known):'—'}</strong><span>${opsNumber(known)} de ${opsNumber(total)} partidas avaliáveis</span></div><div class="vpf2-ops-punctual-track" aria-hidden="true">${punctual.map(x=>`<span style="width:${known?n(x.flights)/known*100:0}%;background:${punctualColors[x.key]}"></span>`).join('')}</div>${opsDistribution(punctual,punctualLabels,punctualColors,known)}<p class="vpf2-ops-note">Partidas sem dados: ${opsNumber(opsCount(p.punctuality,'unknown'))}. Atraso médio nas atrasadas: ${s.avg_late_min==null?'—':num(s.avg_late_min,1)+' min'}.</p>`;
    return `<div class="vpf2-ops-section-title"><h3>Perfil operacional</h3></div><div class="vpf2-ops-profiles">${opsProfileCard('calendar-days','Dia da semana','Quantidade de voos por dia da semana',opsProfilePlot(p.weekdays,k=>opsWeekdays[k]||k,false))}${opsProfileCard('clock','Horário de pico','Distribuição das decolagens · Brasília',opsProfilePlot(p.takeoff_hours,k=>String(k).padStart(2,'0')+'h',true))}${opsProfileCard('gauge-high','Pontualidade das partidas','Tolerância de ±15 minutos · percentual sobre partidas avaliáveis',punctualBody)}${opsProfileCard('layer-group','Perfil dos voos','Composição por tipo de operação, em número de voos',opsDistribution(p.flight_types,{pax:'Passageiros',cargo:'Carga',other:'Outros tipos',unknown:'Não informado'},colors,total))}${opsProfileCard('timer','Perfil de duração','Distribuição por tempo de voo registrado',opsDistribution(p.duration,{lt60:'Menos de 1h','60to120':'1h a menos de 2h','120to240':'2h a menos de 4h',gte240:'4h ou mais',unknown:'Sem duração'},colors,total))}${opsProfileCard('globe','Alcance operacional','Distribuição por distância percorrida',opsDistribution(p.distance,{lt250:'Menos de 250 NM','250to1000':'250 a menos de 1.000 NM','1000to2500':'1.000 a menos de 2.500 NM',gte2500:'2.500 NM ou mais',unknown:'Sem distância'},colors,total))}</div>`;
  }
  function opsRegularity(data){
    const r=data.regularity;if(!r||data.range.period==='day')return '';
    const elapsed=n(r.elapsed_days),active=n(r.active_days),inactive=n(r.inactive_days),streak=n(r.longest_streak_days);
    const dayWord=v=>v===1?'dia':'dias';
    const days=v=>opsNumber(v)+' '+dayWord(v);
    const rate=elapsed?Math.min(100,Math.max(0,active/elapsed*100)):0;
    const streakDates=streak?(r.streak_start===r.streak_end?asBRDate(r.streak_start):asBRDate(r.streak_start)+' a '+asBRDate(r.streak_end)):'Nenhuma sequência registrada';
    const cards=[
      metricCard('Dias ativos',elapsed?days(active):'—',elapsed?'Com pelo menos um voo realizado':'Período ainda não decorrido'),
      metricCard('Dias sem voos',elapsed?days(inactive):'—',elapsed?pct(inactive,elapsed)+' dos dias decorridos':'Período ainda não decorrido'),
      metricCard('Voos por dia ativo',r.avg_flights_per_active_day==null?'—':num(r.avg_flights_per_active_day,2),opsNumber(r.active_flights)+' voos em '+days(active)+(active===1?' ativo':' ativos')),
      metricCard('Maior sequência',elapsed?days(streak):'—',streakDates)
    ];
    return `<section class="vpf2-pilot-section vpf2-ops-regularity"><div class="vpf2-pilot-section-head"><div><h3>${ico('calendar-check')} Regularidade operacional</h3><p>Frequência de atividade da companhia nos dias decorridos do intervalo</p></div></div><div class="vpf2-ops-regularity-top"><strong>${elapsed?pct(active,elapsed):'—'}</strong><span>${elapsed?'Taxa de atividade · '+days(elapsed)+(elapsed===1?' decorrido':' decorridos'):'Nenhum dia decorrido'}</span></div>${elapsed?`<div class="vpf2-ops-regularity-track" role="img" aria-label="${esc(elapsed?days(active)+' ativos e '+days(inactive)+' sem voos':'Período sem dias decorridos')}"><span style="width:${rate.toFixed(2)}%"></span></div><div class="vpf2-ops-regularity-legend"><span><i></i> Com atividade</span><span><i></i> Sem atividade</span></div>`: ''}<div class="vpf2-detail-grid vpf2-ops-regularity-grid">${cards.join('')}</div><p class="vpf2-ops-note">Inclui o dia de hoje, quando faz parte do período. Não considera dias futuros. Sequência: dias consecutivos com pelo menos um voo realizado; empates mostram a primeira sequência.</p></section>`;
  }
  function opsHighlights(data){
    const h=data.highlights;
    const tie=x=>n(x?.ties)>1?`<small>${opsNumber(x.ties)} empatados · primeiro cronologicamente</small>`:'';
    const flight=(x,kind)=>x?`<strong>${esc(kind==='distance'?num(x.distance_nm,1)+' NM':pilotDuration(x.minutes))}</strong><b>${esc(flightCode(x))} · ${esc(x.origin||'—')} → ${esc(x.destination||'—')}</b><span class="vpf2-ops-aircraft" title="${esc(landingAircraft(x))}">${ico('plane')} ${esc(landingAircraft(x))}</span><small>${esc(dateBR(x.dep_time_utc)||'—')}</small>${tie(x)}`:'<strong>—</strong><small>Sem medição disponível.</small>';
    const day=(x,kind)=>x?`<strong>${esc(kind==='flights'?opsNumber(x.flights)+(n(x.flights)===1?' voo':' voos'):pilotDuration(x.minutes))}</strong><b>${esc(asBRDate(x.day))}</b>${kind==='hours'&&n(x.with_minutes)<n(x.flights)?`<small>Duração registrada em ${opsNumber(x.with_minutes)} de ${opsNumber(x.flights)} voos</small>`:''}${tie(x)}`:'<strong>—</strong><small>Sem atividade disponível.</small>';
    const cards=rows=>rows.map(([icon,label,body])=>`<article class="vpf2-pilot-highlight"><h3>${ico(icon)} ${label}</h3>${body}</article>`).join('');
    return `<div class="vpf2-ops-section-title"><h3>Destaques do período</h3></div><div class="vpf2-pilot-highlights vpf2-ops-highlights">${cards([
      ['globe','Maior percurso',flight(h.longest_flight,'distance')],
      ['route','Menor percurso',flight(h.shortest_flight,'distance')],
      ['clock','Voo mais longo',flight(h.longest_duration,'duration')],
      ['stopwatch','Voo mais curto',flight(h.shortest_duration,'duration')]
    ])}</div><div class="vpf2-pilot-highlights vpf2-ops-day-highlights">${cards([
      ['plane-departure','Dia mais movimentado',day(h.peak_flights,'flights')],
      ['plane','Dia menos movimentado',day(h.least_flights,'flights')],
      ['calendar-check','Dia com mais horas',day(h.peak_hours,'hours')],
      ['clock','Dia com menos horas',day(h.least_hours,'hours')]
    ])}</div>`;
  }
  function operationsModule(){return `<div id="vpf2-ops-content" aria-busy="true"><div class="vpf2-pilot-state" role="status"><span class="vpf2-pilot-spinner"></span> Consultando inteligência operacional no D1…</div></div>`;}
  function cancelOperationsRequest(){
    operationsView.controller?.abort();operationsView.controller=null;operationsView.data=null;operationsView.bucket=null;operationsView.year='all';
  }
  function renderOperationsData(data){
    const body=$('vpf2-ops-content');if(!body)return;
    operationsView.data=data;
    body.innerHTML=opsSummary(data)+(n(data.summary.flights)?'':note('Nenhum voo realizado para os filtros selecionados.'))+`<section class="vpf2-pilot-section vpf2-ops-evolution" id="vpf2-ops-chart">${operationsChart(data)}</section>`+opsProfiles(data)+opsRegularity(data)+opsHighlights(data)+`<p class="vpf2-ops-note">Fonte: histórico D1. Voos VVX/VAX encerrados, não excluídos e com decolagem registrada. Período pela data de partida em Brasília; horários de pico pela decolagem real. Durações, distâncias e combustível consideram medições positivas registradas; pontualidade usa o atraso informado pelo NewSky e horário planejado existente. Média diária divide pelos dias decorridos do intervalo, incluindo hoje. Extremos diários consideram dias com voos realizados; para horas, apenas dias com duração registrada.</p>`;
    body.setAttribute('aria-busy','false');
  }
  function refreshOpsChart(attr,value){
    if(!operationsView.data)return;
    const el=$('vpf2-ops-chart');if(!el)return;
    const scroll=el.querySelector('.vpf2-pilot-chart-scroll')?.scrollLeft||0;
    el.innerHTML=operationsChart(operationsView.data);
    const scroller=el.querySelector('.vpf2-pilot-chart-scroll');if(scroller)scroller.scrollLeft=scroll;
    if(attr)Array.from(el.querySelectorAll(`[${attr}]`)).find(x=>x.getAttribute(attr)===value)?.focus({preventScroll:true});
  }
  async function loadOperations(){
    if(state.topic!=='operations'||state.loading||state.error||!state.data)return;
    const body=$('vpf2-ops-content');if(!body)return;
    operationsView.controller?.abort();const controller=new AbortController();operationsView.controller=controller;operationsView.data=null;
    const key=filterParams(detailContext()).toString(),cached=operationsView.cache.get(key);
    if(cached&&Date.now()-cached.time<60000){renderOperationsData(cached.data);return;}
    body.setAttribute('aria-busy','true');body.innerHTML='<div class="vpf2-pilot-state" role="status"><span class="vpf2-pilot-spinner"></span> Consultando inteligência operacional no D1…</div>';
    let timedOut=false;const timer=setTimeout(()=>{timedOut=true;controller.abort();},20000);
    try{
      const r=await fetch(API+'/operations?'+key,{cache:'no-store',headers:{accept:'application/json'},signal:controller.signal});
      if(!r.ok)throw Error(r.status===404||r.status===401?'A consulta precisa do Worker V1.4.11. Confira /health.':`Consulta indisponível (HTTP ${r.status}).`);
      const data=await r.json();
      if(operationsView.controller!==controller||state.topic!=='operations')return;
      if(data?.scope!==state.scope||data.range?.period!==state.period||!data.summary||!data.highlights||!Array.isArray(data.series)||!['weekdays','takeoff_hours','flight_types','duration','distance','punctuality'].every(k=>Array.isArray(data.profiles?.[k])))throw Error('Resposta operacional incompleta.');
      if(!data.regularity||!Object.hasOwn(data.highlights,'shortest_flight')||!Object.hasOwn(data.highlights,'shortest_duration')||!Object.hasOwn(data.highlights,'least_flights')||!Object.hasOwn(data.highlights,'least_hours'))throw Error('Atualize o Worker para V1.4.11 para consultar todos os destaques operacionais.');
      if(operationsView.cache.size>=30)operationsView.cache.delete(operationsView.cache.keys().next().value);
      operationsView.cache.set(key,{data,time:Date.now()});renderOperationsData(data);
    }catch(e){
      if(operationsView.controller!==controller||state.topic!=='operations'||(e?.name==='AbortError'&&!timedOut))return;
      body.innerHTML=`<div class="vpf2-pilot-state vpf2-pilot-error" role="status"><p>${esc(timedOut?'Tempo de consulta excedido.':e?.message||'Consulta indisponível.')}</p><button type="button" class="vpf2-pilot-action" data-ops-retry>${ico('rotate-right')} Tentar novamente</button></div>`;body.setAttribute('aria-busy','false');
    }finally{clearTimeout(timer);}
  }
  // V2.13.0 — VOLAR FLEET INTELLIGENCE. Os modelos, totais e médias
  // são calculados sobre o resultado já existente de /performance-v2.
  // Nenhum dado inventado ou consulta D1 adicional por aeronave.
  const fleetView={metric:'flights',top:'10',order:'desc',focus:'all',trendMetric:'flights',trendYear:'all',bubbleRange:'all',trend:null,trendStatus:'idle',trendError:'',trendKey:'',controller:null,cache:new Map()};
  const fleetPalette=['#5bdadf','#a997ee','#e5bc78','#76b7ed','#6ed8b2','#d990b1','#83b5c0','#c5cb8b','#8f91d8','#b3a6a1'];
  const fleetMetrics={
    flights:{label:'Voos realizados',short:'Voos',value:r=>n(r.flights),format:v=>fmtInt.format(v)+' voos'},
    hours:{label:'Horas voadas',short:'Horas',value:r=>n(r.hours),format:v=>num(v,1)+' h'},
    distance_nm:{label:'Distância percorrida',short:'Distância',value:r=>n(r.distance_nm),format:v=>num(v,1)+' NM'},
    aircraft:{label:'Matrículas distintas',short:'Matrículas',value:r=>n(r.aircraft),format:v=>fmtInt.format(v)+' matrículas'},
    avgHours:{label:'Duração média por voo',short:'Média de horas',value:r=>n(r.hours)>0&&n(r.flights)>0?n(r.hours)/n(r.flights):null,format:v=>num(v,2)+' h/voo'},
    avgDistance:{label:'Distância média por voo',short:'Média de distância',value:r=>n(r.distance_nm)>0&&n(r.flights)>0?n(r.distance_nm)/n(r.flights):null,format:v=>num(v,1)+' NM/voo'},
    rating:{label:'Rating médio informado',short:'Rating médio',value:r=>r.rating!=null&&Number.isFinite(Number(r.rating))&&Number(r.rating)>=0&&Number(r.rating)<=10?Number(r.rating):null,format:v=>num(v,2)}
  };
  function fleetRows(){return (state.data?.fleet||[]).filter(r=>r&&typeof r.model==='string').map(r=>({
    ...r,model:r.model.trim()||'N/D',flights:n(r.flights),hours:n(r.hours),distance_nm:n(r.distance_nm),aircraft:n(r.aircraft)
  }));}
  function fleetFormat(metric,value){return value==null||!Number.isFinite(value)?'—':fleetMetrics[metric].format(value);}
  function fleetValue(row,metric){const v=fleetMetrics[metric].value(row);return v==null||!Number.isFinite(v)?null:v;}
  const fleetRatio=(x,total)=>total>0?Math.max(0,100*x/total):0;
  function fleetNoticeRows(rows){
    const all=state.data?.overview||{},sum=rows.reduce((a,x)=>a+x.flights,0);
    return rows.length===30&&n(all.flights)>sum?'A API traz os 30 modelos mais utilizados; os extremos e os rankings são relativos aos modelos retornados.':'Extremos e rankings consideram os modelos presentes na resposta do período.';
  }
  function fleetExtremes(rows,metric){
    const valid=rows.map(r=>({row:r,value:fleetValue(r,metric)})).filter(x=>x.value!==null&&(metric==='rating'?x.value>=0:x.value>0));
    if(!valid.length)return null;
    const max=Math.max(...valid.map(x=>x.value)),min=Math.min(...valid.map(x=>x.value));
    const eq=(v,target)=>Math.abs(v-target)<=Math.max(0.00001,Math.abs(target)*1e-8);
    return {max, min,high:valid.filter(x=>eq(x.value,max)).map(x=>x.row.model),low:valid.filter(x=>eq(x.value,min)).map(x=>x.row.model)};
  }
  function fleetExtremeCard(direction,metric,models,value,label){
    const primary=models.length===1?models[0]:`${models.length} modelos empatados`;
    const detail=models.length>1?models.slice(0,5).join(' · ')+(models.length>5?` (+${models.length-5})`:''):'Modelo ICAO';
    return `<article class="vpf2-fleet-extreme ${direction==='low'?'is-low':'is-high'}"><div class="vpf2-fleet-extreme-heading">${ico(direction==='high'?'arrow-trend-up':'arrow-trend-down')}<span>${esc(label)}</span></div><strong title="${esc(models.join(', '))}">${esc(primary)}</strong><b>${esc(fleetFormat(metric,value))}</b><small>${esc(detail)}</small></article>`;
  }
  function fleetPairedExtremes(rows){
    const items=[['flights','Modelo mais utilizado','Modelo menos utilizado'],['hours','Mais horas voadas','Menos horas voadas'],['distance_nm','Maior distância','Menor distância'],['aircraft','Mais matrículas','Menos matrículas'],['avgHours','Maior duração média','Menor duração média'],['avgDistance','Maior distância média','Menor distância média'],['rating','Maior rating médio','Menor rating médio']];
    return `<section class="vpf2-fleet-section"><div class="vpf2-fleet-section-title"><h3>${ico('scale-balanced')} Maior × Menor — extremos da frota</h3><p>Mesmo período e mesma companhia nos dois lados. Métricas sem registro positivo ficam fora dos extremos; empates são identificados.</p></div><div class="vpf2-fleet-extreme-grid">${items.map(([metric,highest,lowest])=>{
      const x=fleetExtremes(rows,metric);
      const make=(direction,label,names,value)=>x?fleetExtremeCard(direction,metric,names,value,label):`<article class="vpf2-fleet-extreme is-${direction==='low'?'low':'high'}"><div class="vpf2-fleet-extreme-heading">${esc(label)}</div><strong>—</strong><small>Sem medição elegível</small></article>`;
      return `<section class="vpf2-fleet-extreme-pair"><h4>${esc(fleetMetrics[metric].label)}</h4><div class="vpf2-fleet-extreme-duo">${make('high',highest,x?.high,x?.max)}${make('low',lowest,x?.low,x?.min)}</div></section>`;
    }).join('')}</div><p class="vpf2-fleet-note">Ratings: o endpoint informa somente a média por modelo, sem o número de avaliações; os extremos de rating são descritivos, não uma classificação de excelência. Médias de tempo e distância usam o total disponível dividido pelos voos, podendo estar subestimadas quando existem medições ausentes.</p></section>`;
  }
function fleetPie(rows,metric,focus){
  const byValue=rows.map(r=>({name:r.model,value:Math.max(0,fleetValue(r,metric)||0)})).filter(r=>r.value>0)
    .sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,'pt-BR'));
  if(!byValue.length)return '<p class="vpf2-fleet-empty">Sem dados positivos para essa distribuição.</p>';
  const overview=state.data?.overview||{};
  const fromApi=['flights','hours','distance_nm'].includes(metric)?n(overview[metric]):0;
  const returnedTotal=byValue.reduce((a,r)=>a+r.value,0);
  const notDetailed=Math.max(0,fromApi-returnedTotal);
  const main=byValue.slice(0,8);
  const tail=byValue.slice(8);
  const otherReturned=tail.reduce((a,r)=>a+r.value,0);
  const segments=[...main];
  if(otherReturned+notDetailed>0.05)segments.push({name:'Outros / não detalhados',value:otherReturned+notDetailed,other:true});
  const total=segments.reduce((a,r)=>a+r.value,0);
  const perimeter=2*Math.PI*69;
  let offset=0;
  const arcs=segments.map((r,i)=>{
    const length=r.value/total*perimeter,at=offset;offset+=length;
    const color=fleetPalette[i%fleetPalette.length];
    const dim=focus!=='all'&&(r.other||r.name!==focus);
    const tooltip=`${r.name}: ${fleetFormat(metric,r.value)} (${num(fleetRatio(r.value,total),1)}%)`;
    const circle=`<circle cx="100" cy="100" r="69" fill="none" stroke="${color}" stroke-width="24" stroke-dasharray="${length.toFixed(3)} ${(perimeter-length).toFixed(3)}" stroke-dashoffset="${(-at).toFixed(3)}" transform="rotate(-90 100 100)" opacity="${dim?'.35':'1'}"><title>${esc(tooltip)}</title></circle>`;
    return r.other?circle:`<g data-fleet-focus="${esc(r.name)}" role="button" tabindex="0" aria-label="Destacar ${esc(tooltip)}">${circle}</g>`;
  }).join('');
  const legend=segments.map((r,i)=>{
    const color=fleetPalette[i%fleetPalette.length];
    const cells=`<span class="vpf2-fleet-swatch" style="background:${color}"></span><span class="vpf2-fleet-legend-name">${esc(r.name)}</span><span class="vpf2-fleet-legend-value">${esc(fleetFormat(metric,r.value))}</span><strong>${num(fleetRatio(r.value,total),1)}%</strong>`;
    return r.other?`<div class="vpf2-fleet-legend-row is-other" title="Restante dos modelos e eventuais registros fora do limite de 30">${cells}</div>`:
      `<button type="button" data-fleet-focus="${esc(r.name)}" class="vpf2-fleet-legend-row ${focus===r.name?'is-focused':''}" aria-pressed="${focus===r.name}" title="Destacar ${esc(r.name)}">${cells}</button>`;
  }).join('');
  const lower=tail.length?`<details class="vpf2-fleet-other-details"><summary>Ver os ${tail.length} modelo${tail.length===1?'':'s'} incluído${tail.length===1?'':'s'} em “Outros”</summary><div class="vpf2-fleet-other-list">${tail.map(r=>`<button type="button" data-fleet-focus="${esc(r.name)}" title="Destacar ${esc(r.name)}"><span>${esc(r.name)}</span><span>${esc(fleetFormat(metric,r.value))}</span><strong>${num(fleetRatio(r.value,total),1)}%</strong></button>`).join('')}</div></details>`:'';
  const limitation=notDetailed>0.05?` Há também ${esc(fleetFormat(metric,notDetailed))} fora dos modelos detalhados pelo endpoint.`:'';
  const centerTotal=metric==='flights'?fmtInt.format(total):num(total,1);
  return `<div class="vpf2-fleet-pie-wrap"><svg class="vpf2-fleet-donut" viewBox="0 0 200 200" role="img" aria-label="Distribuição por ${esc(fleetMetrics[metric].label)}. Total: ${esc(fleetFormat(metric,total))}"><circle cx="100" cy="100" r="69" fill="none" stroke="#243f56" stroke-width="24"/>${arcs}<text x="100" y="95" text-anchor="middle" class="vpf2-fleet-donut-title">${esc(fleetMetrics[metric].short)}</text><text x="100" y="117" text-anchor="middle" class="vpf2-fleet-donut-total">${esc(centerTotal)}</text></svg><div class="vpf2-fleet-donut-legend" aria-label="Composição da participação por modelo">${legend}</div></div>${lower}<p class="vpf2-fleet-note">O tamanho de cada fatia corresponde a ${esc(fleetMetrics[metric].label.toLowerCase())} do modelo ÷ total da mesma métrica. Os 8 modelos líderes aparecem individualmente; os demais ficam em “Outros”. Clique no nome ou na fatia para destacar.${limitation}</p>`;
}
  function fleetRanking(rows,metric,limit,order,focus){
    const candidates=rows.map(r=>({row:r,value:fleetValue(r,metric)})).filter(x=>x.value!==null&&(metric==='rating'?x.value>=0:x.value>0));
    candidates.sort((a,b)=>(order==='asc'?a.value-b.value:b.value-a.value)||a.row.model.localeCompare(b.row.model,'pt-BR'));
    const shown=limit==='all'?candidates:candidates.slice(0,Number(limit)||10);
    const peak=Math.max(1,...candidates.map(r=>r.value));
    if(!shown.length)return `<p class="vpf2-fleet-empty">Sem modelos disponíveis para este indicador.</p>`;
    return `<div class="vpf2-fleet-rank-list">${shown.map((x,i)=>`<button type="button" class="vpf2-fleet-rank-row ${focus===x.row.model?'is-focused':''}" data-fleet-focus="${esc(x.row.model)}" title="Destacar modelo ${esc(x.row.model)}"><span class="vpf2-fleet-rank-index">${i+1}</span><span class="vpf2-fleet-rank-name">${esc(x.row.model)}</span><span class="vpf2-fleet-rank-track"><span style="width:${Math.max(0,x.value/peak*100).toFixed(2)}%"></span></span><strong>${esc(fleetFormat(metric,x.value))}</strong></button>`).join('')}</div>`;
  }
function fleetBubbles(rows,focus){
  const available=rows.map(r=>({r,x:fleetValue(r,'avgHours'),y:fleetValue(r,'avgDistance')}))
    .filter(item=>item.x!==null&&item.y!==null&&item.x>0&&item.y>0)
    .sort((a,b)=>b.r.flights-a.r.flights||a.r.model.localeCompare(b.r.model,'pt-BR'));
  const options=[['all','Todas as durações'],['short','Até 2 h/voo'],['medium','Mais de 2 até 4 h/voo'],['long','Acima de 4 h/voo']];
  const range=options.some(([key])=>key===fleetView.bubbleRange)?fleetView.bubbleRange:'all';
  const controls=`<div class="vpf2-fleet-bubble-toolbar"><label for="vpf2-fleet-bubble-range">Filtrar duração média<select id="vpf2-fleet-bubble-range">${options.map(([key,label])=>`<option value="${key}"${range===key?' selected':''}>${label}</option>`).join('')}</select></label><span class="vpf2-fleet-bubble-help">Eixo horizontal = horas/voo · vertical = NM/voo · tamanho = quantidade de voos</span></div>`;
  if(!available.length)return controls+'<p class="vpf2-fleet-empty">Nenhum modelo possui horas e distância suficientes para esta comparação.</p>';
  const filtered=available.filter(item=>range==='all'||(range==='short'&&item.x<=2)||(range==='medium'&&item.x>2&&item.x<=4)||(range==='long'&&item.x>4));
  if(!filtered.length)return controls+'<p class="vpf2-fleet-empty">Nenhum modelo com médias positivas pertence a esta faixa de duração. Escolha outro filtro.</p>';
  const picked=filtered.slice(0,16),maxF=Math.max(1,...picked.map(item=>item.r.flights));
  const maxX=Math.max(.5,...picked.map(item=>item.x))*1.1;
  const maxY=Math.max(100,...picked.map(item=>item.y))*1.1;
  const left=73,right=915,top=22,bottom=290;
  const pointX=x=>left+x/maxX*(right-left);
  const pointY=y=>bottom-y/maxY*(bottom-top);
  const grids=[0,1,2,3,4].map(i=>{
    const yy=bottom-(bottom-top)*i/4,xx=left+(right-left)*i/4;
    return `<line x1="${left}" x2="${right}" y1="${yy}" y2="${yy}"/><line x1="${xx}" x2="${xx}" y1="${top}" y2="${bottom}"/><text x="${left-10}" y="${yy+4}" text-anchor="end">${fmtInt.format(maxY*i/4)}</text><text x="${xx}" y="${bottom+24}" text-anchor="middle">${num(maxX*i/4,1)}</text>`;
  }).join('');
  // As bolhas maiores são desenhadas primeiro, e a selecionada por último.
  const sorted=[...picked].sort((a,b)=>(a.r.model===focus?1:0)-(b.r.model===focus?1:0));
  const circles=sorted.map(({r,x,y})=>{
    const originalIndex=picked.findIndex(item=>item.r.model===r.model);
    const color=fleetPalette[originalIndex%fleetPalette.length];
    const cx=pointX(x),cy=pointY(y),radius=5+Math.sqrt(r.flights/maxF)*11;
    const selected=focus===r.model,muted=focus!=='all'&&!selected;
    const title=`${r.model}: ${fmtInt.format(r.flights)} voos; ${num(x,2)} h/voo; ${num(y,1)} NM/voo`;
    return `<g data-fleet-focus="${esc(r.model)}" role="button" tabindex="0" aria-label="Selecionar ${esc(title)}" aria-pressed="${selected}"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(Math.max(16,radius+6)).toFixed(1)}" fill="transparent"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="${color}" fill-opacity="${muted?'.18':'.66'}" stroke="${selected?'#f3ffff':color}" stroke-width="${selected?'3':'1.5'}"/><title>${esc(title)}</title></g>`;
  }).join('');
  const inspected=picked.find(item=>item.r.model===focus);
  const info=inspected?`<div class="vpf2-fleet-bubble-inspector is-selected"><small>MODELO SELECIONADO</small><strong>${esc(inspected.r.model)}</strong><div><span><b>${fmtInt.format(inspected.r.flights)}</b> voos</span><span><b>${num(inspected.x,2)}</b> h por voo</span><span><b>${num(inspected.y,1)}</b> NM por voo</span></div><p>A seleção também destaca este modelo na rosca, no ranking e na tabela.</p></div>`:
    `<div class="vpf2-fleet-bubble-inspector"><small>COMO INTERPRETAR</small><strong>Cada ponto é um modelo</strong><p>À direita = voos com maior duração média. Mais acima = maior distância média. Bolhas maiores = mais voos no período. Selecione um modelo abaixo.</p></div>`;
  const list=picked.map(({r,x,y},i)=>{
    const color=fleetPalette[i%fleetPalette.length];
    return `<button type="button" class="vpf2-fleet-bubble-legend-row ${focus===r.model?'is-focused':''}" data-fleet-focus="${esc(r.model)}" aria-pressed="${focus===r.model}" title="Selecionar ${esc(r.model)}"><span class="vpf2-fleet-swatch" style="background:${color}"></span><span class="vpf2-fleet-bubble-legend-main"><b>${esc(r.model)}</b><small>${num(x,2)} h/voo · ${num(y,1)} NM/voo</small></span><strong>${fmtInt.format(r.flights)} voos</strong></button>`;
  }).join('');
  return controls+`<div class="vpf2-fleet-bubble-layout"><div class="vpf2-fleet-bubble-scroll"><svg class="vpf2-fleet-bubble-svg" viewBox="0 0 970 355" role="img" aria-label="Perfil operacional por modelo. Horizontal: horas médias por voo; vertical: milhas náuticas médias; círculos dimensionados pelo número de voos"><g class="vpf2-fleet-gridlines">${grids}</g>${circles}<text x="500" y="345" text-anchor="middle" class="vpf2-fleet-axis-title">Duração média por voo (horas)</text><text transform="translate(19 150) rotate(-90)" text-anchor="middle" class="vpf2-fleet-axis-title">Distância média por voo (NM)</text></svg></div><aside class="vpf2-fleet-bubble-side" aria-label="Modelos no gráfico">${info}<div class="vpf2-fleet-bubble-legend" aria-label="Escolha um modelo para destacar">${list}</div></aside></div><p class="vpf2-fleet-note">Exibindo ${picked.length} de ${filtered.length} modelos na faixa escolhida, ordenados por número de voos. As bolhas não contêm nomes sobrepostos; selecione um ponto ou um nome da lista.${filtered.length>16?' Os demais modelos estão disponíveis no detalhamento completo.':''} As médias usam os totais informados pelo endpoint divididos pelos voos.</p>`;
}
  function fleetFocusCard(rows,focus){
    if(focus==='all')return '';
    const r=rows.find(x=>x.model===focus);
    if(!r)return '';
    const full=state.data?.overview||{},percent=fleetRatio(r.flights,n(full.flights)||rows.reduce((s,x)=>s+x.flights,0));
    return `<section class="vpf2-fleet-focus"><div><small>MODELO EM DESTAQUE</small><h3>${esc(r.model)}</h3><p>${num(percent,1)}% dos voos do período. O destaque não remove os demais modelos dos comparativos.</p></div><div class="vpf2-fleet-focus-values"><span><b>${fmtInt.format(r.flights)}</b> voos</span><span><b>${num(r.hours,1)}</b> horas</span><span><b>${num(r.distance_nm,1)}</b> NM</span><span><b>${fmtInt.format(r.aircraft)}</b> matrículas</span></div><button type="button" data-fleet-focus="all">${ico('xmark')} Limpar destaque</button></section>`;
  }
  function fleetTable(rows,focus){
    const ordered=[...rows].sort((a,b)=>b.flights-a.flights||a.model.localeCompare(b.model,'pt-BR'));
    return `<div class="vpf2-fleet-table-scroll"><table class="vpf2-fleet-table"><thead><tr><th>Modelo</th><th>Voos</th><th>Horas</th><th>Distância</th><th>Matrículas</th><th>Média h/voo</th><th>Média NM/voo</th><th>Rating médio</th></tr></thead><tbody>${ordered.map(r=>`<tr class="${focus===r.model?'is-focused':''}"><td><button type="button" data-fleet-focus="${esc(r.model)}">${esc(r.model)}</button></td><td>${fmtInt.format(r.flights)}</td><td>${num(r.hours,1)} h</td><td>${num(r.distance_nm,1)} NM</td><td>${fmtInt.format(r.aircraft)}</td><td>${fleetFormat('avgHours',fleetValue(r,'avgHours'))}</td><td>${fleetFormat('avgDistance',fleetValue(r,'avgDistance'))}</td><td>${fleetFormat('rating',fleetValue(r,'rating'))}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function fleetContent(){
    const rows=fleetRows(),all=state.data?.overview||{},key=Object.hasOwn(fleetMetrics,fleetView.metric)?fleetView.metric:'flights';
    const sum=metric=>rows.reduce((a,r)=>a+n(r[metric]),0);
    if(fleetView.focus!=='all'&&!rows.some(r=>r.model===fleetView.focus))fleetView.focus='all';
    const listCount=rows.length,capNotice=fleetNoticeRows(rows);
    const pieMetric=['flights','hours','distance_nm'].includes(key)?key:'flights';
    const totalFlights=n(all.flights)||sum('flights'),totalHours=all.hours!=null?n(all.hours):sum('hours'),totalNM=all.distance_nm!=null?n(all.distance_nm):sum('distance_nm');
    const kpis=[
      ['Modelos identificados',listCount===30&&sum('flights')<n(all.flights)?'30+':fmtInt.format(listCount),'Quantidade retornada pelo endpoint'],
      ['Voos realizados',fmtInt.format(totalFlights),'Total do período'],
      ['Horas voadas',num(totalHours,1)+' h','Total operacional'],
      ['Distância percorrida',num(totalNM,1)+' NM','Total operacional'],
      ['Matrículas identificadas',fmtInt.format(sum('aircraft')),'Soma por modelo; não é total distinto global']
    ];
    return `<div class="vpf2-fleet-shell"><div class="vpf2-fleet-intro"><span>${ico('plane')} VOLAR FLEET INTELLIGENCE · V2.13.1</span><p>Performance, participação e produtividade dos modelos no período selecionado. Estatísticas reais do D1, sem estimativas de voos ausentes.</p></div><div class="vpf2-fleet-kpis">${kpis.map(([name,value,note])=>`<article><small>${esc(name)}</small><strong>${esc(value)}</strong><span>${esc(note)}</span></article>`).join('')}</div><div class="vpf2-fleet-toolbar" role="group" aria-label="Filtros de Frota e Aeronaves"><label>Métrica de comparação<select id="vpf2-fleet-metric">${Object.entries(fleetMetrics).map(([id,m])=>`<option value="${id}"${key===id?' selected':''}>${esc(m.label)}</option>`).join('')}</select></label><label>Quantidade<select id="vpf2-fleet-top">${['5','10','all'].map(v=>`<option value="${v}"${fleetView.top===v?' selected':''}>${v==='all'?'Todos':`Top ${v}`}</option>`).join('')}</select></label><label>Ordenar<select id="vpf2-fleet-order"><option value="desc"${fleetView.order==='desc'?' selected':''}>Maior → Menor</option><option value="asc"${fleetView.order==='asc'?' selected':''}>Menor → Maior</option></select></label><label>Modelo em destaque<select id="vpf2-fleet-focus"><option value="all">Todos os modelos</option>${rows.map(r=>`<option value="${esc(r.model)}"${fleetView.focus===r.model?' selected':''}>${esc(r.model)}</option>`).join('')}</select></label></div>${fleetFocusCard(rows,fleetView.focus)}<div class="vpf2-fleet-grid"><section class="vpf2-fleet-section"><div class="vpf2-fleet-section-title"><h3>${ico('chart-pie')} Participação da frota</h3><p>Distribuição em ${esc(fleetMetrics[pieMetric].label.toLowerCase())} · modelos por participação.${pieMetric!==key?' Percentuais de médias e ratings não são somáveis, por isso a pizza permanece em voos.':''}</p></div>${fleetPie(rows,pieMetric,fleetView.focus)}</section><section class="vpf2-fleet-section"><div class="vpf2-fleet-section-title"><h3>${ico('chart-bar')} Ranking de modelos</h3><p>${esc(fleetMetrics[key].label)} · ${fleetView.order==='asc'?'do menor para o maior':'do maior para o menor'} · até ${fleetView.top==='all'?'todos os modelos':fleetView.top+' modelos'}.</p></div>${fleetRanking(rows,key,fleetView.top,fleetView.order,fleetView.focus)}</section></div>${fleetPairedExtremes(rows)}<div class="vpf2-fleet-grid"><section class="vpf2-fleet-section vpf2-fleet-profile-section"><div class="vpf2-fleet-section-title"><h3>${ico('circle-nodes')} Perfil operacional por modelo</h3><p>Compare horas e NM médios por voo. Use o filtro de duração e a lista lateral para identificar cada modelo.</p></div>${fleetBubbles(rows,fleetView.focus)}</section><section class="vpf2-fleet-section vpf2-fleet-timeline-section"><div class="vpf2-fleet-section-title"><h3>${ico('chart-line')} Evolução temporal da frota</h3><p>Todos os modelos juntos, pelos filtros globais de companhia e período. O destaque de modelo não filtra esta série.</p></div><div id="vpf2-fleet-trend" aria-live="polite"></div></section></div><section class="vpf2-fleet-section"><div class="vpf2-fleet-section-title"><h3>${ico('table-list')} Detalhamento completo por modelo</h3><p>Tabela com todos os modelos retornados no período.</p></div>${fleetTable(rows,fleetView.focus)}</section><p class="vpf2-fleet-note">${esc(capNotice)} O endpoint /performance-v2 limita a listagem a 30 modelos, em ordem de voos. Estatísticas médias são calculadas a partir dos totais informados. Modelos sem operações não são classificados como “menos utilizados”.</p></div>`;
  }
  function fleetModule(){return `<div id="vpf2-fleet-content">${fleetContent()}</div>`;}
  function refreshFleetControl(id,value){
    const body=$('vpf2-fleet-content');if(!body)return;
    const y=window.scrollY;
    const legendScroll=body.querySelector('.vpf2-fleet-bubble-legend')?.scrollTop??0;
    body.innerHTML=fleetContent();renderFleetTrend();
    const newLegend=body.querySelector('.vpf2-fleet-bubble-legend');
    if(newLegend)newLegend.scrollTop=legendScroll;
    if(id){const next=$(id);if(next){next.focus({preventScroll:true});if(value&&next.tagName==='SELECT')next.value=value;}}
    if(Math.abs(window.scrollY-y)>3)window.scrollTo({top:y,behavior:'auto'});
  }
  function cancelFleetTrend(){
    fleetView.controller?.abort();fleetView.controller=null;fleetView.trend=null;fleetView.trendStatus='idle';fleetView.trendError='';fleetView.trendKey='';fleetView.trendYear='all';
  }
  function fleetTrendPlot(data){
    const m=fleetView.trendMetric, allYears=data.range?.period==='all';
    const years=[...new Set(data.series.map(x=>x.year).filter(Boolean))];
    const selected=data.series.filter(x=>!allYears||fleetView.trendYear==='all'||String(x.year)===fleetView.trendYear);
    const opts=[['flights','Voos'],['hours','Horas'],['distance','Distância']];
    const controls=`<div class="vpf2-fleet-trend-controls"><div class="vpf2-fleet-trend-toggle">${opts.map(([key,label])=>`<button type="button" data-fleet-trend-metric="${key}" class="${m===key?'is-active':''}" aria-pressed="${m===key}">${label}</button>`).join('')}</div>${allYears&&years.length>1?`<label>Ano<select id="vpf2-fleet-trend-year"><option value="all">Todos</option>${years.map(y=>`<option value="${esc(y)}"${String(y)===fleetView.trendYear?' selected':''}>${esc(y)}</option>`).join('')}</select></label>`:''}</div>`;
    if(!selected.length)return controls+'<p class="vpf2-fleet-empty">Sem intervalos para o filtro escolhido.</p>';
    const field=m==='hours'?'minutes':m==='distance'?'distance_nm':'flights';
    const coverage=m==='hours'?'with_minutes':m==='distance'?'with_distance':null;
    const format=m==='hours'?v=>pilotDuration(v):m==='distance'?v=>num(v,1)+' NM':v=>fmtInt.format(v)+' voos';
    const points=selected.map((b,i)=>({b,i, v:b.start>(data.today||now)&&!n(b.flights)?null:coverage&&n(b.flights)>0&&!n(b[coverage])?null:Math.max(0,n(b[field]))}));
    const max=Math.max(1,...points.map(x=>x.v??0))*1.12,left=54,right=922,top=14,bottom=210;
    const x=i=>points.length===1?left+(right-left)/2:left+(right-left)*i/(points.length-1);
    const y=v=>bottom-v/max*(bottom-top);
    const step=Math.max(1,Math.ceil(points.length/9));
    const grids=[0,1,2,3,4].map(i=>{const v=max*i/4,yy=y(v);return `<line x1="${left}" y1="${yy}" x2="${right}" y2="${yy}"/><text x="${left-9}" y="${yy+4}" text-anchor="end">${esc(m==='flights'?fmtInt.format(v):num(m==='hours'?v/60:v,1))}</text>`;}).join('');
    const plot=points.map((p,i)=>{if(p.v===null)return null;return {i,p,xx:x(i),yy:y(p.v)};});
    let current='',paths=[];for(const p of plot){if(!p){if(current)paths.push(current);current='';continue;}current+=(current?' L':'M')+p.xx.toFixed(1)+' '+p.yy.toFixed(1);}if(current)paths.push(current);
    const labels=points.filter((_,i)=>i%step===0||i===points.length-1).map(p=>`<text x="${x(p.i)}" y="${bottom+25}" text-anchor="middle">${esc(pilotBucketLabels(p.b,data.granularity,true).short)}</text>`).join('');
    const dots=plot.filter(Boolean).map(o=>`<circle cx="${o.xx.toFixed(1)}" cy="${o.yy.toFixed(1)}" r="4" fill="#6bdfdf" stroke="#09243a" stroke-width="1.5"><title>${esc(pilotBucketLabels(o.p.b,data.granularity,true).full)} · ${esc(format(o.p.v))}</title></circle>`).join('');
    const measured=points.filter(p=>p.v!==null),sum=measured.reduce((a,p)=>a+p.v,0);
    const gaps=points.filter(p=>p.v===null).length;
    return controls+`<div class="vpf2-fleet-trend-total"><strong>${esc(format(sum))}</strong><small>No recorte exibido${gaps?' · '+fmtInt.format(gaps)+' intervalos sem medição':''}</small></div><div class="vpf2-fleet-timeline-scroll"><svg viewBox="0 0 960 264" role="img" aria-label="Evolução temporal da frota: ${esc(m)}"><g class="vpf2-fleet-timeline-grid">${grids}${labels}</g><g fill="none" stroke="#60dedb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${paths.map(p=>`<path d="${p}"/>`).join('')}</g>${dots}</svg></div><p class="vpf2-fleet-note">Valores por período conforme a consulta operacional já existente; não representam a evolução de um modelo individual. Eixo de horas em horas, embora o dado original venha em minutos.</p>`;
  }
  function renderFleetTrend(){
    const el=$('vpf2-fleet-trend');if(!el)return;
    if(fleetView.trendStatus==='ready'&&fleetView.trend)el.innerHTML=fleetTrendPlot(fleetView.trend);
    else if(fleetView.trendStatus==='error')el.innerHTML=`<p class="vpf2-fleet-empty">${esc(fleetView.trendError)}</p><button class="vpf2-fleet-retry" data-fleet-trend-retry type="button">${ico('rotate-right')} Tentar novamente</button>`;
    else el.innerHTML='<p class="vpf2-fleet-empty">Consultando a evolução operacional da frota…</p>';
  }
  async function loadFleetTrend(force=false){
    if(state.topic!=='fleet'||state.loading||state.error||!state.data)return;
    const key=filterParams(detailContext()).toString();
    if(!force&&fleetView.trendStatus==='ready'&&fleetView.trendKey===key){renderFleetTrend();return;}
    fleetView.controller?.abort();fleetView.controller=null;fleetView.trend=null;fleetView.trendKey=key;fleetView.trendStatus='loading';fleetView.trendError='';renderFleetTrend();
    const cached=operationsView.cache.get(key)||fleetView.cache.get(key);
    if(!force&&cached&&Date.now()-cached.time<60000){fleetView.trend=cached.data;fleetView.trendStatus='ready';renderFleetTrend();return;}
    const ctl=new AbortController();fleetView.controller=ctl;
    const timer=setTimeout(()=>ctl.abort(),22000);
    try{
      const response=await fetch(API+'/operations?'+key,{cache:'no-store',signal:ctl.signal,headers:{accept:'application/json'}});
      if(!response.ok)throw Error('Não foi possível consultar a evolução (HTTP '+response.status+').');
      const data=await response.json();
      if(!Array.isArray(data?.series)||!data.summary||data.scope!==state.scope||data.range?.period!==state.period)throw Error('Resposta incompleta da evolução operacional.');
      if(fleetView.controller!==ctl||state.topic!=='fleet'||fleetView.trendKey!==key)return;
      if(fleetView.cache.size>=20)fleetView.cache.delete(fleetView.cache.keys().next().value);
      fleetView.cache.set(key,{data,time:Date.now()});fleetView.trend=data;fleetView.trendStatus='ready';renderFleetTrend();
    }catch(e){
      if(fleetView.controller!==ctl||state.topic!=='fleet'||fleetView.trendKey!==key)return;
      fleetView.trendStatus='error';fleetView.trendError=e?.name==='AbortError'?'Tempo limite de consulta da evolução.':e?.message||'Evolução indisponível.';renderFleetTrend();
    }finally{clearTimeout(timer);if(fleetView.controller===ctl)fleetView.controller=null;}
  }
  function routesModule(){
    const list=state.data.routes||[],rows=list.map(r=>[esc(`${r.origin} → ${r.destination}`),fmtInt.format(n(r.flights)),fmtInt.format(n(r.pilots)),r.rating==null?'—':num(r.rating,2),`${fmtInt.format(n(r.distance_nm))} NM`]);
    return detailGrid([metricCard('Rotas identificadas',fmtInt.format(list.length),'Até 40 rotas mais voadas'),metricCard('Rota mais utilizada',list[0]?`${list[0].origin} → ${list[0].destination}`:'—',`${fmtInt.format(n(list[0]?.flights))} voos`),metricCard('Pilotos da rota líder',fmtInt.format(n(list[0]?.pilots)),'Pilotos distintos')])+
      panel('Rotas mais voadas',table(['Rota','Voos','Pilotos','Rating médio','Distância total'],rows),'Os sentidos de ida e volta são contabilizados separadamente.');
  }
  function transportModule(){
    const s=state.data.overview,types=state.data.transport||[];
    const rows=types.map(x=>[esc(x.type),fmtInt.format(n(x.flights)),fmtInt.format(n(x.pax)),fmtInt.format(n(x.cargo))]);
    return detailGrid([metricCard('Passageiros transportados',fmtInt.format(n(s.pax)),'Somatório de passageiros efetivos'),metricCard('Carga transportada',fmtInt.format(n(s.cargo)),'Unidade registrada no NewSky'),metricCard('Voos de passageiros / outros',fmtInt.format(n(s.pax_flights)),'Tipo não classificado como cargo'),metricCard('Voos cargueiros',fmtInt.format(n(s.cargo_flights)),'Tipo Cargo no NewSky')])+
      panel('Passageiros e carga por operação',table(['Tipo','Voos','Passageiros','Carga'],rows),'Aeronaves de passageiros também podem transportar carga; as duas métricas não são excludentes.');
  }
  function financeModule(){
    const s=state.data.overview,margin=n(s.revenue)?n(s.balance)/n(s.revenue)*100:null;
    return detailGrid([metricCard('Receita virtual',currency(s.revenue),'Economia do NewSky'),metricCard('Despesas virtuais',currency(s.expenses),'Economia do NewSky'),metricCard('Penalidades virtuais',currency(s.penalties),'Economia do NewSky'),metricCard('Saldo virtual',currency(s.balance),`Margem calculada: ${margin==null?'—':num(margin,1)+'%'}`)])+
      panel('Movimentação da economia virtual',bars([['Receitas',s.revenue],['Despesas',s.expenses],['Penalidades',s.penalties],['Saldo',s.balance]],'#e2c27c'),'Valores informados pelo NewSky; não representam receitas nem despesas financeiras reais da Volar.');
  }
  function networksModule(){
    const s=state.data.overview,net=state.data.networks||[],sim=state.data.simulators||[];
    return detailGrid([metricCard('Voos com rede identificada',fmtInt.format(n(s.with_network)),`Cobertura: ${pct(s.with_network,s.flights)}`),metricCard('Voos com simulador identificado',fmtInt.format(n(s.with_simulator)),`Cobertura: ${pct(s.with_simulator,s.flights)}`),metricCard('Voos sem rede informada',fmtInt.format(Math.max(0,n(s.flights)-n(s.with_network))),'Não inferimos a rede do piloto')])+
      panel('Redes de voo',bars(net.map(x=>[x.name,x.flights]),'#89bfff'),'Classificação conforme o campo de rede do NewSky.')+
      panel('Simuladores',bars(sim.map(x=>[x.name,x.flights]),'#b49aff'),'Valores conforme identificados nos registros históricos.');
  }
  function dataModule(){
    const d=state.data,s=d.overview,availability=d.availability||{},sync=d.sync||[];
    const fmtDate=v=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(v.replace(' ','T')+(v.includes('Z')?'':'Z'))):'—';
    const rows=sync.map(x=>[esc(x.airline),esc(fmtDate(x.last_success_at)),fmtInt.format(n(x.consecutive_failures))]);
    return detailGrid([metricCard('Voos do período',fmtInt.format(n(s.flights)),'Encerrados e não excluídos'),metricCard('Pousos com métricas',fmtInt.format(n(s.landings)),`Cobertura ${pct(s.landings,s.flights)}`),metricCard('Com FPM disponível',fmtInt.format(n(s.with_fpm)),'Telemetria de pouso'),metricCard('Com rede identificada',fmtInt.format(n(s.with_network)),'Dados de conectividade'),metricCard('Com simulador',fmtInt.format(n(s.with_simulator)),'Dados de simulador'),metricCard('Dados atualizados',fmtDate(d.generated_at),'Consulta em tempo de execução')])+
      panel('Cobertura e completude',bars([['Voos encerrados',s.flights],['Pousos analisados',s.landings],['FPM disponível',s.with_fpm],['Simulador identificado',s.with_simulator],['Rede identificada',s.with_network]],'#77cbb9'),'O painel consulta diretamente as tabelas do D1 via Worker público somente leitura.')+
      panel('Sincronização por companhia',table(['Companhia','Última sincronização concluída','Falhas consecutivas'],rows),'O status refere-se à sincronização automática recente; as cargas históricas manuais não necessariamente atualizam esse horário.')+
      note(`Cobertura geral conhecida do D1: ${availability.first_flight?.slice(0,10)||'—'} a ${availability.last_flight?.slice(0,10)||'—'}. Datas em UTC no registro, exibidas em horário de Brasília quando detalhadas.`);
  }
  const modules={pilots:pilotsModule,landings:landingsModule,operations:operationsModule,fleet:fleetModule,routes:routesModule,transport:transportModule,finance:financeModule,networks:networksModule,data:dataModule};
  function renderDetail(){
    if(!state.topic)return;const t=topics.find(x=>x.id===state.topic);if(!t)return;
    $('vpf2-detail-icon').innerHTML=ico(t.icon);$('vpf2-detail-title').textContent=t.title;$('vpf2-detail-subtitle').textContent=t.description;
    $('vpf2-detail-range').textContent=`${companyLabel().toUpperCase()} · ${periodCaption().toUpperCase()}`;
    $('vpf2-detail-content').innerHTML=state.loading?note('Consultando os dados históricos do D1…'):state.error?note(state.error):!state.data?note('Aguardando dados.'):modules[state.topic]();
    $('vpf2-detail').hidden=false;enrichAvatars();
    if(state.topic==='landings'&&!state.loading&&!state.error&&state.data)loadLandings();
    if(state.topic==='operations'&&!state.loading&&!state.error&&state.data)loadOperations();
    if(state.topic==='fleet'&&!state.loading&&!state.error&&state.data)loadFleetTrend();
  }

  function customDatesValid(){
    const start=state.customStart,end=state.customEnd;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end))return 'Informe as duas datas.';
    const dateOK=s=>{const t=Date.parse(s+'T12:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s;};
    if(!dateOK(start)||!dateOK(end))return 'Informe datas válidas.';
    if(start>end)return 'A data inicial deve ser anterior ou igual à data final.';
    if(start<'2020-01-01'||end>now)return 'Selecione datas entre 01/01/2020 e hoje.';
    const days=Math.round((Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000)+1;
    if(days>1830)return 'O intervalo máximo é de 1.830 dias.';
    return null;
  }
  function renderCustomInputs(){
    const custom=$('vpf2-custom-range');
    if(!custom)return;
    custom.hidden=state.period!=='custom';
    if(custom.hidden)return;
    $('vpf2-custom-start').value=state.customStart;
    $('vpf2-custom-end').value=state.customEnd;
    $('vpf2-custom-start').max=now;
    $('vpf2-custom-end').max=now;
    const error=$('vpf2-custom-error');
    error.hidden=!state.customError;
    error.textContent=state.customError||'';
  }

  function renderFilters(){
    document.querySelectorAll('#vpf2-scopes button').forEach(x=>{const active=x.dataset.scope===state.scope;x.classList.toggle('is-active',active);x.setAttribute('aria-pressed',active);});
    document.querySelectorAll('#vpf2-periods button').forEach(x=>{const active=x.dataset.period===state.period;x.classList.toggle('is-active',active);x.setAttribute('aria-pressed',active);});
    const ref=$('vpf2-reference-caption');if(ref)ref.htmlFor='vpf2-'+(state.period==='day'?'day':state.period==='year'?'year':'month');
    $('vpf2-month').hidden=state.period!=='month';$('vpf2-day').hidden=state.period!=='day';$('vpf2-year').hidden=state.period!=='year';
    $('vpf2-dateblock').hidden=state.period==='all'||state.period==='custom';$('vpf2-filterbar').classList.toggle('is-all-period',state.period==='all');$('vpf2-filterbar').classList.toggle('is-custom-period',state.period==='custom');renderCustomInputs();
    renderHistoryRange();
    $('vpf2-month').value=state.month;$('vpf2-day').value=state.day;$('vpf2-year').value=state.year;
    const rangeLabel=$('vpf2-range-label'); if(rangeLabel) rangeLabel.textContent=`${companyLabel()} · ${periodCaption()}`;
  }
  function renderNotice(){const box=$('vpf2-data-notice');if(!box)return;
    box.innerHTML=state.period==='custom'&&!state.customApplied?`${ico('calendar-days')} <div><strong>Selecione seu intervalo.</strong> Defina as datas e clique em Aplicar período para consultar o D1.</div>`:state.loading?`${ico('spinner fa-spin')} <div><strong>Sincronizando leitura do painel...</strong> Consultando o D1 para atualizar os indicadores do período selecionado.</div>`:
      state.error?`${ico('triangle-exclamation')} <div><strong>${state.errorKind==='api_version'?'Filtro ainda não habilitado na API.':'Não foi possível atualizar os indicadores.'}</strong> ${esc(state.error)}</div>`:
      `${ico('database')} <div><strong>Banco de dados operacional.</strong> Atualizações sincronizadas automaticamente a cada 3 horas.</div>`;
  }
  function renderLoadingBar(){
    const bar=$('vpf2-loading-bar');
    if(bar)bar.hidden=!state.loading;
    const filters=$('vpf2-filterbar');
    if(filters)filters.setAttribute('aria-busy',state.loading?'true':'false');
  }
  function render(){renderFilters();renderLoadingBar();renderNotice();renderKPIs();renderComparison();syncChartSelection();if(state.topic)renderDetail();}
  async function load(){
    if(dedicated){loadDedicatedPilot();return;}
    cancelLandingRequest();landingView.page=1;cancelOperationsRequest();cancelFleetTrend();
    state.rankPage=1;
    state.chartSelection=null;
    if(state.period==='custom'&&!state.customApplied){
      ++state.sequence;abort?.abort();state.data=null;state.loading=false;state.error=null;state.errorKind=null;render();return;
    }
    const sequence=++state.sequence;
    abort?.abort();abort=new AbortController();
    const date=periodDate(),key=`${state.scope}/${state.period}/${date}`;
    const memo=cache.get(key);
    if(memo && Date.now()-memo.time<60000){
      // Dados ja em memoria: nao mostrar barra sem uma consulta real.
      state.data=memo.data;state.error=null;state.errorKind=null;state.loading=false;render();return;
    }
    const started=performance.now();
    state.loading=true;state.error=null;state.errorKind=null;state.data=null;render();
    const url=new URL(API);url.searchParams.set('scope',state.scope);url.searchParams.set('period',state.period);if(state.period==='custom'){url.searchParams.set('start',state.customStart);url.searchParams.set('end',state.customEnd);}else if(state.period!=='all')url.searchParams.set('date',date);
    try{
      const res=await fetch(url.toString(),{signal:abort.signal,cache:'no-store',headers:{accept:'application/json'}});
      if(!res.ok){
        let detail=null;
        try{detail=await res.json();}catch{}
        if(res.status===400 && state.period==='custom' && detail?.error==='invalid scope or period'){
          const error=new Error('O Worker publicado ainda não suporta o período Personalizado. Confira a versão atual do Worker em /health.');error.kind='api_version';throw error;
        }
        if(res.status===400 && state.period==='all' && detail?.error==='invalid scope or period'){
          const error=new Error('O Worker publicado não reconhece period=all. Confira a versão atual do Worker em /health.');
          error.kind='api_version';
          throw error;
        }
        const error=new Error(`API respondeu HTTP ${res.status}${typeof detail?.error==='string'?' · '+detail.error:''}`);
        error.kind='api_response';
        throw error;
      }
      const data=await res.json();if(!data?.overview || !data?.series)throw new Error('Resposta incompleta da API');
      if(sequence!==state.sequence)return;
      cache.set(key,{time:Date.now(),data});state.data=data;
      const min=data.availability?.first_flight?.slice(0,7),max=now.slice(0,7);
      if(min && /^\d{4}-\d{2}$/.test(min))$('vpf2-month').min=min;
      $('vpf2-month').max=max;
      const firstYear=Math.min(Number(state.year),Number(data.availability?.first_flight?.slice(0,4))||Number(now.slice(0,4))),lastYear=Math.max(Number(state.year),Number(now.slice(0,4)));
      $('vpf2-year').innerHTML=Array.from({length:Math.max(1,lastYear-firstYear+1)},(_,i)=>lastYear-i).map(y=>`<option value="${y}">${y}</option>`).join('');
    }catch(e){if(sequence!==state.sequence || e?.name==='AbortError')return;state.error=String(e?.message||e).slice(0,220);state.errorKind=e?.kind||null;}
    finally{
      if(sequence===state.sequence){
        // Uma consulta muito rapida ainda precisa de feedback perceptivel.
        const remaining=Math.max(0,320-(performance.now()-started));
        if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining));
        if(sequence===state.sequence){state.loading=false;render();}
      }
    }
  }
  function openTopic(id){if(!modules[id])return;state.topic=id;$('vpf2-overview').hidden=true;renderDetail();$('vpf2-detail').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});}
  function closeTopic(){cancelLandingRequest();cancelOperationsRequest();cancelFleetTrend();state.topic=null;$('vpf2-detail').hidden=true;$('vpf2-overview').hidden=false;$('vpf2-overview').scrollIntoView({behavior:'smooth',block:'start'});}
  root.addEventListener('click',e=>{
    const point=e.target.closest('[data-chart-point]');
    if(point && root.contains(point)){
      state.chartSelection={series:point.dataset.chartPoint,index:Number(point.dataset.pointIndex)};
      syncChartSelection();return;
    }
    if(state.topic==='fleet'){const bubble=e.target.closest?.('g[data-fleet-focus]');if(bubble){fleetView.focus=fleetView.focus===bubble.dataset.fleetFocus?'all':bubble.dataset.fleetFocus;refreshFleetControl('vpf2-fleet-focus',fleetView.focus);return;}}
    // O link usa navegação nativa: teclado, clique do meio e Ctrl+clique funcionam.
    const pilot=e.target.closest('tr[data-pilot-open]');
    if(pilot&&root.contains(pilot)){
      if(e.target.closest('a,button,input,select'))return;
      if(window.getSelection()?.toString())return;
      pilot.querySelector('a.vpf2-pilot-performance-btn')?.click();return;
    }
    const b=e.target.closest('button');if(!b||!root.contains(b))return;
    if(b.dataset.fleetFocus&&state.topic==='fleet'){fleetView.focus=fleetView.focus===b.dataset.fleetFocus?'all':b.dataset.fleetFocus;refreshFleetControl('vpf2-fleet-focus',fleetView.focus);return;}
    if(b.dataset.fleetTrendMetric&&state.topic==='fleet'&&['flights','hours','distance'].includes(b.dataset.fleetTrendMetric)){fleetView.trendMetric=b.dataset.fleetTrendMetric;renderFleetTrend();return;}
    if(b.hasAttribute('data-fleet-trend-retry')&&state.topic==='fleet'){loadFleetTrend(true);return;}
    if(b.id==='vpf2-pilot-share'){copyPilotLink();return;}
    if(b.hasAttribute('data-ops-retry')){loadOperations();return;}
    if(b.dataset.opsMode&&operationsView.data&&(Object.hasOwn(opsMetrics,b.dataset.opsMode)||b.dataset.opsMode==='combined')){operationsView.mode=b.dataset.opsMode;refreshOpsChart('data-ops-mode',b.dataset.opsMode);return;}
    if(b.dataset.opsBucket&&operationsView.data){operationsView.bucket=b.dataset.opsBucket;refreshOpsChart('data-ops-bucket',b.dataset.opsBucket);return;}
    if(b.dataset.landingPage){landingView.page=Number(b.dataset.landingPage);loadLandings();return;}
    if(b.hasAttribute('data-landing-retry')){loadLandings();return;}
    if(b.dataset.landingDetail){openLandingDetail(b.dataset.landingDetail);return;}
    if(b.id==='vpf2-landing-dialog-close'){$('vpf2-landing-dialog')?.close();return;}
    if(b.hasAttribute('data-pilot-retry')){if(individual)loadPilotDetails(individual);return;}
    if(b.dataset.rankPage){state.rankPage=Number(b.dataset.rankPage);refreshRankList(true);return;}
    if(b.dataset.pilotChartMode&&individual?.data){individual.chartMode=b.dataset.pilotChartMode;if(['distance','combined'].includes(individual.chartMode))ensureIndividualDistance(individual);refreshIndividualChart('data-pilot-chart-mode',b.dataset.pilotChartMode);return;}
    if(b.dataset.pilotBucket&&individual?.data){individual.bucket=b.dataset.pilotBucket;refreshIndividualChart('data-pilot-bucket',b.dataset.pilotBucket);return;}
    if(b.dataset.pilotExpand){toggleIndividualList(b.dataset.pilotExpand);return;}
    if(b.dataset.scope){state.scope=b.dataset.scope;load();return;}
    if(b.dataset.period){state.period=b.dataset.period;if(state.period==='custom')state.customApplied=false;state.customError=null;load();return;}
    if(b.id==='vpf2-custom-apply'){
      state.customStart=$('vpf2-custom-start').value;state.customEnd=$('vpf2-custom-end').value;
      state.customError=customDatesValid();if(state.customError){state.customApplied=false;load();return;}
      state.customApplied=true;if(dedicated){state.day=state.customEnd;state.month=state.day.slice(0,7);state.year=state.day.slice(0,4);}load();return;
    }
    if(b.dataset.topic){openTopic(b.dataset.topic);return;}
    if(b.id==='vpf2-back'){closeTopic();return;}
  });
  root.addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!==' ')return;
    if(state.topic==='fleet'&&e.target.matches?.('g[data-fleet-focus]')){e.preventDefault();fleetView.focus=fleetView.focus===e.target.dataset.fleetFocus?'all':e.target.dataset.fleetFocus;refreshFleetControl('vpf2-fleet-focus',fleetView.focus);return;}
    const point=e.target.closest('.vpf2-point-hit[data-chart-point]');
    if(!point||!root.contains(point))return;
    e.preventDefault();point.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  });
  root.addEventListener('input',e=>{
    if(e.target.id==='vpf2-landing-search'){debounceLandingSearch(e.target.value);return;}
    if(e.target.id==='vpf2-rank-search'){state.rankQuery=e.target.value;state.rankPage=1;refreshRankList();}
  });
  root.addEventListener('change',e=>{
    if(state.topic==='fleet'&&e.target.id==='vpf2-fleet-metric'&&Object.hasOwn(fleetMetrics,e.target.value)){fleetView.metric=e.target.value;refreshFleetControl(e.target.id,e.target.value);return;}
    if(state.topic==='fleet'&&e.target.id==='vpf2-fleet-top'&&['5','10','all'].includes(e.target.value)){fleetView.top=e.target.value;refreshFleetControl(e.target.id,e.target.value);return;}
    if(state.topic==='fleet'&&e.target.id==='vpf2-fleet-order'&&['asc','desc'].includes(e.target.value)){fleetView.order=e.target.value;refreshFleetControl(e.target.id,e.target.value);return;}
    if(state.topic==='fleet'&&e.target.id==='vpf2-fleet-focus'){fleetView.focus=e.target.value;refreshFleetControl(e.target.id,e.target.value);return;}
    if(state.topic==='fleet'&&e.target.id==='vpf2-fleet-bubble-range'&&['all','short','medium','long'].includes(e.target.value)){fleetView.bubbleRange=e.target.value;refreshFleetControl(e.target.id,e.target.value);return;}
    if(state.topic==='fleet'&&e.target.id==='vpf2-fleet-trend-year'){fleetView.trendYear=e.target.value;renderFleetTrend();return;}
    if(e.target.id==='vpf2-ops-year'&&operationsView.data){operationsView.year=e.target.value;operationsView.bucket=null;refreshOpsChart();$('vpf2-ops-year')?.focus({preventScroll:true});return;}
    if(e.target.id==='vpf2-landing-status'){landingView.status=e.target.value;landingView.page=1;loadLandings();return;}
    if(e.target.id==='vpf2-pilot-year'&&individual?.data){
      individual.year=e.target.value;individual.bucket=null;refreshIndividualChart();$('vpf2-pilot-year')?.focus({preventScroll:true});return;
    }
    if(e.target.id==='vpf2-custom-start'||e.target.id==='vpf2-custom-end'){
      state.customStart=$('vpf2-custom-start').value;state.customEnd=$('vpf2-custom-end').value;
      state.customApplied=false;state.customError=null;load();return;
    }
    if(e.target.id==='vpf2-month'){state.month=e.target.value||now.slice(0,7);if(dedicated){state.year=state.month.slice(0,4);state.day=state.month===now.slice(0,7)?now:state.month+'-01';}load();}
    if(e.target.id==='vpf2-day'){state.day=e.target.value||now;if(dedicated){state.month=state.day.slice(0,7);state.year=state.day.slice(0,4);}load();}
    if(e.target.id==='vpf2-year'){state.year=e.target.value||now.slice(0,4);if(dedicated){state.month=state.year===now.slice(0,4)?now.slice(0,7):state.year+'-01';state.day=state.year===now.slice(0,4)?now:state.year+'-01-01';}load();}
    if(e.target.id==='vpf2-rank-metric'){state.rankingMetric=e.target.value;state.rankPage=1;renderDetail();$('vpf2-rank-metric')?.focus({preventScroll:true});}
  });
  async function loadAvatars(){
    const sources=[['vvx','/dados_pilotos'],['vax','/dados_cadetes']];
    const results=await Promise.allSettled(sources.map(([,path])=>fetch(path,{cache:'no-store',signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():null)));
    rosterComplete=true;
    results.forEach((r,i)=>{
      const key=sources[i][0];
      if(r.status!=='fulfilled'||r.value?.error||!Array.isArray(r.value?.dados)){rosterComplete=false;return;}
      for(const p of r.value.dados){
        if(!p?._id){rosterComplete=false;continue;}
        const id=String(p._id);
        if(!pilotRoster.has(id))pilotRoster.set(id,{});
        const record=pilotRoster.get(id);
        if(record[key]){rosterComplete=false;continue;}
        record[key]=p;
        if(typeof p.avatar==='string'&&p.avatar&&p.avatar!=='default')avatars.set(id,p.avatar);
      }
    });
    if(state.topic==='pilots'&&state.data&&!state.loading){
      const search=$('vpf2-rank-search'),editing=!!search&&document.activeElement===search;
      const cursor=editing?search.selectionStart:null;
      renderDetail();
      if(editing){const next=$('vpf2-rank-search');next?.focus({preventScroll:true});if(cursor!=null)try{next.setSelectionRange(cursor,cursor);}catch{}}
      
    }else if(dedicated){updatePilotIdentity();loadPilotHistoricalIdentity();}
    else enrichAvatars();
  }
  function enrichAvatars(){root.querySelectorAll('.vpf2-avatar[data-pilot-id]').forEach(el=>{if(el.querySelector('img'))return;const av=avatars.get(el.dataset.pilotId);if(!av)return;const img=document.createElement('img');img.alt='';img.loading='lazy';img.src='https://newsky.app/api/pilot/avatar/'+encodeURIComponent(av);img.onerror=()=>img.remove();el.appendChild(img);});}
  if(dedicated){initDedicatedPilot();}
  else{
    const q=new URLSearchParams(location.search);
    if(q.get('topic')==='pilots'){
      readPageFilters(q);state.topic='pilots';$('vpf2-overview').hidden=true;
      const lastYear=Math.max(Number(now.slice(0,4)),Number(state.year));
      $('vpf2-year').innerHTML=Array.from({length:lastYear-2019},(_,i)=>lastYear-i).map(y=>`<option value="${y}">${y}</option>`).join('');
    }
    renderTopics();load();loadAvatars().catch(()=>{});
  }
})();