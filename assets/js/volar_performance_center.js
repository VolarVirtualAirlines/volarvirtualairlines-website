/* VOLAR PERFORMANCE CENTER V1.2.13 — Landing Performance Intelligence: avaliação compacta */
 document.addEventListener('DOMContentLoaded', () => {
 'use strict';
 const $=id=>document.getElementById(id), esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=v=>v==null||v===''||!['number','string'].includes(typeof v)||!Number.isFinite(Number(v))||Number(v)<0?null:Number(v);
 const rating=v=>{const n=num(v);return n!==null&&n<=10?n:null;};
 const fmt=v=>v==null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:1}), time=v=>v==null?'—':`${fmt(Math.floor(v/60))}h ${String(Math.floor(v%60)).padStart(2,'0')}min`, score=v=>v==null?'—':v.toFixed(2), pct=(v,t)=>t>0?`${fmt(v/t*100)}%`:'—';
 const keys=['vvx','vax'], urls={vvx:'/dados_pilotos',vax:'/dados_cadetes'};
 let pilots=[], available={}, issues={}, profiles=new Map(), busy=false, profileBusy=false;
 const minFlights=10;
 let profileState="idle", profileFailures=new Map();
 let rankExpanded=false, aircraftExpanded=false, rankChartExpanded=false;
 const selected=()=> $('scope').value;
 const entries=(p,scope=selected())=> (scope==='all'?keys:[scope]).map(k=>p[k]).filter(Boolean);
 const name=p=>entries(p,'all').map(x=>x.fullname).find(x=>typeof x==='string'&&x.trim())||'Piloto Volar';
 const sum=(p,f,scope=selected())=>entries(p,scope).reduce((a,x)=>a+(num(x.stats?.[f])??0),0);
 const join=(p,scope=selected())=>{const d=entries(p,scope).map(x=>Date.parse(x.createdAt)).filter(Number.isFinite);return d.length?Math.min(...d):null;};
 const tag=p=>p.vvx&&p.vax?'VVX + VAX':p.vvx?'VVX':'VAX';
 const star=p=>Math.floor(sum(p,'time','all')/6000);
 const starText=n=>n>5?'★ × '+n:'★'.repeat(n)||'—';
 const current=()=>pilots.filter(p=>entries(p).length);
 const scopeOK=()=>selected()==='all'?keys.every(k=>available[k]&&!issues[k]):available[selected()]&&!issues[selected()];
 const sourceOK=()=>keys.every(k=>available[k]&&!issues[k]);
 const setSource=(k,state)=>{const el=$('source-'+k);el.className=state;el.textContent='● '+(k==='newsky'?'NewSky':k.toUpperCase());el.title=state==='online'?'Fonte disponível':state==='offline'?'Fonte indisponível':state==='partial'?'Dados parciais':state==='idle'?'Aguardando fontes':'Consultando';el.setAttribute('aria-label',k.toUpperCase()+': '+el.title);};
 const row=(label,value)=>`<div class="vpf-row"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
 const note=s=>`<p><small>${esc(s)}</small></p>`;
 const profileNotice=(list, purpose)=>{
   const pending=list.filter(p=>!profiles.has(p.id));
   if(!pending.length)return '';
   if(profileBusy||profileState==='idle')return note('Consultando perfis NewSky…');
   if(pending.some(p=>profileFailures.get(p.id)===401)||profileState==='unauth')return `<div class="vpf-auth"><i class="fas fa-lock" aria-hidden="true"></i><strong>Conecte-se ao NewSky</strong><small>${esc(purpose)}. Após entrar, retorne e clique em Atualizar dados.</small><a href="https://newsky.app/" target="_blank" rel="noopener noreferrer">Acessar NewSky ↗</a></div>`;
   if(pending.some(p=>profileFailures.get(p.id)===403))return note('O NewSky não autorizou alguns perfis. Os dados disponíveis foram preservados.');
   if(profileState==='limited')return note('Limite de consultas atingido. Tente atualizar os dados mais tarde.');
   return note('Alguns perfis não puderam ser consultados. Verifique a conexão e tente Atualizar dados.');
 };
 const bars=(items,total)=>items.map(([label,v])=>row(label,`${fmt(v)} · ${v===null?'—':pct(v,total)}`)+`<div class="vpf-bar"><span style="width:${v!==null&&total>0?Math.max(0,Math.min(100,v/total*100)):0}%"></span></div>`).join('');
 // Gráficos nativos, sem dependências externas; valores sempre derivados dos dados.
 const colors=['#52dbe5','#b49aef','#eab967','#7a9dbb','#69d9a2'];
 function donut(items,total){
   if(!(total>0))return note('Sem voos conciliados para representar.');
   let offset=0;const circumference=2*Math.PI*65;
   const arcs=items.map(([label,v],i)=>{const start=offset;offset+=v/total;return `<circle cx="90" cy="90" r="65" fill="none" stroke="${colors[i]}" stroke-width="24" stroke-dasharray="${v/total*circumference} ${circumference}" stroke-dashoffset="${-start*circumference}" transform="rotate(-90 90 90)"><title>${esc(label)}: ${fmt(v)} (${pct(v,total)})</title></circle>`;}).join('');
   return `<div class="vpf-donut-layout"><svg class="vpf-donut" viewBox="0 0 180 180" role="img" aria-label="${esc(items.map(([l,v])=>l+': '+fmt(v)).join('; '))}"><circle cx="90" cy="90" r="65" fill="none" stroke="#29465c" stroke-width="24"/>${arcs}<text x="90" y="88" text-anchor="middle" class="vpf-donut-total">${fmt(total)}</text><text x="90" y="107" text-anchor="middle" class="vpf-donut-label">VOOS</text></svg><div class="vpf-legend">${items.map(([l,v],i)=>`<div><span class="vpf-dot" style="background:${colors[i]}"></span><span>${esc(l)}</span><strong>${fmt(v)} <small>· ${pct(v,total)}</small></strong></div>`).join('')}</div></div>`;
 }
 function columns(items,total){const max=Math.max(1,...items.map(x=>x[1]));return `<div class="vpf-columns" role="img" aria-label="${esc(items.map(([l,v])=>l+': '+v).join('; '))}">${items.map(([l,v],i)=>`<div class="vpf-column"><strong>${fmt(v)}</strong><div class="vpf-column-track"><span style="height:${v/max*100}%"></span></div><small title="${esc(l)}">${i===0?'0':i===6?'6+':i}★</small><small>${pct(v,total)}</small></div>`).join('')}</div>`;}
 function rankChart(r,key,m){if(!r.length)return note('Nenhum piloto elegível.');const top=rankChartExpanded?r:r.slice(0,5);const values=top.map(x=>key==='seniority'?Math.max(0,(Date.now()+x.v)/86400000):x.v);const max=key.endsWith('Rating')?10:Math.max(1,...values);return note(m[0]+((rankChartExpanded?' · Lista completa':' · Top '+top.length)+(key==='seniority'?' · barras em dias de vínculo':'')))+`<div class="vpf-rank-bars">${top.map((x,i)=>`<div class="vpf-rank-item"><div><span>${x.pos}º ${esc(name(x.p))}</span><strong>${esc(m[2](x.v))}</strong></div><div class="vpf-rank-track"><span style="width:${Math.min(100,values[i]/max*100)}%;background:${x.pos===1?'#efd18c':'#52dbe5'}"></span></div></div>`).join('')}</div>`;}
 function counters(x,kind){const s=x.stats||{}, f=num(s.flights), a=num(kind==='net'?s.online?.ivao:s.schedules), b=num(kind==='net'?s.online?.vatsim:s.charters);if(f===0&&!(a>0)&&!(b>0))return [0,0,0,0];if(f===null||a===null||b===null||a+b>f)return null;return [a,b,f-a-b,f];}
 function distribution(list,kind){const totals=[0,0,0,0];let valid=0,missing=0;for(const p of list)for(const x of entries(p)){const c=counters(x,kind);if(!c){missing++;continue;}valid++;c.forEach((v,i)=>totals[i]+=v);}return {totals,valid,missing};}
 function network(p,key){let n=0;for(const x of entries(p)){const s=x.stats||{};const f=num(s.flights);const v=key==='newsky'?counters(x,'net')?.[2]:num(s.online?.[key]);if(v==null){if(f===0)continue;return null;}if(f!==null&&v>f)return null;n+=v;}return n;}
 const metrics={time:['Horas de voo',p=>sum(p,'time'),time],flights:['Voos realizados',p=>sum(p,'flights'),fmt],dist:['Distância',p=>sum(p,'dist'),v=>fmt(v)+' NM'],vvxRating:['Rating VVX',p=>selected()!=='vax'&&num(p.vvx?.stats?.flights)>=minFlights?rating(p.vvx?.stats?.rating):null,score],vaxRating:['Rating VAX',p=>selected()!=='vvx'&&num(p.vax?.stats?.flights)>=minFlights?rating(p.vax?.stats?.rating):null,score],globalRating:['Rating Geral NewSky',p=>num(profiles.get(p.id)?.flights)>=minFlights?rating(profiles.get(p.id)?.rating):null,score],ivao:['Voos IVAO',p=>network(p,'ivao'),fmt],vatsim:['Voos VATSIM',p=>network(p,'vatsim'),fmt],newsky:['Voos NEWSKY',p=>network(p,'newsky'),fmt],seniority:['Membro desde',p=>{const d=join(p);return d===null?null:-d;},v=>new Date(-v).toLocaleDateString('pt-BR')]};
 function ranked(list,key){const m=metrics[key];return list.map(p=>({p,v:m[1](p)})).filter(x=>x.v!==null&& (key==='seniority'||key.endsWith('Rating')||x.v>0)).sort((a,b)=>b.v-a.v||name(a.p).localeCompare(name(b.p),'pt-BR')||a.p.id.localeCompare(b.p.id)).map((x,i,a)=>({...x,pos:i>0&&x.v===a[i-1].v?null:i+1})).reduce((a,x)=>{if(x.pos===null)x.pos=a.at(-1).pos;a.push(x);return a;},[]);}
 const profileName=p=>{const av=entries(p,'all').map(x=>x.avatar).find(x=>typeof x==='string'&&x&&x!=='default');const initial=name(p).split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();return `<div class="vpf-avatar">${esc(initial)}${av?`<img alt="" loading="lazy" src="https://newsky.app/api/pilot/avatar/${encodeURIComponent(av)}">`:''}</div>`;};
 function render(){
 const list=current(), scope=selected(), key=$('metric').value, m=metrics[key], ok=scopeOK(), has=scope==='all'?keys.some(k=>available[k]):available[scope];
 const agg=f=>list.reduce((a,p)=>a+sum(p,f),0);const rr=list.flatMap(p=>entries(p)).filter(x=>num(x.stats?.flights)>0).map(x=>rating(x.stats?.rating)).filter(v=>v!==null);const mean=rr.length?rr.reduce((a,b)=>a+b,0)/rr.length:null;
 const n=distribution(list,'net'), o=distribution(list,'ops');
 const kpis=[['Pilotos vinculados',fmt(list.length)],['Horas acumuladas',time(agg('time'))],['Voos realizados',fmt(agg('flights'))],['Média dos ratings por vínculo',score(mean)],['Milhas voadas',fmt(agg('dist'))+' NM'],['Voos IVAO',n.valid?fmt(n.totals[0]):'—',n.missing>0]];
 $('kpis').innerHTML=kpis.map(([l,v,incomplete])=>`<div class="vpf-kpi"><strong>${esc(has?v:'—')}</strong><small>${esc(l)}${!ok||incomplete?' · parcial':''}</small></div>`).join('');
 const r=ranked(list,key), flightRanks=ranked(list,'flights');
 $('rank-chart').innerHTML=(has?rankChart(flightRanks,'flights',metrics.flights):note('Fonte indisponível.'))+(!ok?note('Dados parciais — ranking não definitivo.'): '');
 $('metric-head').textContent=m[0]; $('rank-chart-toggle').hidden=flightRanks.length<=5; $('rank-chart-toggle').textContent=rankChartExpanded?'Ver menos':'Ver lista completa ('+flightRanks.length+')'; $('rank-chart-toggle').setAttribute('aria-expanded',String(rankChartExpanded&&flightRanks.length>5));
 $('ranking-note').textContent=(key.endsWith('Rating')?`Mínimo de ${minFlights} voos no mesmo escopo do rating. `:'')+(key==='globalRating'?'Rating de todas as companhias NewSky; somente perfis autorizados. ':'')+(!ok?'Dados parciais — ranking não definitivo. ':'')+(key==='globalRating'?`${list.filter(p=>profiles.has(p.id)).length}/${list.length} perfis disponíveis. `:'')+`${r.length} pilotos classificados. Empates compartilham a posição.`;
 const leaders=r.slice(0,3); if(leaders.length===3) [leaders[0],leaders[1]]=[leaders[1],leaders[0]];$('podium').innerHTML=leaders.map(x=>`<div class="vpf-medal ${x.pos===1?'first':x.pos===2?'second':x.pos===3?'third':''}"><b>${x.pos}º LUGAR</b>${profileName(x.p)}<span>${esc(name(x.p))}</span><strong>${esc(m[2](x.v))}</strong><small>${esc(tag(x.p))}</small></div>`).join('');
 $('ranking').innerHTML=r.length?(rankExpanded?r:r.slice(0,5)).map(x=>`<tr><td class="${x.pos<=3?'vpf-gold':''}">${x.pos}º</td><td>${esc(name(x.p))}</td><td>${esc(tag(x.p))}</td><td>${esc(m[2](x.v))}</td><td class="vpf-gold">${esc(starText(star(x.p)))}${!sourceOK()?' · parcial':''}</td></tr>`).join(''):`<tr><td colspan="5">${has?'Nenhum piloto elegível para este ranking.':'Fonte indisponível.'}</td></tr>`;
 $('rank-toggle').hidden=r.length<=5; $('rank-toggle').textContent=rankExpanded?'Ver menos':'Ver ranking completo ('+r.length+')'; $('rank-toggle').setAttribute('aria-expanded',String(rankExpanded));
 const showDist=(d,labels,extra)=>d.valid?donut(labels.map((l,i)=>[l,d.totals[i]]),d.totals[3])+row('Voos contabilizados',fmt(d.totals[3]))+note(`${extra} ${d.missing?d.missing+' vínculos com dados incompletos não entram neste gráfico. ':''}${!ok?'Fonte parcial.':''}`):note('Contadores completos não disponíveis.');
 $('networks').innerHTML=showDist(n,['IVAO','VATSIM','NEWSKY'],'NEWSKY: voos sem registro na IVAO ou VATSIM (calculados por diferença).');
 $('operations').innerHTML=showDist(o,['Scheduled','Charter','Outros voos'],'Outros voos: operações não classificadas como regulares ou charter.');
 const groups=[0,1,2,3,4,5,6].map(i=>[i===0?'Sem estrela':i===6?'6 ou mais estrelas':i+' '+(i===1?'estrela':'estrelas'),list.filter(p=>i===6?star(p)>=6:star(p)===i).length]);
 $('stars').innerHTML=has?columns(groups,list.length)+note('Cada estrela representa 100 horas completas na VVX e VAX somadas.'+(!sourceOK()?' Experiência parcial.':'')):note('Dados indisponíveis.');
 $('hall').innerHTML=`<div class="vpf-honors">${[['Master of Flight Hours','Mais horas de voo','time','clock'],['Master of Flight Operations','Mais voos realizados','flights','plane-departure'],['Excellence · VVX','Melhor rating VVX','vvxRating','award'],['Excellence · VAX','Melhor rating VAX','vaxRating','graduation-cap'],['IVAO Ambassador','Mais voos na IVAO','ivao','tower-broadcast'],['Beyond Horizons','Maior distância percorrida','dist','globe']].map(([title,desc,k,icon])=>{const a=ranked(list,k);return `<div class="vpf-honor"><i class="fas fa-${icon}" aria-hidden="true"></i><div><b>${title}</b><small>${desc}</small></div><div class="vpf-honor-value"><strong>${a.length?esc(a.filter(x=>x.pos===1).map(x=>name(x.p)).join(' / ')):'—'}</strong><small>${a.length?esc(metrics[k][2](a[0].v)):''}</small></div></div>`;}).join('')}</div>`+note('Reconhecimento aos destaques do histórico operacional da Volar.'+(!ok?' Dados parciais.':''));
 const aircraft=new Map();let covered=0;for(const p of list){const s=profiles.get(p.id);const valid=Object.entries(s?.airframes||{}).filter(([k,v])=>num(v?.flights)>0);if(valid.length)covered++;for(const [k,v] of valid)aircraft.set(k,(aircraft.get(k)||0)+num(v.flights));}const ac=[...aircraft].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));const acTotal=ac.reduce((a,x)=>a+x[1],0);
 $('aircraft').innerHTML=note(`Experiência dos pilotos em todas as companhias NewSky. Dados por aeronave: ${covered}/${list.length} pilotos com dados de aeronave.`)+(ac.length?bars(aircraftExpanded?ac:ac.slice(0,5),acTotal)+row('Voos com aeronave informada',fmt(acTotal)):(profileBusy?'':profiles.size?note('Nenhuma estatística de aeronave retornada para os pilotos selecionados.'):'') )+profileNotice(list,'Para visualizar o desempenho por aeronave, é necessário estar conectado ao NewSky');
 $('aircraft-toggle').hidden=ac.length<=5; $('aircraft-toggle').textContent=aircraftExpanded?'Ver menos':'Ver todas as aeronaves ('+ac.length+')'; $('aircraft-toggle').setAttribute('aria-expanded',String(aircraftExpanded));
 if(!sourceOK())$('academy').innerHTML=note('Não foi possível identificar todos os cadetes. Aguarde a disponibilidade da VVX e VAX.');else{const cad=pilots.filter(p=>p.vax&&!p.vvx), total=cad.length;const known=cad.filter(p=>rating(profiles.get(p.id)?.rating)!==null);const meetsRating=p=>{const r=rating(profiles.get(p.id)?.rating);return r!==null&&r>=8;};const meetsFlights=p=>sum(p,'flights','vax')>=10;const meetsHours=p=>sum(p,'time','vax')>=600;const eligible=cad.filter(p=>meetsRating(p)&&meetsFlights(p)&&meetsHours(p)).length;const complete=known.length===total;const progress=(label,n,partial=false)=>`<div class="vpf-academy-progress"><div><span>${label}</span><strong>${partial&&!known.length?'—':fmt(n)+' de '+fmt(total)+(partial?' · parcial':'')}</strong></div><div class="vpf-progress-track"><span style="width:${total?n/total*100:0}%"></span></div></div>`;$('academy').innerHTML=`<p class="vpf-eyebrow">Road to VVX · Excellence Starts Here.</p><div class="vpf-mini-kpis"><div><strong>${fmt(total)}</strong><small>Cadetes em formação</small></div><div><strong>${complete?fmt(eligible):known.length?fmt(eligible)+'*':'—'}</strong><small>Cadetes com as 3 metas atingidas</small></div></div><h3 class="vpf-subtitle">Progresso dos cadetes</h3>${progress('Rating Geral ≥ 8.0',known.filter(meetsRating).length,!complete)}${progress('10 voos na VAX',cad.filter(meetsFlights).length)}${progress('10 horas na VAX',cad.filter(meetsHours).length)}<div class="vpf-checkline"><i class="fas fa-clipboard-check" aria-hidden="true"></i><span>VAX Pilot Check</span><strong>Validação pelo Staff</strong></div>`+(!complete&&known.length?note('* Resultado parcial: nem todos os ratings estão disponíveis.'): '')+note('A promoção à VVX depende também da conclusão do Pilot Check.')+profileNotice(cad,'Conecte-se para consultar o Rating Geral dos cadetes');}
 const active=list.filter(p=>entries(p).some(x=>x.status?.active===true)).length,inactive=list.filter(p=>entries(p).every(x=>x.status?.active===false)).length;const recent=list.filter(p=>entries(p).some(x=>{const d=Date.parse(x.stats?.lastFlightDate);return Number.isFinite(d)&&d<=Date.now()&&d>=Date.now()-30*86400000;})).length;
 const unknown=list.length-active-inactive, totalActivity=list.length, engagement=totalActivity?recent/totalActivity*100:0;const arc=2*Math.PI*59;$('activity').innerHTML=has?`<div class="vpf-engagement"><div class="vpf-engagement-chart"><svg viewBox="0 0 160 160" role="img" aria-label="${esc(pct(recent,totalActivity))} com atividade recente"><circle cx="80" cy="80" r="59" fill="none" stroke="#29465c" stroke-width="19"/><circle cx="80" cy="80" r="59" fill="none" stroke="#52dbe5" stroke-width="19" stroke-dasharray="${arc*engagement/100} ${arc}" transform="rotate(-90 80 80)"/><text x="80" y="79" text-anchor="middle" class="vpf-donut-total">${pct(recent,totalActivity)}</text><text x="80" y="96" text-anchor="middle" class="vpf-engagement-label">Engajamento</text></svg><div><b>Engajamento operacional</b><small>Últimos 30 dias</small><strong class="vpf-engagement-count">${fmt(recent)} de ${fmt(totalActivity)} pilotos</strong><small>Com voo registrado</small></div></div><div class="vpf-engagement-metrics">${[['Pilotos vinculados',totalActivity,'general'],['Com vínculo ativo',active,'positive'],['Com voo nos últimos 30 dias',recent,'positive'],['Sem atividade recente confirmada',totalActivity-recent,'attention'],['Com vínculos inativos',inactive,'negative'],['Status cadastral desconhecido',unknown,'attention']].map(([label,v,tone])=>`<div class="vpf-activity-${v===0?'neutral':tone}"><strong>${fmt(v)}</strong><small>${label}</small></div>`).join('')}</div></div>`+note('Atividade operacional baseada no último voo registrado no NewSky.'+(!ok?' Dados parciais.':'')):note('Dados de atividade indisponíveis.');
 $('podium').querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>img.remove()));
 }
 async function load(){if(busy||profileBusy)return;busy=true;$('refresh').disabled=true;setSource('newsky','loading'); profileState='idle'; profileFailures.clear();$('notice').textContent='Consultando fontes NewSky…';const results=await Promise.allSettled(keys.map(async k=>{setSource(k,'loading');try{const r=await fetch(urls[k],{cache:'no-store',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(j.error||!Array.isArray(j.dados))throw Error('Retorno inválido');setSource(k,'online');return j.dados;}catch(e){setSource(k,'offline');throw e;}}));const map=new Map();available={};issues={};results.forEach((r,i)=>{const k=keys[i];available[k]=r.status==='fulfilled';issues[k]=0;if(!available[k])return;for(const raw of r.value){if(!raw||!['string','number'].includes(typeof raw._id)||!String(raw._id).trim()){issues[k]++;continue;}const id=String(raw._id).trim();if(!map.has(id))map.set(id,{id});if(map.get(id)[k]){issues[k]++;continue;}map.get(id)[k]=raw;}});pilots=[...map.values()];profiles.clear();$('profile-status').textContent='Preparando consulta dos perfis NewSky…';$('notice').textContent=(sourceOK()?'Fontes disponíveis':'Dados parciais ou indisponíveis. ' +keys.map(k=>k.toUpperCase()+': '+(available[k]?'disponível':'indisponível')+(issues[k]?` (${issues[k]} registros ignorados)`:'')).join(' · '))+ ' · Consulta: '+new Date().toLocaleString('pt-BR');busy=false;$('refresh').disabled=false;render(); if(pilots.length) await getProfiles(); else {setSource('newsky','idle'); $('profile-status').textContent='Nenhum perfil disponível para consulta.';} }
 // Consulta automática após consolidação; Atualizar dados repete o fluxo.
 async function getProfiles(){
   if(busy||profileBusy||!pilots.length)return;
   const status=$('profile-status');
   profileBusy=true; profileState='loading'; profileFailures.clear(); setSource('newsky','loading'); $('refresh').disabled=true;
   let next=0,done=0,errors=0,unauth=false,limited=false,forbidden=false;
   const queue=[...pilots]; // Cada clique permite uma nova consulta, inclusive airframes vazios.
   profiles.clear();
   const progress=()=>{status.textContent=`Perfis NewSky: ${profiles.size}/${pilots.length} disponíveis · ${done}/${queue.length} consultas concluídas · ${errors} falhas.`;};
   try {
     progress(); render();
     async function worker(){
       while(next<queue.length&&!unauth&&!limited){
         const p=queue[next++];
         try {
           const r=await fetch('https://newsky.app/api/pilot/'+encodeURIComponent(p.id),{method:'GET',credentials:'include',cache:'no-store',signal:AbortSignal.timeout(15000)});
           if(!r.ok){if(r.status===401)unauth=true;if(r.status===403)forbidden=true;if(r.status===429)limited=true;throw Object.assign(Error('HTTP '+r.status),{status:r.status});}
           const d=await r.json();
           if(String(d?._id)!==p.id||!d.stats||typeof d.stats!=='object')throw Error('Retorno inválido');
           const {rating,time,flights,airframes}=d.stats; profiles.set(p.id,{rating,time,flights,airframes});
         } catch(e){errors++;profileFailures.set(p.id,e.status||0);} finally {done++;progress();}
       }
     }
     await Promise.all(Array.from({length:Math.min(3,queue.length)},worker));
   } finally {
     profileBusy=false; $('refresh').disabled=false;
     profileState=unauth?'unauth':limited?'limited':errors?'error':'ready';
     setSource('newsky',profiles.size===pilots.length?'online':profiles.size?'partial':'offline');
     status.textContent=`Perfis NewSky: ${profiles.size}/${pilots.length} disponíveis.`;
     render();
   }
 }
 $('rank-chart-toggle').addEventListener('click',()=>{rankChartExpanded=!rankChartExpanded;render();}); $('rank-toggle').addEventListener('click',()=>{rankExpanded=!rankExpanded;render();}); $('aircraft-toggle').addEventListener('click',()=>{aircraftExpanded=!aircraftExpanded;render();});
 $('scope').addEventListener('change',()=>{rankExpanded=false;aircraftExpanded=false;rankChartExpanded=false;if(($('scope').value==='vvx'&&$('metric').value==='vaxRating')||($('scope').value==='vax'&&$('metric').value==='vvxRating'))$('metric').value='time';render();});$('metric').addEventListener('change',()=>{rankExpanded=false;render();});$('refresh').addEventListener('click',load);load();
 });
/* V1.2.9 — Historical Flight Evolution | independente dos rankings acumulados */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!$('flight-hours-evolution') || !$('scope') || !$('refresh')) return;
  const endpoints = {vvx:'/voos_recentes', vax:'/vax_voos_recentes'};
  const keys = Object.keys(endpoints);
  const labels = {all:'Volar consolidada',vvx:'VVX · Principal',vax:'VAX · Academy'};
  const fmt = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
  const tz = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
  const day = value => {const p=Object.fromEntries(tz.formatToParts(new Date(value)).map(x=>[x.type,x.value])); return `${p.year}-${p.month}-${p.day}`;};
  const date = s => s ? s.split('-').reverse().join('/') : '—';
  const short = s => date(s).slice(0,5);
  const hours = m => `${fmt.format(Math.floor(m/60))}h ${String(Math.floor(m%60)).padStart(2,'0')}min`;
  const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const timestamp = s => typeof s==='string' && /(?:Z|[+-]\d\d:\d\d)$/i.test(s) ? Date.parse(s) : NaN;
  const numeric = v => (typeof v==='number'||(typeof v==='string'&&v.trim()!=='')) && Number.isFinite(Number(v)) && Number(v)>=0 ? Number(v):null;
  const blank = () => ({state:'loading',rows:[],invalid:0,duplicates:0,deleted:0,limited:false});
  let sources={vvx:blank(),vax:blank()}, generation=0;

  function parseResponse(payload,key){
    if (!payload || payload.error || !Array.isArray(payload.results)) throw Error('Retorno inválido');
    const out={state:'ready',rows:[],invalid:0,duplicates:0,deleted:0,limited:false};
    const map=new Map();
    const reported=numeric(payload.totalResults);
    out.limited=reported!==null&&reported>payload.results.length;
    for(const raw of payload.results){
      if(raw?.deleted===true){out.deleted++;continue;}
      const id=typeof raw?._id==='string'?raw._id.trim().toLowerCase():'';
      const airline=typeof raw?.airline?.icao==='string'?raw.airline.icao.trim().toUpperCase():'';
      const dep=timestamp(raw?.depTimeAct),arr=timestamp(raw?.arrTimeAct),close=timestamp(raw?.close);
      const minutes=numeric(raw?.result?.totals?.time);
      // Não usar duração planejada ou atribuir zero a um voo sem tempo informado.
      if(!id || (airline&&airline!==key.toUpperCase()) || raw?.deleted!==false || !Number.isFinite(dep) || !Number.isFinite(arr) || !Number.isFinite(close) || arr<dep || close<arr || minutes===null){out.invalid++;continue;}
      const icao=v=>typeof v==='string' && /^[A-Z]{4}$/.test(v.trim().toUpperCase())?v.trim().toUpperCase():null;
      const rawRating=numeric(raw?.rating);
      const row={id,key,explicit:!!airline,day:day(dep),minutes,updated:timestamp(raw.updatedAt)||close,
        origin:icao(raw?.dep?.icao),destination:icao(raw?.arr?.icao),
        distance:numeric(raw?.result?.totals?.distance),rating:rawRating!==null&&rawRating<=10?rawRating:null};
      if(map.has(id)){out.duplicates++;if(map.get(id).updated>=row.updated)continue;}
      map.set(id,row);
    }
    out.rows=[...map.values()];
    return out;
  }

  function getView(scope){
    const selected=scope==='all'?keys:[scope];
    const ready=selected.filter(k=>sources[k].state==='ready');
    const loading=selected.some(k=>sources[k].state==='loading');
    const rows=new Map();let cross=0;
    for(const k of ready)for(const r of sources[k].rows){
      const previous=rows.get(r.id);
      if(previous){cross++;if(previous.explicit&&!r.explicit || previous.explicit===r.explicit&&previous.updated>=r.updated)continue;}
      rows.set(r.id,r);
    }
    const ordered=[...rows.values()].sort((a,b)=>a.day.localeCompare(b.day));
    const invalid=ready.reduce((s,k)=>s+sources[k].invalid,0);
    const duplicates=ready.reduce((s,k)=>s+sources[k].duplicates,0)+cross;
    const limited=ready.some(k=>sources[k].limited);
    return {rows:ordered,ready,loading,partial:!loading&&(ready.length!==selected.length||invalid>0||duplicates>0||limited),invalid,duplicates,limited,
      start:ordered[0]?.day||null,end:ordered.at(-1)?.day||null,minutes:ordered.reduce((s,r)=>s+r.minutes,0)};
  }

  // Datas civis de Brasília já normalizadas, aritmética UTC para evitar variações do navegador.
  const asDate=s=>new Date(`${s}T00:00:00Z`);
  const iso=d=>d.toISOString().slice(0,10);
  function bucketStart(s,group){const d=asDate(s);if(group==='monthly')d.setUTCDate(1);if(group==='weekly')d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return iso(d);}
  function advance(s,group){const d=asDate(s);if(group==='monthly')d.setUTCMonth(d.getUTCMonth()+1);else d.setUTCDate(d.getUTCDate()+(group==='weekly'?7:1));return iso(d);}
  function aggregate(view){
    if(!view.start)return {group:'daily',buckets:[]};
    const days=(asDate(view.end)-asDate(view.start))/86400000+1;
    const group=days<=31?'daily':days<=90?'weekly':'monthly';
    const map=new Map();
    for(let s=bucketStart(view.start,group);s<=view.end;s=advance(s,group)){
      const next=advance(s,group),last=iso(new Date(asDate(next).getTime()-86400000));
      const start=s<view.start?view.start:s,end=last>view.end?view.end:last;
      const label=group==='monthly'?s.slice(5,7)+'/'+s.slice(0,4):short(start);
      map.set(s,{label,range:start===end?date(start):`${date(start)} a ${date(end)}`,flights:0,minutes:0});
    }
    for(const r of view.rows){const b=map.get(bucketStart(r.day,group));b.flights++;b.minutes+=r.minutes;}
    return {group,buckets:[...map.values()]};
  }

  function showChart(buckets){
    const svg=$('vpf-evo-chart'),detail=$('vpf-evo-detail');
    // Dois eixos independentes, ambos iniciando em zero. Escalas com 4 intervalos inteiros.
    const steps=4;
    const maxF=Math.max(4,Math.ceil(Math.max(...buckets.map(b=>b.flights))/steps)*steps);
    const maxH=Math.max(4,Math.ceil(Math.max(...buckets.map(b=>b.minutes/60))/steps)*steps);
    const W=Math.max(900,buckets.length*45+130),H=310,L=62,R=W-68,T=32,B=256;
    const pitch=(R-L)/buckets.length;
    const x=i=>L+pitch*(i+.5), yf=n=>B-n/maxF*(B-T), yh=n=>B-(n/60)/maxH*(B-T);
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    svg.style.minWidth=`${Math.max(600,buckets.length*35+100)}px`;
    let content=`<text x="${L}" y="17" fill="#52dbe5">Voos</text><text x="${R}" y="17" text-anchor="end" fill="#ef8b86">Horas</text>`;
    for(let i=0;i<=steps;i++){
      const y=B-(B-T)*i/steps;
      content+=`<line x1="${L}" x2="${R}" y1="${y}" y2="${y}" stroke="#29465c"/><text x="${L-10}" y="${y+4}" text-anchor="end" fill="#52dbe5">${fmt.format(maxF*i/steps)}</text><text x="${R+10}" y="${y+4}" fill="#ef8b86">${fmt.format(maxH*i/steps)}h</text>`;
    }
    content+=`<polyline fill="none" stroke="#52dbe5" stroke-width="2.8" stroke-linejoin="round" points="${buckets.map((b,i)=>`${x(i)},${yf(b.flights)}`).join(' ')}"/><polyline fill="none" stroke="#ef8b86" stroke-width="2.8" stroke-linejoin="round" points="${buckets.map((b,i)=>`${x(i)},${yh(b.minutes)}`).join(' ')}"/>`;
    const interval=Math.max(1,Math.ceil(buckets.length/16));
    buckets.forEach((b,i)=>{
      content+=`<circle cx="${x(i)}" cy="${yf(b.flights)}" r="4" fill="#52dbe5"/><circle cx="${x(i)}" cy="${yh(b.minutes)}" r="4" fill="#ef8b86"/>`;
      if(i%interval===0||i===buckets.length-1)content+=`<text x="${x(i)}" y="280" fill="#b8ccdc" text-anchor="middle">${esc(b.label)}</text>`;
      const label=`${b.range}: ${b.flights} voos, ${hours(b.minutes)}`;
      content+=`<rect class="vpf-evo-hit" data-index="${i}" x="${L+pitch*i}" y="${T}" width="${pitch}" height="${B-T}" fill="transparent" tabindex="0" role="button" aria-label="${esc(label)}"><title>${esc(label)}</title></rect>`;
    });
    svg.innerHTML=content;
    const select=i=>{const b=buckets[i];if(!b)return;detail.innerHTML=`<b>${esc(b.range)}</b><span class="flights">${fmt.format(b.flights)} voos</span><span class="hours">${hours(b.minutes)}</span><span>${b.flights?'Média: '+hours(Math.round(b.minutes/b.flights)):'Sem registros retornados'}</span>`;};
    svg.querySelectorAll('.vpf-evo-hit').forEach(el=>{const act=()=>select(Number(el.dataset.index));el.addEventListener('pointerenter',act);el.addEventListener('focus',act);el.addEventListener('click',act);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();act();}});});
    detail.textContent='Passe o mouse, toque ou selecione um ponto para detalhar.';
  }

  // V1.2.10 — Route Intelligence: usa exclusivamente a visão deduplicada da evolução.
  function renderRoutes(scope,view){
    if(!$('route-intelligence'))return;
    const limit=$('vpf-route-limit').value, both=$('vpf-route-direction').value==='both', order=$('vpf-route-order').value;
    const from=$('vpf-route-start').value, to=$('vpf-route-end').value;
    const known=view.ready.length>0&&!view.loading, badRange=from&&to&&from>to;
    const status=$('vpf-route-status'),message=$('vpf-route-message');
    status.className=view.loading?'':!known?'error':view.partial?'partial':'ready';
    status.textContent=view.loading?'Consultando histórico…':!known?'Histórico indisponível':view.partial?'Dados parciais':'Histórico disponível';
    $('vpf-route-scope').textContent=labels[scope];
    $('vpf-route-coverage').textContent=known&&view.start?`Registros disponíveis: ${date(view.start)} a ${date(view.end)}`:'';
    const rows=known&&!badRange?view.rows.filter(r=>(!from||r.day>=from)&&(!to||r.day<=to)):[];
    const groups=new Map();let missing=0;
    for(const r of rows){
      if(!r.origin||!r.destination){missing++;continue;}
      const pair=both?[r.origin,r.destination].sort():[r.origin,r.destination];
      const name=pair.join(both?' ↔ ':' → ');
      if(!groups.has(name))groups.set(name,{name,flights:0,minutes:0,distance:0,distCount:0,ratingSum:0,ratingCount:0,rating:null});
      const g=groups.get(name);g.flights++;g.minutes+=r.minutes;
      if(r.distance!==null){g.distance+=r.distance;g.distCount++;}
      if(r.rating!==null){g.ratingSum+=r.rating;g.ratingCount++;}
    }
    const total=rows.length-missing;
    const data=[...groups.values()];for(const g of data)g.rating=g.ratingCount?g.ratingSum/g.ratingCount:null;
    const metric=g=>g[order];
    // Média sem arredondamento para ordenar; empate compartilha posição.
    data.sort((a,b)=>(metric(b)??-1)-(metric(a)??-1)||b.flights-a.flights||a.name.localeCompare(b.name));
    let prev,position=0;data.forEach((g,i)=>{const val=metric(g);if(i===0||val!==prev)position=i+1;g.pos=val===null?null:position;prev=val;});
    const shown=limit==='all'?data:data.slice(0,Number(limit));
    const meanFmt=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
    const ratingText=g=>g.rating===null?'—':meanFmt.format(g.rating)+(g.ratingCount<g.flights?'*':'');
    const distText=g=>g.distCount?fmt.format(g.distance)+(g.distCount<g.flights?'*':''):'—';
    const valueText=g=>order==='minutes'?hours(g.minutes):order==='rating'?ratingText(g):fmt.format(g.flights)+(g.flights===1?' voo':' voos');
    const notes=[];
    if(view.loading)notes.push('Buscando os voos recentes.');
    else if(!known)notes.push('Não foi possível carregar os dados. Use Atualizar dados para tentar novamente.');
    else if(badRange)notes.push('A data inicial deve ser anterior ou igual à data final.');
    else {
      if(view.partial)notes.push('Resultado parcial: consulte a disponibilidade das fontes no gráfico de evolução acima.');
      if(scope==='all'&&view.ready.length===2){const a=getView('vvx'),b=getView('vax');if(a.start!==b.start||a.end!==b.end)notes.push('VVX e VAX possuem períodos de cobertura diferentes.');}
      if(missing)notes.push(`${fmt.format(missing)} voo(s) sem origem ou destino válido não foram classificados.`);
      if(!total)notes.push('Nenhuma rota encontrada no período selecionado.');
      if(data.some(g=>g.ratingCount<g.flights||g.distCount<g.flights))notes.push('Algumas rotas possuem dados de distância ou rating incompletos.');
    }
    message.textContent=notes.join(' ');message.className=view.partial||badRange||missing?'warn':'';
    const valid=known&&!badRange;
    const leader=data.slice().sort((a,b)=>b.flights-a.flights||a.name.localeCompare(b.name))[0];
    const tied=leader?data.filter(g=>g.flights===leader.flights):[];
    const leading=tied.length>1?'Empate · '+fmt.format(tied.length)+' rotas':leader?.name||'—';
    $('vpf-route-kpis').innerHTML=[['Rotas identificadas',valid?fmt.format(data.length):'—'],['Voos classificados',valid?fmt.format(total):'—'],['Horas registradas',valid?hours(data.reduce((s,g)=>s+g.minutes,0)):'—'],['Rota mais voada',valid?leading:'—']].map(([l,v])=>`<div><small>${esc(l)}</small><strong>${esc(v)}</strong></div>`).join('');
    $('vpf-route-results').hidden=!valid||!shown.length;
    $('vpf-route-chart-title').textContent=order==='minutes'?'Rotas por horas de voo':order==='rating'?'Rotas por rating médio':'Rotas mais voadas';
    $('vpf-route-count').textContent=`${fmt.format(shown.length)} de ${fmt.format(data.length)} rotas`;
    const max=order==='rating'?10:Math.max(1,...shown.map(g=>metric(g)??0));
    $('vpf-route-chart').classList.toggle('vax',scope==='vax');
    $('vpf-route-chart').innerHTML=shown.map(g=>`<div class="vpf-route-bar-row${g.pos===1?' first':''}"><span class="vpf-route-position">${g.pos===null?'—':g.pos+'º'}</span><b>${esc(g.name)}</b><div class="vpf-route-track" aria-hidden="true"><span style="width:${Math.min(100,(metric(g)??0)/max*100)}%"></span></div><strong>${esc(valueText(g))}</strong></div>`).join('');
    $('vpf-route-table-body').innerHTML=shown.map(g=>`<tr><td>${g.pos===null?'—':g.pos+'º'}</td><td><b>${esc(g.name)}</b></td><td>${fmt.format(g.flights)}</td><td>${hours(g.minutes)}</td><td>${distText(g)}</td><td>${ratingText(g)}</td><td>${fmt.format(g.flights/total*100)}%</td></tr>`).join('');
  }
  function refreshRoutes(){const scope=$('scope').value;renderRoutes(scope,getView(scope));}
  if($('route-intelligence')){
    ['direction','limit','order','start','end'].forEach(k=>$('vpf-route-'+k).addEventListener('change',refreshRoutes));
    $('vpf-route-reset').addEventListener('click',()=>{for(const [k,v] of Object.entries({direction:'one',limit:'10',order:'flights',start:'',end:''}))$('vpf-route-'+k).value=v;refreshRoutes();});
  }


  // V1.2.12 — Landing Performance Intelligence. Cache em memória, restrito à página.
  const landingCache=new Map(), landingAttempts=new Map();
  let landingRun=0, landingBusy=false, landingStop='', landingDone=0, landingTotal=0;
  const strip=v=>String(v||'').replace(/<br\s*\/?>/gi,' · ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
  const fpm=v=>v==null?'—':`−${fmt.format(v)} FPM`;
  const decimal=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const gfmt=v=>v==null?'—':decimal.format(v)+' G';
  const rfmt=v=>v==null?'—':decimal.format(v);
  const nonempty=v=>typeof v==='string'&&v.trim()?v.trim():null;
  const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
  const finiteMagnitude=v=> (typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v))&&Number(v)!==0?Math.abs(Number(v)):null;
  const landingType=e=>/landing|touchdown|rollout|arrival|approach/i.test(String(e?.type||''));
  const landingOccurrence=v=>landingType(v?.entry)||/landing|touchdown|touch down|rollout|arrival|approach|pouso/i.test(String(v?.title||''));
  const touchdownTitle=t=>/^(great|good|excellent|perfect|normal|acceptable|uncomfortable|hard|very hard|firm|soft|crash|crashed|dangerous|poor|bad)\s+touchdown\b/i.test(t);
  const translate=t=>{
    const s=strip(t), rules=[[/^great touchdown\b/i,'Ótimo toque'],[/^good touchdown\b/i,'Bom toque'],[/^excellent touchdown\b/i,'Excelente toque'],[/^perfect touchdown\b/i,'Toque perfeito'],[/^normal touchdown\b/i,'Toque normal'],[/^acceptable touchdown\b/i,'Toque aceitável'],[/^uncomfortable touchdown\b/i,'Toque desconfortável'],[/^very hard touchdown\b/i,'Toque muito duro'],[/^hard touchdown\b/i,'Toque duro'],[/^firm touchdown\b/i,'Toque firme'],[/^soft touchdown\b/i,'Toque suave'],[/^long landing\b/i,'Pouso longo'],[/^short landing\b/i,'Pouso curto'],[/off.centerline|centerline deviation/i,'Desvio do eixo'],[/^crash/i,'Acidente'],[/bounce|bounced/i,'Toque com ressalto'],[/unstable approach/i,'Aproximação instável'],[/^dangerous touchdown/i,'Toque perigoso']];
    return rules.find(([rx])=>rx.test(s))?.[1]||'Avaliação não classificada';
  };
  function parseLandingDetail(data,row){
    if(String(data?._id||'').toLowerCase()!==row.id || data.deleted===true)return null;
    const airline=nonempty(data.airline?.icao)?.toUpperCase();
    if(airline&&airline!==row.key.toUpperCase())return null;
    const violations=Array.isArray(data.result?.violations)?data.result.violations:null;
    const all=violations||[], related=all.filter(landingOccurrence);
    const events=(Array.isArray(data.log)?data.log:[]).filter(e=>e?.type==='landing'&&e?.payload?.touchDown);
    const fallback=related.filter(v=>v?.entry?.type==='landing'&&v.entry.payload?.touchDown).map(v=>v.entry);
    const eventTime=e=>numeric(e?.payload?.timestamp)??(Date.parse(e?.createdAt)||0);
    const unique=es=>[...new Map(es.map(e=>[eventTime(e)||JSON.stringify(e.payload.touchDown),e])).values()].sort((a,b)=>eventTime(b)-eventTime(a));
    const touches=unique(events.length?events:fallback), chosen=touches[0];
    if(!chosen)return null;
    const touch=chosen.payload.touchDown, rate=finiteMagnitude(touch.rate), gForce=numeric(touch.gForce);
    const g=gForce!==null&&gForce>0?gForce:null;
    if(rate===null&&g===null)return null;
    const sameTouch=v=>v.entry?.type==='landing'&&v.entry.payload?.touchDown&&(eventTime(chosen)?eventTime(v.entry)===eventTime(chosen):v.entry.payload.touchDown.rate===touch.rate&&v.entry.payload.touchDown.gForce===touch.gForce);
    const evals=related.filter(sameTouch), evaluation=evals.find(v=>touchdownTitle(strip(v.title)))||null;
    const title=strip(evaluation?.title||evals[0]?.title||'');
    const penaltyPresent=v=>[v.penalty?.points,v.penalty?.cash].some(n=>typeof n==='number'&&Number.isFinite(n)&&n!==0);
    const penaltyKnown=v=>['points','cash'].every(k=>typeof v.penalty?.[k]==='number'&&Number.isFinite(v.penalty[k]));
    const issues=related.filter(penaltyPresent), unknown=related.some(v=>!penaltyKnown(v));
    const positive=!!evaluation&&/^(great|good|excellent|perfect)\s+touchdown\b/i.test(strip(evaluation.title));
    const excellence=!!violations&&positive&&!unknown&&!issues.length&&touches.length===1&&rate!==null&&g!==null;
    const status=issues.length?'penalty':excellence?'excellent':'unverified';
    const readMeters=rx=>{const m=title.match(rx);return m?numeric(m[1].replace(',','.')):null;};
    return {id:row.id,updated:row.updated,company:row.key.toUpperCase(),pilotId:nonempty(data.pilot?._id),pilotName:nonempty(data.pilot?.fullname)||'Piloto não informado',flightCode:row.key.toUpperCase()+(nonempty(data.flightNumber)||row.id.slice(0,8)),route:[row.origin||'—',nonempty(chosen.payload.actArrIcao)||row.destination||'—'].join(' → '),aircraft:nonempty(data.aircraft?.name)||nonempty(data.aircraft?.airframe?.ident)||nonempty(data.ofp?.content?.aircraft?.icao_code)||'—',rate,gForce:g,quality:title?translate(title):'Avaliação indisponível',qualityDetail:title,issues:[...new Set(issues.map(v=>translate(v.title)))],status,excellence,touchDistance:readMeters(/Distance from threshold:\s*([\d.,]+)m/i),rating:row.rating,day:row.day};
  }
  async function fetchLandingDetail(row,run){
    if(!/^[a-f0-9]{24}$/i.test(row.id)){landingAttempts.set(row.id,'invalid');return;}
    try{
      const r=await fetch(`https://newsky.app/api/flight/${encodeURIComponent(row.id)}/5`,{credentials:'include',cache:'no-store',mode:'cors',signal:AbortSignal.timeout(15000)});
      if(run!==landingRun||landingStop==='auth')return;
      if(r.status===401){landingStop='auth';landingCache.clear();return;}
      if(r.status===429){landingStop='limited';return;}
      if(r.status===403){landingAttempts.set(row.id,'forbidden');return;}
      if(!r.ok){landingAttempts.set(row.id,'error');return;}
      const parsed=parseLandingDetail(await r.json(),row);
      if(run!==landingRun||landingStop==='auth')return;
      if(parsed)landingCache.set(row.id,parsed);
      landingAttempts.set(row.id,parsed?'ok':'missing');
    }catch(e){if(run===landingRun)landingAttempts.set(row.id,'error');}
  }
  const cached=r=>{const x=landingCache.get(r.id);return x&&x.updated===r.updated&&x.company===r.key.toUpperCase()?x:null;};
  function drawCurrentLanding(){const s=$('scope').value;renderLanding(s,getView(s));}
  async function ensureLandingData(scope,rows){
    if(!$('landing-performance-intelligence')||landingBusy||landingStop)return;
    const queue=rows.filter(r=>!cached(r)&&!landingAttempts.has(r.id));
    if(!queue.length)return;
    landingBusy=true;const run=landingRun;landingDone=0;landingTotal=queue.length;drawCurrentLanding();
    const workers=Array.from({length:Math.min(3,queue.length)},()=> (async()=>{while(queue.length&&run===landingRun&&!landingStop){const r=queue.shift();await fetchLandingDetail(r,run);if(run!==landingRun)return;landingDone++;drawCurrentLanding();}})());
    await Promise.all(workers);
    if(run!==landingRun)return;
    landingBusy=false;drawCurrentLanding();
    const s=$('scope').value,v=getView(s);if(!v.loading&&v.ready.length)ensureLandingData(s,v.rows);
  }
  const landingMetric=(x,order,mode)=>mode==='pilot'?(order==='gforce'?x.avgG:x.avgRate):(order==='gforce'?x.gForce:x.rate);
  function rankLanding(items,mode,order,minCount){
    const metric=x=>landingMetric(x,order,mode), use=items.filter(x=>order==='gforce'?x.gForce!==null:x.rate!==null);
    let data=use;
    if(mode==='pilot'){
      const groups=new Map();for(const x of use){if(!x.pilotId)continue;if(!groups.has(x.pilotId))groups.set(x.pilotId,[]);groups.get(x.pilotId).push(x);}
      data=[...groups.values()].filter(a=>a.length>=minCount).map(a=>{
        const rates=a.map(x=>x.rate).filter(v=>v!==null), gs=a.map(x=>x.gForce).filter(v=>v!==null), ratings=a.map(x=>x.rating).filter(v=>v!==null);
        const best=a.slice().sort((x,y)=>landingMetric(x,order,'flight')-landingMetric(y,order,'flight')||x.id.localeCompare(y.id))[0];
        return {pilotId:best.pilotId,pilotName:best.pilotName,company:[...new Set(a.map(x=>x.company))].sort().join(' + '),count:a.length,rateCount:rates.length,gCount:gs.length,avgRate:mean(rates),avgG:mean(gs),bestRate:rates.length?Math.min(...rates):null,avgRating:mean(ratings),excellentCount:a.filter(x=>x.excellence).length,bestFlight:best};
      });
    }
    data.sort((a,b)=>metric(a)-metric(b)||(mode==='pilot'?b.count-a.count:0)||String(a.pilotName).localeCompare(String(b.pilotName),'pt-BR')||String(a.id||a.pilotId).localeCompare(String(b.id||b.pilotId)));
    let pos=0,prev;return data.map((x,i)=>{const m=metric(x);if(i===0||m!==prev)pos=i+1;prev=m;return {...x,pos};});
  }
  const companyTags=c=>String(c).split(' + ').filter(x=>x==='VVX'||x==='VAX').map(x=>`<span class="vpf-landing-company ${x.toLowerCase()}">${x}</span>`).join(' ');
  const medal=x=>x.pos===1?'gold':x.pos===2?'silver':x.pos===3?'bronze':'';
  const position=x=>`<span class="vpf-landing-position ${medal(x)}">${x.pos}º</span>`;
  // V1.2.13 — avaliação e ocorrências na mesma linha, com quebra natural em telas estreitas.
  const qualityLabel=x=>`<span class="vpf-landing-assessment"><span class="vpf-landing-quality ${x.status}" title="${esc(x.qualityDetail)}">${esc(x.quality)}</span>${x.issues.length?`<span class="vpf-landing-separator"> · </span><span class="vpf-landing-issue">${esc(x.issues.join(' · '))}</span>`:''}</span>`;
  function renderLanding(scope,view){
    if(!$('landing-performance-intelligence'))return;
    const mode=$('vpf-landing-mode').value, order=$('vpf-landing-order').value, limit=$('vpf-landing-limit').value, excellent=order==='excellence';
    const metricOrder=order==='gforce'?'gforce':'rate', from=$('vpf-landing-start').value,to=$('vpf-landing-end').value,minCount=Number($('vpf-landing-min').value)||2,badRange=!!(from&&to&&from>to);
    const rows=badRange?[]:view.rows.filter(r=>(!from||r.day>=from)&&(!to||r.day<=to));
    const items=landingStop==='auth'?[]:rows.map(cached).filter(Boolean), eligible=excellent?items.filter(x=>x.excellence):items;
    const data=rankLanding(eligible,mode,metricOrder,minCount),shown=limit==='all'?data:data.slice(0,Number(limit));
    const notes=[],status=$('vpf-landing-status'),message=$('vpf-landing-message');
    $('vpf-landing-scope').textContent=labels[scope];
    $('vpf-landing-coverage').textContent=view.start?`Histórico disponível: ${date(view.start)} a ${date(view.end)}`:'';
    $('vpf-landing-min').disabled=mode!=='pilot';
    $('vpf-landing-min-wrap').classList.toggle('inactive',mode!=='pilot');
    const ready=view.ready.length>0&&!view.loading;
    const errors=rows.filter(r=>['error','invalid','missing','forbidden'].includes(landingAttempts.get(r.id))).length;
    const partial=items.length<rows.length||view.partial;
    status.className='partial';
    if(view.loading){status.textContent='Consultando histórico…';}
    else if(!ready){status.className='error';status.textContent='Histórico indisponível';}
    else if(landingStop==='auth'){status.className='error';status.textContent='Login no NewSky necessário';notes.push('Entre no NewSky no mesmo navegador e clique em Atualizar dados.');}
    else if(badRange){status.textContent='Período inválido';notes.push('A data inicial deve ser anterior ou igual à final.');}
    else if(landingBusy){status.textContent=`Consultando pousos… ${landingDone}/${landingTotal}`;}
    else if(landingStop==='limited'){status.textContent='Limite de consultas atingido';notes.push('A consulta foi interrompida pelo NewSky. Tente Atualizar dados mais tarde.');}
    else {status.className=partial?'partial':'ready';status.textContent=partial?'Dados parciais':'Histórico de pousos disponível';}
    if(ready&&!badRange&&landingStop!=='auth')notes.push(`${fmt.format(items.length)} de ${fmt.format(rows.length)} voos no filtro possuem dados de pouso.`);
    if(view.partial)notes.push('A base de voos recentes possui cobertura parcial.');
    if(errors)notes.push(`${fmt.format(errors)} voo(s) sem dados utilizáveis ou sem acesso. Atualizar dados permite tentar novamente.`);
    if(excellent)notes.push('Excelência: toque avaliado positivamente pelo NewSky, FPM e G válidos, um único toque registrado e nenhuma penalização identificada na aproximação/pouso. Ordenação por menor módulo do FPM.');
    if(mode==='pilot')notes.push(`Mínimo de ${minCount} pousos válidos no critério escolhido; médias calculadas apenas com medições disponíveis (quantidades entre parênteses na tabela).`);
    if(ready&&!badRange&&!shown.length&&!landingBusy&&landingStop!=='auth')notes.push('Nenhum resultado elegível para os filtros selecionados.');
    message.textContent=notes.join(' ');message.className=partial||badRange||landingStop?'warn':'';
    const best=data[0],bestRate=mode==='pilot'?best?.avgRate:best?.rate,bestG=mode==='pilot'?best?.avgG:best?.gForce;
    $('vpf-landing-kpis').innerHTML=[['Pousos analisados',ready&&!badRange?fmt.format(items.length):'—'],['Líder do critério',best?(mode==='pilot'?best.pilotName:best.flightCode):'—'],[mode==='pilot'?'Média FPM do líder':'FPM do líder',fpm(bestRate)],[mode==='pilot'?'Média G do líder':'G-Force do líder',gfmt(bestG)]].map(([l,v])=>`<div><small>${esc(l)}</small><strong>${esc(v)}</strong></div>`).join('');
    $('vpf-landing-results').hidden=!shown.length;
    $('vpf-landing-count').textContent=`${fmt.format(shown.length)} de ${fmt.format(data.length)} ${mode==='pilot'?'pilotos':'pousos'}`;
    $('vpf-landing-chart-title').textContent=excellent?'Excelência no pouso'+(mode==='pilot'?' · por piloto':' · por voo'):mode==='pilot'?(metricOrder==='gforce'?'Menor média de G-Force':'Menor média de FPM'):(metricOrder==='gforce'?'Pousos com menor G-Force':'Pousos com menor FPM');
    const value=x=>landingMetric(x,metricOrder,mode), max=Math.max(1,...shown.map(value));
    const metricText=x=>metricOrder==='gforce'?gfmt(value(x)):fpm(value(x));
    $('vpf-landing-chart').innerHTML=shown.map(x=>{
      const primary=mode==='pilot'?x.pilotName:x.flightCode,secondary=mode==='pilot'?`${fmt.format(x.count)} pousos · ${x.excellentCount} de excelência`:`${x.pilotName} · ${x.route} · ${x.aircraft}`;
      const color=x.company==='VAX'?'vax':x.company==='VVX'?'vvx':'mixed';
      return `<div class="vpf-landing-bar-row ${color} ${medal(x)}">${position(x)}<div class="vpf-landing-ident"><div><b>${esc(primary)}</b> ${companyTags(x.company)}</div><small>${esc(secondary)}</small>${mode==='flight'?qualityLabel(x):''}</div><div class="vpf-landing-track" aria-hidden="true"><span style="width:${Math.max(1,value(x)/max*100)}%"></span></div><strong>${esc(metricText(x))}</strong></div>`;
    }).join('');
    $('vpf-landing-bar-note').textContent=metricOrder==='gforce'?'Barras representam a força G registrada; menores valores aparecem primeiro.':'Barras representam o módulo da razão de descida; menores valores aparecem primeiro.';
    if(mode==='flight'){
      $('vpf-landing-table-head').innerHTML='<tr><th>Pos.</th><th>Voo / companhia</th><th>Piloto</th><th>Rota</th><th>FPM</th><th>G-Force</th><th>Rating</th><th>Avaliação do pouso</th><th>Dist. toque</th></tr>';
      $('vpf-landing-table-body').innerHTML=shown.map(x=>`<tr><td>${position(x)}</td><td><b>${esc(x.flightCode)}</b> ${companyTags(x.company)}<br><small>${esc(x.aircraft)}</small></td><td>${esc(x.pilotName)}</td><td>${esc(x.route)}</td><td>${fpm(x.rate)}</td><td>${gfmt(x.gForce)}</td><td>${rfmt(x.rating)}</td><td>${qualityLabel(x)}</td><td>${x.touchDistance===null?'—':fmt.format(x.touchDistance)+' m'}</td></tr>`).join('');
    }else{
      $('vpf-landing-table-head').innerHTML='<tr><th>Pos.</th><th>Piloto</th><th>Companhia</th><th>Pousos válidos</th><th>Média FPM</th><th>Melhor FPM</th><th>Média G</th><th>Rating médio</th><th>Voo de referência</th></tr>';
      $('vpf-landing-table-body').innerHTML=shown.map(x=>`<tr><td>${position(x)}</td><td><b>${esc(x.pilotName)}</b></td><td>${companyTags(x.company)}</td><td>${fmt.format(x.count)}</td><td>${fpm(x.avgRate)} <small>(${x.rateCount})</small></td><td>${fpm(x.bestRate)}</td><td>${gfmt(x.avgG)} <small>(${x.gCount})</small></td><td>${rfmt(x.avgRating)}</td><td>${esc(x.bestFlight.flightCode)}</td></tr>`).join('');
    }
  }
  function refreshLanding(){drawCurrentLanding();}
  if($('landing-performance-intelligence')){
    ['mode','order','limit','min','start','end'].forEach(k=>$('vpf-landing-'+k).addEventListener('change',refreshLanding));
    $('vpf-landing-reset').addEventListener('click',()=>{for(const [k,v] of Object.entries({mode:'flight',order:'rate',limit:'10',min:'2',start:'',end:''}))$('vpf-landing-'+k).value=v;refreshLanding();});
  }

  function render(){
    const scope=$('scope').value,view=getView(scope), {group,buckets}=aggregate(view);
    renderRoutes(scope,view);
    renderLanding(scope,view);
    if(view.ready.length&&!view.loading)ensureLandingData(scope,view.rows);
    const status=$('vpf-evo-status');
    status.className=view.loading?'':!view.ready.length?'error':view.partial?'partial':'ready';
    status.textContent=view.loading?'Consultando histórico…':!view.ready.length?'Histórico indisponível':view.partial?'Dados parciais · '+view.ready.length+'/'+(scope==='all'?2:1)+' fontes':'Histórico disponível';
    $('vpf-evo-overview').innerHTML=['all',...keys].map(k=>{
      const v=getView(k),known=v.ready.length>0&&!v.loading;
      const value=known?`${fmt.format(v.rows.length)} voos · ${hours(v.minutes)}`:'—';
      const coverage=v.loading?'Consultando…':!v.ready.length?'Indisponível':v.start?`${date(v.start)} a ${date(v.end)}${v.partial?' · parcial':''}`:'Sem registros válidos';
      return `<button type="button" data-scope="${k}" aria-pressed="${k===scope}"><b>${labels[k]}</b><strong>${value}</strong><small>${coverage}</small></button>`;
    }).join('');
    $('vpf-evo-overview').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{const select=$('scope');if(select.value!==b.dataset.scope){select.value=b.dataset.scope;select.dispatchEvent(new Event('change',{bubbles:true}));$('vpf-evo-overview').querySelector(`[data-scope="${select.value}"]`)?.focus();}}));
    $('vpf-evo-scope').textContent=labels[scope];
    $('vpf-evo-group').textContent=view.start?'Agrupamento '+({daily:'diário',weekly:'semanal',monthly:'mensal'}[group]):'';
    const known=view.ready.length>0&&!view.loading;
    $('vpf-evo-summary').innerHTML=[['Início do período',known?date(view.start):'—'],['Final do período',known?date(view.end):'—'],['Voos no período',known?fmt.format(view.rows.length):'—'],['Horas no período',known?hours(view.minutes):'—']].map(([l,v])=>`<div><small>${l}</small><strong>${v}</strong></div>`).join('');
    const message=$('vpf-evo-message');const notes=[];
    if(view.loading)notes.push('Buscando os registros recentes das companhias.');
    else if(!view.ready.length)notes.push('Não foi possível consultar o histórico. Clique em Atualizar dados para tentar novamente.');
    else {
      if(view.partial)notes.push('Apuração parcial: '+[...(scope==='all'?keys:[scope]).filter(k=>sources[k].state!=='ready').map(k=>k.toUpperCase()+' indisponível'),...(view.invalid?[view.invalid+' registros inválidos ignorados']:[]),...(view.duplicates?[view.duplicates+' duplicidades tratadas']:[]),...(view.limited?['a fonte informa mais registros do que retornou']:[])].join(' · ')+'.');
      if(!view.rows.length)notes.push('Nenhum voo concluído com dados válidos no retorno.');
      if(scope==='all'&&view.ready.length===2){const a=getView('vvx'),b=getView('vax');if(a.start!==b.start||a.end!==b.end)notes.push('Cobertura por companhia diferente; o consolidado soma apenas os registros retornados de cada fonte.');}
      if(view.start===day(Date.now())||view.end===day(Date.now()))notes.push('Dia atual em andamento.');
    }
    message.textContent=notes.join(' ');message.className=view.partial?'warn':'';
    $('vpf-evo-chart-area').hidden=!known||!buckets.length;
    if(known&&buckets.length)showChart(buckets);else $('vpf-evo-chart').innerHTML='';
  }

  async function refresh(){
    const run=++generation;
    ++landingRun; landingBusy=false; landingStop=""; landingAttempts.clear(); landingCache.clear();
    sources={vvx:blank(),vax:blank()};render();
    const result=await Promise.allSettled(keys.map(async k=>{
      const r=await fetch(endpoints[k],{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(20000)});
      if(!r.ok)throw Error('HTTP '+r.status);
      return parseResponse(await r.json(),k);
    }));
    if(run!==generation)return;
    result.forEach((r,i)=>{sources[keys[i]]=r.status==='fulfilled'?r.value:{...blank(),state:'error'};});
    render();
  }
  $('scope').addEventListener('change',render);
  $('refresh').addEventListener('click',refresh);
  refresh();
});
