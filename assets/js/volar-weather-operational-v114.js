/* VOLAR Weather Center V1.14.4 — Alternativas globais pelo vento; layout V1.14.3 preservado.
 * Camada de apresentação. NÃO modifica motores de NOAA, vento, preferências,
 * multi-runway, SVG original ou animações meteorológicas.
 * Preferências: somente referência documental; auto_apply permanece NO.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const readWind = raw => {
    const hit = String(raw || '').toUpperCase().match(/(?:^|\s)(\d{3}|VRB)(\d{2,3})(?:G\d{2,3})?(KT|MPS|KMH)(?=\s|$)/);
    if (!hit) return null;
    const conversion = hit[3] === 'MPS' ? 1.943844 : hit[3] === 'KMH' ? 1 / 1.852 : 1;
    return { direction: hit[1], speedKt: Number(hit[2]) * conversion };
  };
  const fmtKt = speed => Number(speed).toLocaleString('pt-BR',{maximumFractionDigits:1});
  const constraints = row => {
    const comparator = {'<':'inferior a','<=':'até','>':'superior a','>=':'pelo menos'}[row.tailwind_operator];
    const limit = Number(row.tailwind_limit_kt);
    const cauda = comparator && row.tailwind_limit_kt !== '' && Number.isFinite(limit)
      ? `cauda ${comparator} ${limit} kt` : '';
    const seca = row.requires_dry_runway === 'YES' ? 'pista seca' : '';
    return [cauda,seca].filter(Boolean).join(' · ');
  };
  let serial = 0, lastRaw = '';
  let prefCard, windCard, docPanel, inventoryPanel, compassTarget;
  let documentsTarget;

  function setWindWaiting(message) {
    const content = windCard.querySelector('.v143-wind-content');
    if (!content) return;
    content.replaceChildren(make('p','v143-empty',message));
  }

  // V1.14.4 — duas DIREÇÕES distintas, com componente de proa positiva.
  // Reutiliza os mesmos model.ends já calculados por VolarMultiRunway.render.
  // Paralelas (10L/10R) formam um grupo; não são duas alternativas diferentes.
  function favorableDirections(model) {
    if (!model?.wind?.valid || !Array.isArray(model.ends)) return [];
    const groups = new Map();
    for (const end of model.ends) {
      if (!end || end.runway?.closed || !Number.isFinite(end.head) || end.head <= 0.05 ||
          !Number.isFinite(end.cross) || !/^(0[1-9]|[12][0-9]|3[0-6])[LCR]?$/.test(String(end.name || ''))) continue;
      const groupKey = String(end.name).slice(0,2);
      const list = groups.get(groupKey) || [];
      list.push(end);
      groups.set(groupKey,list);
    }
    return [...groups.values()].map(ends => {
      ends.sort((a,b)=>b.head-a.head || String(a.name).localeCompare(String(b.name)));
      const names = [...new Set(ends.map(x=>String(x.name)))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
      const lengths = ends.map(x=>Number(x.runway?.lengthFt)).filter(x=>Number.isFinite(x)&&x>0);
      return {names,representative:ends[0],head:ends[0].head,cross:ends[0].cross,
        lengthFt:lengths.length?Math.max(...lengths):null};
    }).sort((a,b)=>b.head-a.head || a.names[0].localeCompare(b.names[0])).slice(0,2);
  }

  function renderFavorableWind(event) {
    if (!windCard || !compassTarget) return;
    const {icao,raw,model} = event?.detail || {};
    const activeCode = String($('vwc-result-title')?.textContent || '').match(/\b[A-Z]{4}\b/)?.[0];
    if (!activeCode || icao !== activeCode ||
        String(raw || '').trim() !== String($('vwc-raw')?.textContent || '').trim()) return;
    const directions = favorableDirections(model);
    const previous = windCard.querySelector('.v144-directions');
    if (previous) previous.remove();
    delete windCard.dataset.v144Rendered;
    if (!directions.length) return; // Vento calmo/variável: resumo antigo continua visível.

    const section = make('div','v144-directions');
    section.setAttribute('aria-label','Até duas direções de pista favoráveis ao vento');
    section.append(make('h3','v144-heading','PISTAS FAVORÁVEIS AO VENTO'));
    const subtitle = make('p','v144-subtitle',
      'Ordenadas pela componente de proa calculada · pistas paralelas agrupadas');
    section.append(subtitle);
    const row = make('div','v144-direction-grid');
    for (let i=0;i<directions.length;i++) {
      const info=directions[i];
      const item=make('article','v144-direction-card'+(i===0?' v144-primary':''));
      const top=make('div','v144-direction-top');
      top.append(make('span','v144-direction-label',i===0?'MAIOR PROA':'OUTRA DIREÇÃO FAVORÁVEL'));
      top.append(make('strong','v144-direction-name',info.names.join(' / ')));
      item.append(top);
      const metrics=make('div','v144-components');
      const head=make('div');
      head.append(make('small','','Proa'),make('strong','',fmtKt(info.head)+' kt'));
      const cross=make('div');
      const side = Math.abs(info.cross)<0.05?'':(info.cross<0?' da esquerda':' da direita');
      cross.append(make('small','','Través'+side),make('strong','',fmtKt(Math.abs(info.cross))+' kt'));
      metrics.append(head,cross);
      item.append(metrics);
      if (info.lengthFt!==null) {
        const meters=Math.round(info.lengthFt*0.3048).toLocaleString('pt-BR');
        item.append(make('p','v144-length','Comprimento físico cadastrado: '+meters+' m'));
      }
      row.append(item);
    }
    section.append(row);
    if (directions.length===1) section.append(make('p','v144-advisory',
      'Não há uma segunda direção com componente positiva de vento de proa no inventário consultado.'));
    const w=model.wind;
    const note='Análise matemática pelo vento sustentado '+
      (Number.isFinite(w.dir)?String(Math.round(w.dir)).padStart(3,'0')+'° / ':'')+
      fmtKt(w.speed)+' kt. '+
      'O comprimento físico não equivale a LDA/TORA nem comprova adequação a uma aeronave. '+
      'Não indica pista em uso; confirme desempenho, ATIS/ATC, AIP e NOTAM.';
    section.append(make('p','v144-advisory',note));
    windCard.append(section);
    windCard.dataset.v144Rendered='true';
  }

  function updateRunwayParts() {
    if (!compassTarget) return;
    // O módulo original renderiza resumo, SVG e inventário em um único bloco.
    // Mover os NÓS já renderizados preserva a geometria e todos os cálculos.
    const summary = compassTarget.querySelector(':scope > .vrw-runway-summary');
    const inventory = compassTarget.querySelector(':scope > .vrm-inventory');
    if (summary) windCard.querySelector('.v143-wind-content').replaceChildren(summary);
    if (inventory) {
      inventoryPanel.querySelector('.v143-inventory-content').replaceChildren(inventory);
    }
    const hasCompass = Boolean(compassTarget.querySelector('.vrw-compass'));
    const sourceText = compassTarget.textContent.trim();
    const isBusy = /consultando|carregando/i.test(sourceText);
    // Sem inventário, a interface não deve ficar eternamente em "Consultando".
    if (!inventory && !isBusy && sourceText) {
      const inventoryContent = inventoryPanel.querySelector('.v143-inventory-content');
      if (!hasCompass && inventoryContent?.querySelector('.v143-empty')) {
        inventoryContent.replaceChildren(make('p','v143-empty','Inventário de pistas não encontrado ou indisponível para esta consulta.'));
      } else if (hasCompass && inventoryContent?.querySelector('.v143-empty')) {
        inventoryContent.replaceChildren(make('p','v143-empty','Inventário detalhado não disponível na fonte consultada.'));
      }
    }
    if (!summary && !hasCompass && !isBusy && sourceText) {
      setWindWaiting('Sem indicação calculada disponível. Confira ATIS/ATC e as referências documentais.');
    }
  }

  function updateDocumentStatus() {
    if (!docPanel || !documentsTarget) return;
    const empty = docPanel.querySelector('.v143-document-empty');
    if (empty) empty.hidden = !documentsTarget.hidden;
  }

  function renderPreferenceMessage(title, badge, primary, explanation) {
    prefCard.replaceChildren();
    const header = make('div','v14-pref-heading');
    header.append(make('span','',title));
    if (badge) header.append(make('span','v14-pref-badge neutral',badge));
    prefCard.append(header,make('p','v143-preference-primary',primary));
    if (explanation) prefCard.append(make('p','v14-pref-note',explanation));
    prefCard.dataset.state = 'neutral';
  }

  async function updatePreference(raw) {
    const current = ++serial;
    const match = String($('vwc-result-title')?.textContent || '').match(/\b[A-Z]{4}\b/);
    const code = match ? match[0] : '';
    const wind = readWind(raw);
    prefCard.dataset.state = 'loading';
    if (!code) {
      renderPreferenceMessage('PISTA PREFERENCIAL · REFERÊNCIA OPERACIONAL', '', 'Aeroporto não identificado.', 'Confira o METAR original.');
      return;
    }
    if (!wind) {
      renderPreferenceMessage('PISTA PREFERENCIAL · REFERÊNCIA OPERACIONAL','VENTO INDISPONÍVEL','Sem vento conclusivo no METAR','Não é possível priorizar pista pelo vento. Consulte ATIS/ATC e documentação vigente.');
      return;
    }
    if (wind.speedKt >= 7) {
      renderPreferenceMessage('PISTA PREFERENCIAL · REFERÊNCIA OPERACIONAL', `${fmtKt(wind.speedKt)} KT`,
        'Priorize a análise da pista pelo vento',
        'O destaque de referência para vento inferior a 7 kt não foi acionado. Confira proa, cauda e través no quadro ao lado, além de ATIS/ATC e restrições da AIP.');
      return;
    }
    renderPreferenceMessage('PISTA PREFERENCIAL · REFERÊNCIA OPERACIONAL','CONSULTANDO','Consultando referências cadastradas…','Condições documentadas devem ser confirmadas antes de qualquer decisão.');
    if (!window.VolarRunwayPreferences?.lookup) {
      renderPreferenceMessage('PISTA PREFERENCIAL · REFERÊNCIA OPERACIONAL','SEM BASE','Preferência indisponível','O módulo de referências não está disponível. Consulte a pista pelo vento e ATIS/ATC.');
      return;
    }
    let entries;
    try { entries = await window.VolarRunwayPreferences.lookup(code); }
    catch (ex) {
      if (current !== serial) return;
      console.warn('[Volar V1.14.3] Falha ao consultar preferências:',ex);
      renderPreferenceMessage('PISTA PREFERENCIAL · REFERÊNCIA OPERACIONAL','SEM BASE','Referência temporariamente indisponível','Consulte a pista pelo vento e ATIS/ATC.');
      return;
    }
    if (current !== serial || raw !== $('vwc-raw')?.textContent.trim()) return;
    const official = entries.filter(row => String(row.runway || '').trim() && String(row.rule_type || '').startsWith('OFFICIAL_AIP_PREFERENCE'));
    const simulation = official.length ? [] : entries.filter(row => String(row.runway || '').trim() && row.rule_type === 'SIMULATION_REFERENCE_UNVERIFIED');
    const chosen = official.length ? official : simulation;
    if (!chosen.length) {
      renderPreferenceMessage('PISTA PREFERENCIAL · REFERÊNCIA OPERACIONAL','SEM REGISTRO',
        'Sem preferência de pista cadastrada',
        'Com vento inferior a 7 kt, a referência documental não está disponível na nossa base. Consulte a análise do vento e ATIS/ATC.');
      return;
    }
    const isOfficial = official.length > 0;
    prefCard.replaceChildren();
    const header = make('div','v14-pref-heading');
    header.append(make('span','',isOfficial ? 'PISTA PREFERENCIAL · REFERÊNCIA AIP' : 'REFERÊNCIA DE SIMULAÇÃO · NÃO VALIDADA'));
    header.append(make('span','v14-pref-badge'+(isOfficial?'':' sim'),'VENTO < 7 KT'));
    const list = make('div','v14-pref-list');
    const labels = {LANDING:'Pouso',TAKEOFF:'Decolagem',BOTH:'Pouso / decolagem'};
    for (const row of chosen) {
      const pill = make('div','v14-pref-pill');
      pill.append(make('strong','',String(row.runway).trim()),make('span','',labels[row.operation] || 'Referência'));
      list.append(pill);
    }
    const conditions = [...new Set(chosen.map(constraints).filter(Boolean))];
    const directional = wind.direction === 'VRB' || wind.speedKt === 0;
    const text = isOfficial
      ? 'Referência documental; NÃO indica a pista em uso. ' +
        (conditions.length ? 'Condições registradas: '+ conditions.join(' · ') + '. ' : '') +
        'AIP utiliza componente de cauda, não necessariamente vento total. Confirme pista seca, configurações, NOTAM, ATIS e ATC.' +
        (directional ? ' Vento calmo/variável: sem direção meteorológica conclusiva.' : '')
      : 'Referência de simulação NÃO validada como preferência oficial, nem ATIS ativo. Confirme AIP e ATIS/ATC.';
    prefCard.append(header,list,make('p','v14-pref-note',text));
    prefCard.dataset.state = isOfficial ? 'documented' : 'simulation';
  }

  function install() {
    const body = $('vwc-results')?.querySelector(':scope > .vwc-body');
    const visual = $('vvi-visual-summary');
    const guide = $('vvi-metar-guide');
    const meta = body?.querySelector('.vwc-meta');
    compassTarget = $('vwc-runway');
    documentsTarget = $('vwc-runway-intelligence');
    if (!body || !visual || !guide || !meta || !compassTarget || !documentsTarget) return;
    if (body.querySelector('.v14-workspace')) return;

    const workspace = make('div','v14-workspace');
    const left = make('div','v14-left');
    const right = make('div','v14-right');
    body.insertBefore(workspace,body.firstChild);
    body.insertBefore(meta,workspace);
    meta.classList.add('v14-meta');
    workspace.append(left,right);
    // LINHA 1: somente dados meteorológicos (esquerda) e rosa original (direita).
    for (const node of [visual,body.querySelector('.vwc-complementary'),body.querySelector('.vwc-section-label'),$('vwc-raw'),$('vwc-wx-details')]) {
      if (node) left.appendChild(node);
    }
    right.append(compassTarget);

    // LINHA 2: duas caixas fixas, visíveis em qualquer condição de vento.
    const runwayRow = make('section','v143-runway-row');
    runwayRow.setAttribute('aria-label','Pistas e vento');
    prefCard = make('section','v14-preference-highlight v143-preference-card');
    prefCard.id = 'v14-preference-highlight';
    windCard = make('section','v143-wind-card');
    windCard.append(make('div','v143-wind-content'));
    renderPreferenceMessage('PISTA PREFERENCIAL · REFERÊNCIA OPERACIONAL','','Aguardando consulta METAR…','');
    setWindWaiting('Aguardando cálculo das componentes do vento…');
    runwayRow.append(prefCard,windCard);
    workspace.after(runwayRow);

    // LINHA 3: Runway Intelligence documental com dados originais.
    docPanel = make('section','v143-document-panel');
    docPanel.setAttribute('aria-label','Runway Intelligence: preferências documentadas');
    docPanel.append(make('h3','v143-band-title','RUNWAY INTELLIGENCE · PREFERÊNCIAS E LIMITAÇÕES'));
    const docEmpty = make('p','v143-document-empty','Nenhuma preferência documental detalhada disponível para esta consulta. Consulte ATIS/ATC e AIP.');
    docPanel.append(docEmpty,documentsTarget);
    runwayRow.after(docPanel);
    new MutationObserver(updateDocumentStatus).observe(documentsTarget,{attributes:true,attributeFilter:['hidden'],childList:true});
    updateDocumentStatus();

    // LINHA 4: inventário e todos os componentes do vento por pista, sem duplicação.
    inventoryPanel = make('section','v143-inventory-panel');
    inventoryPanel.setAttribute('aria-label','Pistas cadastradas');
    inventoryPanel.append(make('h3','v143-band-title','PISTAS CADASTRADAS · COMPONENTES DO VENTO'));
    const inventoryContent = make('div','v143-inventory-content');
    inventoryContent.append(make('p','v143-empty','Consultando inventário mundial de pistas…'));
    inventoryPanel.append(inventoryContent);
    docPanel.after(inventoryPanel);
    new MutationObserver(updateRunwayParts).observe(compassTarget,{childList:true,subtree:true});

    // LINHA 5: avisos antes do guia educativo, que fica como última seção.
    const tail = make('div','v14-tail');
    const stale = $('vwc-stale');
    const note = body.querySelector('.vwc-info');
    inventoryPanel.after(tail);
    if (stale) tail.append(stale);
    if (note) tail.append(note);
    // Os campos históricos ocultos seguem disponíveis, mas não ficam após o guia.
    const originalMetrics = body.querySelector('.vwc-original-metrics');
    if (originalMetrics) body.insertBefore(originalMetrics, tail);
    guide.classList.add('v14-final-guide');
    tail.after(guide);

    document.addEventListener('vwc:runway-model',renderFavorableWind);

    const rawNode = $('vwc-raw');
    const onNewMetar = () => {
      const raw = rawNode.textContent.trim();
      if (!raw || lastRaw === raw) return;
      lastRaw = raw;
      serial++;
      delete windCard.dataset.v144Rendered;
      windCard.querySelector('.v144-directions')?.remove();
      setWindWaiting('Calculando a pista mais favorável ao vento…');
      inventoryContent.replaceChildren(make('p','v143-empty','Consultando pistas cadastradas…'));
      void updatePreference(raw);
    };
    new MutationObserver(onNewMetar).observe(rawNode,{childList:true,subtree:true,characterData:true});
    onNewMetar();
  }
  function start() {
    if ($('vvi-visual-summary') && $('vvi-metar-guide')) install();
    else requestAnimationFrame(install);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
