/* VOLAR Performance Center V2.0 — D1 LIVE / Fase de integracao
   Preserva o layout de cards e 9 centros de inteligencia da V2.0 Preview 1.
   Dados: GET /performance-v2 no Worker; nenhuma estatistica e simulada.
*/
(() => {
  'use strict';
  const root=document.getElementById('vpf2');if(!root)return;
  const $=id=>document.getElementById(id);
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
  const state={scope:'all',period:'month',month:now.slice(0,7),day:now,year:now.slice(0,4),customStart:now.slice(0,7)+'-01',customEnd:now,customApplied:false,customError:null,chartSelection:null,topic:null,rankingMetric:'hours',loading:false,data:null,error:null,sequence:0};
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
    {id:'operations',title:'Operações de Voo',description:'Horas, distância, atrasos e combustível.',icon:'gauge-high',accent:'#5bdad6',tag:'FLIGHT OPERATIONS'},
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
  function pilotsModule(){
    if(!Array.isArray(state.data?.pilotRankings))return note('A nova classificação precisa da API do Worker V1.4.4. Confira a versão publicada antes de atualizar a página.');
    const list=state.data.pilotRankings;
    const key=state.rankingMetric;
    const ranked=rankPilots(list,key),metric=pilotMetrics[key];
    const cols=['hours','flights','distance','rating'];
    const leader=ranked.filter(x=>x.position===1);
    const rated=list.filter(p=>n(p.rating_count)>0&&p.rating!=null);
    const totalRated=rated.reduce((a,p)=>a+n(p.rating_count),0);
    const avg=totalRated?rated.reduce((a,p)=>a+n(p.rating_sum),0)/totalRated:null;
    const select=`<div class="vpf2-rank-controls"><div><span class="vpf2-rank-count">${fmtInt.format(ranked.length)} ${ranked.length===1?'piloto classificado':'pilotos classificados'}</span><p>Empates compartilham a posição.${key==='rating'?' Mínimo de 10 voos com rating válido.':''}</p></div>
      <label for="vpf2-rank-metric">Classificar por<select id="vpf2-rank-metric">${cols.map(k=>`<option value="${k}" ${k===key?'selected':''}>${esc(pilotMetrics[k].label)}${k==='rating'?' (mín. 10 voos avaliados)':''}</option>`).join('')}</select></label></div>`;
    const rows=ranked.map(({p,position})=>[
      `<span class="vpf2-rank-position ${position<=3?'vpf2-rank-medal vpf2-rank-medal-'+position:''}">${position}º</span>`,
      `<span class="vpf2-pilot-name">${avatar(p)} <span>${esc(pilotName(p))}</span></span>`,
      pilotMembership(p),
      esc(fmtInt.format(n(p.flights))),
      esc(pilotDuration(p.minutes)),
      esc(`${num(n(p.distance_nm),1)} NM`),
      p.rating==null?'—':`<span title="${esc(fmtInt.format(n(p.rating_count))+' voos avaliados')}"${n(p.rating_count)<10?' class="vpf2-rating-insufficient"':''}>${esc(num(p.rating,2))}</span>`,
      starBadge(p)
    ]);
    const rankTable=table(['Pos.','Piloto','Vínculo','Voos','Horas de voo','Distância','Rating','Experiência Volar'],rows);
    const extras=`<p class="vpf2-rank-footnote">Estrelas: uma a cada 100 horas acumuladas na VVX + VAX, independentemente dos filtros. A indicação D1 identifica uma estimativa baseada no histórico disponível, quando o total oficial do cadastro não está disponível.</p>`;
    return detailGrid([
      metricCard('Pilotos ativos no período',fmtInt.format(list.length),'Pilotos com decolagem registrada'),
      metricCard('Líder · '+metric.label,leader.length>1?`${leader.length} pilotos empatados`:leader[0]?pilotName(leader[0].p):'—',leader[0]?metric.format(leader[0].value):'Nenhum piloto elegível'),
      metricCard('Rating médio',avg===null?'—':num(avg,2),`${fmtInt.format(totalRated)} voos avaliados · ratings de 0 a 10`)
    ])+
      `<section class="vpf2-detail-panel vpf2-ranking-panel"><h3>${ico('trophy')} Pilot Leaderboard</h3>${select}${pilotPodium(ranked,key)}${rankTable}${extras}</section>`+
      `<section class="vpf2-detail-panel vpf2-hall-panel"><h3>${ico('award')} Hall of Excellence</h3><p>Destaques de ${esc(companyLabel())} · ${esc(periodCaption())}</p>${hallOfExcellence(list)}</section>`;
  }
  function landingsModule(){
    const s=state.data.overview,rows=(state.data.bestLandings||[]).map(x=>[esc(`${x.airline}${x.flight_number||''}`),esc(x.pilot_name||'—'),x.fpm==null?'—':`${fmtInt.format(n(x.fpm))} FPM`,x.g==null?'—':`${num(x.g,2)} G`,esc(x.quality||'Não avaliado'),esc(x.status==='excellent'?'Excelente':x.status==='penalty'?'Penalizado':'Não verificado')]);
    return detailGrid([metricCard('Pousos com métricas',fmtInt.format(n(s.landings)),`Cobertura: ${pct(s.landings,s.flights)} dos voos`),metricCard('Média de toque',s.avg_fpm==null?'—':`${fmtInt.format(n(s.avg_fpm))} FPM`,'Somente registros com FPM'),metricCard('Força G média',s.avg_g==null?'—':`${num(s.avg_g,2)} G`,'Somente registros com G-Force'),metricCard('Toques excelentes',fmtInt.format(n(s.excellent)),'Classificação original NewSky'),metricCard('Pousos penalizados',fmtInt.format(n(s.penalized)),'Classificação original NewSky'),metricCard('Sem métricas',fmtInt.format(Math.max(0,n(s.flights)-n(s.landings))),'Cobertura ainda em ampliação')])+
      panel('Pousos mais recentes com métricas',table(['Voo','Piloto','FPM','G-Force','Avaliação','Situação'],rows),'Até 20 voos do período selecionado. Sem inventar classificação a partir de FPM ou G-Force.')+
      note('Voos sem telemetria de pouso continuam contabilizados nas operações, mas não na média de FPM e força G.');
  }
  function operationsModule(){
    const s=state.data.overview;
    const hours=n(s.hours),avg=n(s.flights)?hours/n(s.flights):null;
    return detailGrid([metricCard('Voos encerrados',fmtInt.format(n(s.flights)),'Sem voos em andamento'),metricCard('Horas voadas',duration(s.hours),'Duração informada pelo NewSky'),metricCard('Duração média',avg==null?'—':`${num(avg*60,0)} min`,'Por voo encerrado'),metricCard('Distância percorrida',`${fmtInt.format(n(s.distance_nm))} NM`,'Somatório histórico'),metricCard('Voos com atraso',fmtInt.format(n(s.delayed_flights)),`Em ${pct(s.delayed_flights,s.flights)} dos voos`),metricCard('Combustível utilizado',fmtInt.format(n(s.fuel)),'Unidade original do NewSky')])+
      panel('Perfil dos voos',bars([['Voos de passageiros / outros',s.pax_flights],['Voos cargueiros',s.cargo_flights],['Partidas atrasadas',s.delayed_flights]],'#56d6d6'),'O status de voo encerrado é determinado pelo registro do NewSky no D1.');
  }
  function fleetModule(){
    const list=state.data.fleet||[],rows=list.map(x=>[esc(x.model),fmtInt.format(n(x.flights)),duration(x.hours),`${fmtInt.format(n(x.distance_nm))} NM`,fmtInt.format(n(x.aircraft)),x.rating==null?'—':num(x.rating,2)]);
    return detailGrid([metricCard('Modelos identificados',fmtInt.format(list.length),'Até 30 modelos ordenados por voos'),metricCard('Modelo mais voado',list[0]?.model||'—',`${fmtInt.format(n(list[0]?.flights))} voos`),metricCard('Mais horas',([...list].sort((a,b)=>n(b.hours)-n(a.hours)))[0]?.model||'—','Modelo com maior tempo acumulado')])+
      panel('Modelos por atividade',bars(list.slice(0,10).map(v=>[v.model,v.flights]),'#89bfff'),'Comparativo de voos realizados por código ICAO do modelo.')+
      panel('Desempenho por aeronave',table(['Modelo','Voos','Horas','Distância','Matrículas','Rating'],rows),'Matrículas distintas identificadas nos registros do NewSky.');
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
      const firstYear=Number(data.availability?.first_flight?.slice(0,4))||Number(now.slice(0,4)),lastYear=Number(now.slice(0,4));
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
  function closeTopic(){state.topic=null;$('vpf2-detail').hidden=true;$('vpf2-overview').hidden=false;$('vpf2-overview').scrollIntoView({behavior:'smooth',block:'start'});}
  root.addEventListener('click',e=>{
    const point=e.target.closest('[data-chart-point]');
    if(point && root.contains(point)){
      state.chartSelection={series:point.dataset.chartPoint,index:Number(point.dataset.pointIndex)};
      syncChartSelection();return;
    }
    const b=e.target.closest('button');if(!b||!root.contains(b))return;
    if(b.dataset.scope){state.scope=b.dataset.scope;load();return;}
    if(b.dataset.period){state.period=b.dataset.period;if(state.period==='custom')state.customApplied=false;state.customError=null;load();return;}
    if(b.id==='vpf2-custom-apply'){
      state.customStart=$('vpf2-custom-start').value;state.customEnd=$('vpf2-custom-end').value;
      state.customError=customDatesValid();if(state.customError){state.customApplied=false;load();return;}
      state.customApplied=true;load();return;
    }
    if(b.dataset.topic){openTopic(b.dataset.topic);return;}
    if(b.id==='vpf2-back'){closeTopic();return;}
  });
  root.addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!==' ')return;
    const point=e.target.closest('.vpf2-point-hit[data-chart-point]');
    if(!point||!root.contains(point))return;
    e.preventDefault();point.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  });
  root.addEventListener('change',e=>{
    if(e.target.id==='vpf2-custom-start'||e.target.id==='vpf2-custom-end'){
      state.customStart=$('vpf2-custom-start').value;state.customEnd=$('vpf2-custom-end').value;
      state.customApplied=false;state.customError=null;load();return;
    }
    if(e.target.id==='vpf2-month'){state.month=e.target.value||now.slice(0,7);load();}
    if(e.target.id==='vpf2-day'){state.day=e.target.value||now;load();}
    if(e.target.id==='vpf2-year'){state.year=e.target.value||now.slice(0,4);load();}
    if(e.target.id==='vpf2-rank-metric'){state.rankingMetric=e.target.value;renderDetail();}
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
    if(state.topic==='pilots'&&state.data&&!state.loading)renderDetail();else enrichAvatars();
  }
  function enrichAvatars(){root.querySelectorAll('.vpf2-avatar[data-pilot-id]').forEach(el=>{if(el.querySelector('img'))return;const av=avatars.get(el.dataset.pilotId);if(!av)return;const img=document.createElement('img');img.alt='';img.loading='lazy';img.src='https://newsky.app/api/pilot/avatar/'+encodeURIComponent(av);img.onerror=()=>img.remove();el.appendChild(img);});}
  renderTopics();load();loadAvatars().catch(()=>{});
})();