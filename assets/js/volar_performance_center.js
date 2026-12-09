/* VOLAR PERFORMANCE CENTER V1.2.11 — Landing Performance Intelligence integrado */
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


  // V1.2.11 — Landing Performance Intelligence: melhor encaixe abaixo de Route Intelligence.
  const landingCacheKey='vpf-landing-cache-v1.2.11';
  let landingCache=new Map();
  try{const saved=JSON.parse(localStorage.getItem(landingCacheKey)||'[]');if(Array.isArray(saved))saved.forEach(item=>{if(item&&typeof item.id==='string')landingCache.set(item.id,item);});}catch(_e){}
  const persistLandingCache=()=>{try{localStorage.setItem(landingCacheKey,JSON.stringify([...landingCache.values()].slice(-400)));}catch(_e){}};
  const strip=v=>String(v||'').replace(/<br\s*\/?>/gi,' · ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
  const landingState={loading:false,processed:0,total:0,errors:0,unauth:false,forbidden:false,scope:'all'};
  const landingFmt=v=>v==null?'—':`−${Math.round(v)} fpm`;
  const gFmt=v=>v==null?'—':new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v)+' G';
  const ratingFmt=v=>v==null?'—':new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
  function parseLandingDetail(data,row){
    const violations=Array.isArray(data?.result?.violations)?data.result.violations:[];
    const landingViolation=violations.find(v=>v?.entry?.type==='landing'&&v?.entry?.payload?.touchDown)||null;
    const logEntries=Array.isArray(data?.log)?data.log:[];
    const logLanding=logEntries.find(v=>v?.type==='landing'&&v?.payload?.touchDown)||logEntries.find(v=>v?.payload?.touchDown)||null;
    const payload=landingViolation?.entry?.payload||logLanding?.payload||null;
    const touch=payload?.touchDown;
    const rate=numeric(touch?.rate), gForce=numeric(touch?.gForce);
    if(rate===null&&gForce===null)return null;
    const title=strip(landingViolation?.title||'');
    const distMatch=title.match(/Distance from threshold:\s*([\d.,]+)m/i);
    const avgMatch=title.match(/Average centerline deviation:\s*([\d.,]+)m/i);
    const maxMatch=title.match(/Max centerline deviation:\s*([\d.,]+)m/i);
    const toNumber=s=>s?Number(String(s).replace(',','.')):null;
    const flightCode=((typeof data?.airline?.icao==='string'?data.airline.icao:row.key)||'').toUpperCase()+(data?.flightNumber?String(data.flightNumber):'');
    const route=[data?.ofp?.origin?.icao||row.origin,data?.ofp?.destination?.icao||row.destination].filter(Boolean).join(' → ');
    return {
      id:row.id,
      company:(typeof data?.airline?.icao==='string'?data.airline.icao:row.key).toUpperCase(),
      pilotId:typeof data?.pilot?._id==='string'?data.pilot._id:'',
      pilotName:typeof data?.pilot?.fullname==='string'&&data.pilot.fullname.trim()?data.pilot.fullname.trim():'Piloto Volar',
      flightCode:flightCode||row.id.slice(0,8).toUpperCase(),
      route:route||'—',
      aircraft:(typeof data?.aircraft?.name==='string'&&data.aircraft.name.trim()?data.aircraft.name.trim():(typeof data?.aircraft?.icaocode==='string'?data.aircraft.icaocode:'Aeronave')),
      rate,gForce,
      quality:(title.split('·')[0].split(':')[0]||'Touchdown').trim(),
      qualityDetail:title,
      touchDistance:toNumber(distMatch?.[1]),
      centerAvg:toNumber(avgMatch?.[1]),
      centerMax:toNumber(maxMatch?.[1]),
      rating:row.rating,
      day:row.day,
      minutes:row.minutes
    };
  }
  async function fetchLandingDetail(row){
    const url=`https://newsky.app/api/flight/${encodeURIComponent(row.id)}/5`;
    try{
      const r=await fetch(url,{credentials:'include',cache:'no-store',mode:'cors',signal:AbortSignal.timeout(15000)});
      if(r.status===401){landingState.unauth=true;return;}
      if(r.status===403){landingState.forbidden=true;return;}
      if(!r.ok){landingState.errors++;return;}
      const parsed=parseLandingDetail(await r.json(),row);
      if(parsed){landingCache.set(row.id,parsed);}else landingState.errors++;
    }catch(_e){landingState.errors++;}
  }
  async function ensureLandingData(scope,rows){
    if(!$('landing-performance-intelligence')||landingState.loading||landingState.unauth||landingState.forbidden)return;
    const missing=rows.filter(r=>!landingCache.has(r.id));
    if(!missing.length){landingState.total=rows.length;landingState.processed=rows.filter(r=>landingCache.has(r.id)).length;return;}
    landingState.loading=true;landingState.scope=scope;landingState.total=rows.length;landingState.processed=rows.length-missing.length;landingState.errors=0;
    renderLanding(scope,getView(scope));
    const queue=[...missing];
    const workers=Array.from({length:Math.min(6,queue.length)},()=> (async()=>{while(queue.length&&!landingState.unauth&&!landingState.forbidden){const row=queue.shift();if(!row)break;await fetchLandingDetail(row);landingState.processed++;if(landingState.processed%3===0)renderLanding(scope,getView(scope));}})());
    await Promise.all(workers);
    landingState.loading=false;persistLandingCache();renderLanding(scope,getView(scope));
  }
  function getLandingRows(view){return view.rows.map(r=>landingCache.get(r.id)).filter(Boolean).map(item=>({...item}));}
  function landingCoverage(list){if(!list.length)return ''; const ordered=list.map(x=>x.day).sort(); return `Registros disponíveis: ${date(ordered[0])} a ${date(ordered.at(-1))}`;}
  function landingMetric(item,order,mode){return order==='gforce' ? item.gForce : (mode==='pilot'?item.avgRate:item.rate);}
  function renderLanding(scope,view){
    if(!$('landing-performance-intelligence'))return;
    const mode=$('vpf-landing-mode').value, order=$('vpf-landing-order').value, limit=$('vpf-landing-limit').value;
    const from=$('vpf-landing-start').value, to=$('vpf-landing-end').value, minCount=Math.max(1,Number($('vpf-landing-min').value)||2);
    $('vpf-landing-scope').textContent=labels[scope];
    $('vpf-landing-coverage').textContent=landingCoverage(view.rows);
    $('vpf-landing-min-wrap').style.opacity=mode==='pilot'?'1':'.65';
    $('vpf-landing-min').disabled=mode!=='pilot';
    const status=$('vpf-landing-status'),message=$('vpf-landing-message');
    let items=getLandingRows(view).filter(x=>(!from||x.day>=from)&&(!to||x.day<=to));
    const badRange=from&&to&&from>to;
    const notes=[];
    if(landingState.loading){status.className='partial';status.textContent=`Consultando pousos… ${fmt.format(Math.min(landingState.processed,landingState.total))}/${fmt.format(landingState.total||0)}`;notes.push('Buscando os detalhes dos voos recentes no NewSky.');}
    else if(landingState.unauth){status.className='error';status.textContent='Acesso ao NewSky necessário';notes.push('Faça login no NewSky no mesmo navegador e clique em Atualizar dados para habilitar a análise de pousos.');}
    else if(landingState.forbidden){status.className='error';status.textContent='Detalhamento não autorizado';notes.push('O NewSky não autorizou a consulta detalhada de alguns voos nesta sessão.');}
    else if(!view.ready.length){status.className='error';status.textContent='Histórico indisponível';notes.push('Não foi possível carregar a base de voos recentes para iniciar a análise de pousos.');}
    else if(!items.length){status.className='partial';status.textContent='Aguardando dados de pouso';notes.push('Os voos recentes foram carregados, mas ainda não há detalhamento de pouso suficiente para exibir o ranking.');}
    else {const expected=view.rows.length; status.className=items.length<expected?'partial':'ready'; status.textContent=items.length<expected?`Dados parciais · ${fmt.format(items.length)}/${fmt.format(expected)} pousos`: 'Landing performance disponível';}
    if(badRange)notes.push('A data inicial deve ser anterior ou igual à data final.');
    let data=[];
    if(!badRange){
      if(mode==='flight'){
        data=items.filter(x=>landingMetric(x,order,'flight')!==null).sort((a,b)=>(landingMetric(a,order,'flight')??9999)-(landingMetric(b,order,'flight')??9999)||(a.rate??9999)-(b.rate??9999)||a.flightCode.localeCompare(b.flightCode));
        data=data.map((x,i,arr)=>({...x,pos:i>0&&landingMetric(x,order,'flight')===landingMetric(arr[i-1],order,'flight')?arr[i-1].pos:i+1}));
      }else{
        const groups=new Map();
        for(const item of items){
          const key=item.pilotId||item.pilotName;
          if(!groups.has(key))groups.set(key,{pilotId:item.pilotId,pilotName:item.pilotName,companies:new Set(),count:0,rateSum:0,gSum:0,ratingSum:0,ratingCount:0,bestRate:null,bestG:null,bestFlight:null,latestDay:item.day});
          const g=groups.get(key);g.companies.add(item.company);g.count++;g.rateSum+=(item.rate??0);g.gSum+=(item.gForce??0);if(item.rating!==null){g.ratingSum+=item.rating;g.ratingCount++;}
          g.bestRate=g.bestRate===null||((item.rate??9999)<g.bestRate)?item.rate:g.bestRate; g.bestG=g.bestG===null||((item.gForce??9999)<g.bestG)?item.gForce:g.bestG;
          if(!g.bestFlight||((order==='gforce'?item.gForce:item.rate)??9999) < ((order==='gforce'?g.bestFlight.gForce:g.bestFlight.rate)??9999)) g.bestFlight=item;
          if(item.day>g.latestDay)g.latestDay=item.day;
        }
        data=[...groups.values()].filter(g=>g.count>=minCount).map(g=>({
          ...g, company:[...g.companies].sort().join(' + '), avgRate:g.count?g.rateSum/g.count:null, avgG:g.count?g.gSum/g.count:null, avgRating:g.ratingCount?g.ratingSum/g.ratingCount:null,
          route:g.bestFlight?.route||'—', aircraft:g.bestFlight?.aircraft||'—', quality:g.bestFlight?.quality||'Touchdown'
        })).filter(g=>landingMetric(g,order,'pilot')!==null).sort((a,b)=>(landingMetric(a,order,'pilot')??9999)-(landingMetric(b,order,'pilot')??9999)||(a.count-b.count)||a.pilotName.localeCompare(b.pilotName));
        data=data.map((x,i,arr)=>({...x,pos:i>0&&landingMetric(x,order,'pilot')===landingMetric(arr[i-1],order,'pilot')?arr[i-1].pos:i+1}));
      }
    }
    const shown=limit==='all'?data:data.slice(0,Number(limit));
    const totalFlights=items.length;
    const expected=view.rows.length;
    const bestFlight=data[0]||null;
    const bestPilot=mode==='pilot'?(data[0]?.pilotName||'—'):((()=>{const map=new Map();items.forEach(x=>map.set(x.pilotName,(map.get(x.pilotName)||0)+1));return [...map.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]?.[0]||'—';})());
    $('vpf-landing-kpis').innerHTML=[
      ['Pousos analisados', view.ready.length&&!badRange?fmt.format(totalFlights):'—'],
      ['Melhor referência', bestFlight ? (mode==='pilot'?bestPilot:bestFlight.flightCode) : '—'],
      ['Melhor FPM', bestFlight&&((mode==='pilot'?bestFlight.avgRate:bestFlight.rate)!==null)?landingFmt(mode==='pilot'?bestFlight.avgRate:bestFlight.rate):'—'],
      ['Melhor G-Force', bestFlight&&((mode==='pilot'?bestFlight.avgG:bestFlight.gForce)!==null)?gFmt(mode==='pilot'?bestFlight.avgG:bestFlight.gForce):'—']
    ].map(([l,v])=>`<div><small>${esc(l)}</small><strong>${esc(v)}</strong></div>`).join('');
    if(!landingState.loading&&view.ready.length&&expected&&items.length<expected&&!landingState.unauth&&!landingState.forbidden)notes.push(`Painel em construção dinâmica: ${fmt.format(items.length)} de ${fmt.format(expected)} voos recentes já tiveram o pouso detalhado processado nesta sessão.`);
    if(mode==='pilot')notes.push(`Ranking de pilotos considera média de pouso e mínimo de ${fmt.format(minCount)} pousos válidos.`);
    if(landingState.errors)notes.push(`${fmt.format(landingState.errors)} consulta(s) de detalhe não retornaram um pouso utilizável.`);
    if(!shown.length && !landingState.loading && !landingState.unauth && !landingState.forbidden && view.ready.length)notes.push('Nenhum resultado elegível para os filtros selecionados.');
    message.textContent=notes.join(' '); message.className=notes.length?'warn':'';
    $('vpf-landing-results').hidden=!shown.length;
    $('vpf-landing-count').textContent=shown.length?`${fmt.format(shown.length)} de ${fmt.format(data.length)} ${mode==='pilot'?'pilotos':'pousos'}`:'';
    $('vpf-landing-chart-title').textContent=mode==='pilot'?(order==='gforce'?'Pilotos com menor média de G-Force':'Pilotos com menor média de FPM'):(order==='gforce'?'Pousos com menor G-Force':'Pousos com menor FPM');
    const metricValue=x=>landingMetric(x,order,mode);
    const vals=shown.map(metricValue).filter(v=>v!==null); const max=Math.max(1,...vals), min=Math.min(...vals,0); const span=Math.max(1,max-min);
    const width=v=>Math.max(14,100-((v-min)/span)*86);
    $('vpf-landing-chart').classList.toggle('vax',scope==='vax');
    $('vpf-landing-chart').innerHTML=shown.map(item=>{
      const primary=mode==='pilot'?item.pilotName:item.flightCode;
      const secondary=mode==='pilot'?`${item.company} · ${fmt.format(item.count)} pousos · melhor voo ${item.bestFlight?.flightCode||'—'}`:`${item.pilotName} · ${item.route} · ${item.aircraft}`;
      const badge=mode==='pilot'?`<span class="vpf-landing-badge"><i class="fas fa-award" aria-hidden="true"></i>${esc(item.quality||'Melhor toque')}</span>`:`<span class="vpf-landing-badge"><i class="fas fa-award" aria-hidden="true"></i>${esc(item.quality||'Touchdown')}</span>`;
      const right=order==='gforce'?gFmt(mode==='pilot'?item.avgG:item.gForce):landingFmt(mode==='pilot'?item.avgRate:item.rate);
      return `<div class="vpf-landing-bar-row${item.pos===1?' first':''}"><span class="vpf-landing-position">${item.pos===null?'—':item.pos+'º'}</span><div><b>${esc(primary)}</b><small>${esc(secondary)}</small>${badge}</div><div class="vpf-landing-track" aria-hidden="true"><span style="width:${width(metricValue(item))}%"></span></div><strong>${esc(right)}</strong></div>`;
    }).join('');
    if(mode==='flight'){
      $('vpf-landing-table-head').innerHTML='<tr><th>Pos.</th><th>Voo</th><th>Piloto</th><th>Rota</th><th>FPM</th><th>G-Force</th><th>Rating</th><th>Toque</th><th>Dist. toque</th></tr>';
      $('vpf-landing-table-body').innerHTML=shown.map(item=>`<tr><td>${item.pos===null?'—':item.pos+'º'}</td><td><b>${esc(item.flightCode)}</b><br><small>${esc(item.aircraft)}</small></td><td>${esc(item.pilotName)}</td><td>${esc(item.route)}</td><td>${esc(landingFmt(item.rate))}</td><td>${esc(gFmt(item.gForce))}</td><td>${esc(ratingFmt(item.rating))}</td><td>${esc(item.quality||'Touchdown')}</td><td>${item.touchDistance!=null?esc(fmt.format(item.touchDistance)+' m'):'—'}</td></tr>`).join('');
    }else{
      $('vpf-landing-table-head').innerHTML='<tr><th>Pos.</th><th>Piloto</th><th>Vínculo</th><th>Pousos</th><th>Média FPM</th><th>Melhor FPM</th><th>Média G</th><th>Rating médio</th><th>Melhor voo</th></tr>';
      $('vpf-landing-table-body').innerHTML=shown.map(item=>`<tr><td>${item.pos===null?'—':item.pos+'º'}</td><td><b>${esc(item.pilotName)}</b></td><td>${esc(item.company)}</td><td>${esc(fmt.format(item.count))}</td><td>${esc(landingFmt(item.avgRate))}</td><td>${esc(landingFmt(item.bestRate))}</td><td>${esc(gFmt(item.avgG))}</td><td>${esc(ratingFmt(item.avgRating))}</td><td>${esc(item.bestFlight?.flightCode||'—')}</td></tr>`).join('');
    }
  }
  function refreshLanding(){const scope=$('scope').value,view=getView(scope);renderLanding(scope,view);if(view.ready.length&&!landingState.unauth&&!landingState.forbidden)ensureLandingData(scope,view.rows);}
  if($('landing-performance-intelligence')){
    ['mode','order','limit','min','start','end'].forEach(k=>$('vpf-landing-'+k).addEventListener('change',refreshLanding));
    $('vpf-landing-reset').addEventListener('click',()=>{for(const [k,v] of Object.entries({mode:'flight',order:'rate',limit:'10',min:'2',start:'',end:''}))$('vpf-landing-'+k).value=v;refreshLanding();});
  }

  function render(){
    const scope=$('scope').value,view=getView(scope), {group,buckets}=aggregate(view);
    renderRoutes(scope,view);
    renderLanding(scope,view);
    if(view.ready.length&&!landingState.loading&&!landingState.unauth&&!landingState.forbidden)ensureLandingData(scope,view.rows);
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
