/* VOLAR Weather Center V1.14.0 — Operational Layout.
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

  function installLayout() {
    const panel = $('vwc-results');
    const body = panel?.querySelector(':scope > .vwc-body');
    if (!body || body.querySelector('.v14-workspace')) return;
    // Wait until volar-weather-visual.js has inserted its dynamic strip and guide.
    const visual = $('vvi-visual-summary');
    const guide = $('vvi-metar-guide');
    if (!visual || !guide) return;
    const workspace = el('div','v14-workspace');
    const left = el('div','v14-left');
    const right = el('div','v14-right');
    const tail = el('div','v14-tail');
    const leftNodes = [body.querySelector('.vwc-meta'),visual,body.querySelector('.vwc-complementary'),body.querySelector('.vwc-section-label'),$('vwc-raw'),guide,$('vwc-wx-details')];
    const rightNodes = [$('vwc-runway'),$('vwc-runway-intelligence')];
    if ([...leftNodes,...rightNodes].some(node=>!node)) return;
    body.insertBefore(workspace,body.firstChild);
    workspace.append(left,right);
    for (const node of leftNodes) left.appendChild(node);
    for (const node of rightNodes) right.appendChild(node);
    preferenceCard = el('section','v14-preference-highlight');
    preferenceCard.id = 'v14-preference-highlight';
    preferenceCard.hidden = true;
    right.insertBefore(preferenceCard,$('vwc-runway'));
    runwayTarget = $('vwc-runway');
    const prefTarget = $('vwc-runway-intelligence');
    preferencesWrapper = el('details','v14-preferences-toggle');
    preferencesWrapper.hidden = true;
    preferencesWrapper.append(el('summary','', 'Preferências documentadas · fonte, condições e limitações'));
    prefTarget.before(preferencesWrapper);
    preferencesWrapper.append(prefTarget);
    const alert = $('vwc-stale'), note = body.querySelector('.vwc-info');
    if (alert && note) {
      body.insertBefore(tail,body.querySelector('.vwc-foot'));
      tail.append(alert,note);
    }
    // A collapsed inventory keeps every runway metric accessible without adding
    // an unnecessary full-page block after the enlarged compass.
    const runwayObserver = new MutationObserver(() => {
      const inventory = runwayTarget.querySelector('.vrm-inventory');
      if (inventory && !inventory.closest('.v14-inventory-toggle')) {
        const wrapper = el('details','v14-inventory-toggle');
        wrapper.append(el('summary','', 'Pistas cadastradas · componentes de proa, cauda e través'));
        inventory.before(wrapper);
        wrapper.append(inventory);
      }
    });
    runwayObserver.observe(runwayTarget,{childList:true,subtree:true});
    const prefObserver = new MutationObserver(() => {
      preferencesWrapper.hidden = prefTarget.hidden;
    });
    prefObserver.observe(prefTarget,{attributes:true,attributeFilter:['hidden'],childList:true});
    preferencesWrapper.hidden = prefTarget.hidden;
    const rawElement = $('vwc-raw');
    new MutationObserver(() => {
      const raw = rawElement.textContent.trim();
      if (!raw || raw === lastRaw) return;
      lastRaw = raw;
      void refreshReference(raw);
    }).observe(rawElement,{childList:true,subtree:true,characterData:true});
    if (rawElement.textContent.trim()) void refreshReference(rawElement.textContent.trim());
  }

  async function refreshReference(raw) {
    const serial = ++requestCounter;
    preferenceCard.hidden = true;
    preferenceCard.replaceChildren();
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
  }
  function boot() {
    if ($('vvi-visual-summary') && $('vvi-metar-guide')) installLayout();
    else requestAnimationFrame(installLayout);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
