/* VOLAR Weather Center V1.14.2 — Operational Alignment.
 * Presentation-only enhancement. All NOAA, wind, runway calculations, SVG
 * rendering and weather animations remain in their existing modules.
 * Preferences are documentary references; no automatic runway selection.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const parseWind = raw => {
    const match = String(raw || '').toUpperCase().match(/(?:^|\s)(\d{3}|VRB)(\d{2,3})(?:G\d{2,3})?(KT|MPS|KMH)(?=\s|$)/);
    if (!match) return null;
    const factor = match[3] === 'MPS' ? 1.943844 : match[3] === 'KMH' ? 1 / 1.852 : 1;
    return {direction:match[1], speedKt:Number(match[2]) * factor};
  };
  const configText = row => {
    const cmp = { '<':'inferior a', '<=':'até', '>':'superior a', '>=':'pelo menos' }[row.tailwind_operator] || '';
    const limit = Number(row.tailwind_limit_kt);
    const limits = cmp && row.tailwind_limit_kt !== '' && Number.isFinite(limit)
      ? `Componente de cauda ${cmp} ${limit} kt` : '';
    const dry = row.requires_dry_runway === 'YES' ? 'pista seca exigida' : '';
    return [limits,dry].filter(Boolean).join(' · ');
  };
  let requestCounter = 0;
  let lastRaw = '';
  let preferencesWrapper;
  let preferenceCard;
  let runwayTarget;
  let syncOperationalVisibility = () => {};

  function installLayout() {
    const panel = $('vwc-results');
    const body = panel?.querySelector(':scope > .vwc-body');
    if (!body || body.querySelector('.v14-workspace')) return;
    // The existing visual module creates these two nodes and owns their content.
    const visual = $('vvi-visual-summary');
    const guide = $('vvi-metar-guide');
    if (!visual || !guide) return;
    const workspace = el('div','v14-workspace');
    const left = el('div','v14-left');
    const right = el('div','v14-right');
    const operationalRow = el('section','v14-operational-row');
    operationalRow.id = 'v14-operational-row';
    operationalRow.setAttribute('aria-label','Referências e inteligência de pistas');
    operationalRow.hidden = true;
    const referenceCol = el('div','v14-operation-reference');
    const intelligenceCol = el('div','v14-operation-intelligence');
    const tail = el('div','v14-tail');
    const meta = body.querySelector('.vwc-meta');
    const prefTarget = $('vwc-runway-intelligence');
    const leftNodes = [visual,body.querySelector('.vwc-complementary'),body.querySelector('.vwc-section-label'),$('vwc-raw'),$('vwc-wx-details')];
    const rightNodes = [$('vwc-runway')];
    if (!meta || !prefTarget || [...leftNodes,...rightNodes].some(node => !node)) return;

    // Row 1 is exclusively the operational METAR and the original runway compass.
    body.insertBefore(workspace,body.firstChild);
    body.insertBefore(meta,workspace);
    meta.classList.add('v14-meta');
    workspace.append(left,right);
    for (const node of leftNodes) left.appendChild(node);
    for (const node of rightNodes) right.appendChild(node);
    runwayTarget = $('vwc-runway');

    // Row 2: documentary runway reference and Runway Intelligence side by side.
    preferenceCard = el('section','v14-preference-highlight');
    preferenceCard.id = 'v14-preference-highlight';
    preferenceCard.hidden = true;
    referenceCol.append(preferenceCard);
    preferencesWrapper = el('details','v14-preferences-toggle');
    preferencesWrapper.hidden = true;
    preferencesWrapper.open = true; // Available records displayed immediately.
    preferencesWrapper.append(el('summary','', 'RUNWAY INTELLIGENCE · fontes, condições e limitações'));
    preferencesWrapper.append(prefTarget);
    intelligenceCol.append(preferencesWrapper);

    // Complete runway inventory is retained, but collapsed below Runway Intelligence.
    const inventoryWrapper = el('details','v14-inventory-toggle');
    inventoryWrapper.hidden = true;
    inventoryWrapper.append(el('summary','', 'Pistas cadastradas · componentes de proa, cauda e través'));
    intelligenceCol.append(inventoryWrapper);
    operationalRow.append(referenceCol,intelligenceCol);
    workspace.after(operationalRow);

    syncOperationalVisibility = () => {
      const hasReference = !preferenceCard.hidden;
      const hasDocuments = !prefTarget.hidden;
      const hasInventory = !inventoryWrapper.hidden;
      referenceCol.hidden = !hasReference;
      intelligenceCol.hidden = !hasDocuments && !hasInventory;
      preferencesWrapper.hidden = !hasDocuments;
      operationalRow.hidden = !hasReference && !hasDocuments && !hasInventory;
      operationalRow.classList.toggle('v14-single-column',!hasReference || (!hasDocuments && !hasInventory));
    };

    const runwayObserver = new MutationObserver(() => {
      const inventory = runwayTarget.querySelector('.vrm-inventory');
      if (!inventory) return;
      const previous = inventoryWrapper.querySelector('.vrm-inventory');
      if (previous && previous !== inventory) previous.remove();
      inventoryWrapper.append(inventory);
      inventoryWrapper.hidden = false;
      syncOperationalVisibility();
    });
    runwayObserver.observe(runwayTarget,{childList:true,subtree:true});

    const prefObserver = new MutationObserver(syncOperationalVisibility);
    prefObserver.observe(prefTarget,{attributes:true,attributeFilter:['hidden'],childList:true});
    syncOperationalVisibility();

    // Row 3: operational notices and, last, the full-width METAR guide.
    const alert = $('vwc-stale'), note = body.querySelector('.vwc-info');
    body.append(tail);
    if (alert) tail.append(alert);
    if (note) tail.append(note);
    guide.classList.add('v14-final-guide');
    body.append(guide);

    const rawElement = $('vwc-raw');
    new MutationObserver(() => {
      const raw = rawElement.textContent.trim();
      if (!raw || raw === lastRaw) return;
      lastRaw = raw;
      // Avoid showing an earlier airport's inventory during a new consultation.
      inventoryWrapper.querySelector('.vrm-inventory')?.remove();
      inventoryWrapper.hidden = true;
      preferencesWrapper.open = true;
      syncOperationalVisibility();
      void refreshReference(raw);
    }).observe(rawElement,{childList:true,subtree:true,characterData:true});
    if (rawElement.textContent.trim()) void refreshReference(rawElement.textContent.trim());
  }

  async function refreshReference(raw) {
    const serial = ++requestCounter;
    preferenceCard.hidden = true;
    preferenceCard.replaceChildren();
    syncOperationalVisibility();
    const code = String($('vwc-result-title')?.textContent || '').match(/\b[A-Z]{4}\b/)?.[0];
    const wind = parseWind(raw);
    if (!code || !wind || !(wind.speedKt < 7)) return;
    if (!window.VolarRunwayPreferences?.lookup) return;
    let entries;
    try { entries = await window.VolarRunwayPreferences.lookup(code); }
    catch (err) { console.warn('[Volar V1.14] Preferências não disponíveis:',err); return; }
    if (serial !== requestCounter || raw !== $('vwc-raw').textContent.trim()) return;
    // AIP and unverified simulation references are intentionally not conflated.
    const official = entries.filter(row => row.runway && String(row.rule_type || '').startsWith('OFFICIAL_AIP_PREFERENCE'));
    const simulation = official.length ? [] : entries.filter(row=>row.runway && row.rule_type === 'SIMULATION_REFERENCE_UNVERIFIED');
    const chosen = official.length ? official : simulation;
    if (!chosen.length) return;
    const isOfficial = official.length > 0;
    const header = el('div','v14-pref-heading');
    header.append(el('span','',isOfficial ? 'PISTAS PREFERENCIAIS · REFERÊNCIA AIP' : 'REFERÊNCIA DE SIMULAÇÃO · NÃO VALIDADA'));
    header.append(el('span','v14-pref-badge'+(isOfficial?'':' sim'),isOfficial ? 'VENTO ABAIXO DE 7 KT' : 'NÃO OFICIAL'));
    const list = el('div','v14-pref-list');
    const operation = {LANDING:'Pouso',TAKEOFF:'Decolagem',BOTH:'Pouso / decolagem'};
    for (const row of chosen) {
      const pill=el('div','v14-pref-pill');
      pill.append(el('strong','',String(row.runway).trim()),el('span','',operation[row.operation] || 'Preferência'));
      list.append(pill);
    }
    preferenceCard.append(header,list);
    const constraints = [...new Set(chosen.map(configText).filter(Boolean))];
    const note = isOfficial
      ? 'Referência documental, não a pista em uso. ' + (constraints.length ? constraints.join(' · ') + '. ' : '') + 'O limite publicado é de componente de cauda, não de vento total. Condições da AIP, pista, ATIS e ATC devem ser confirmadas.'
      : 'Informação de simulação ainda não confirmada no WebEye/ATIS da IVAO ou AIP. Não utilizar como pista operacional determinada.';
    preferenceCard.append(el('p','v14-pref-note',note));
    preferenceCard.hidden = false;
    syncOperationalVisibility();
  }
  function boot() {
    if ($('vvi-visual-summary') && $('vvi-metar-guide')) installLayout();
    else requestAnimationFrame(installLayout);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
