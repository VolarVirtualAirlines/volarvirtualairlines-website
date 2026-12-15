/* VOLAR Weather Center V1.12.5 — Parallel Runway Side Correction (worldwide)
 * Dados físicos: inventário mundial Volar gerado a partir do OurAirports.
 * Fallback: inventário do módulo VolarRunwayWind.load(ICAO).
 * Dados de preferência operacional são independentes (VolarRunwayPreferences).
 * NÃO identifica pista em uso nem substitui AIP/NOTAM/ATIS/ATC.
 */
(function (global) {
  'use strict';
  const INVENTORY_URL = '/assets/data/runway/volar_runways_world.csv';
  const RAD = Math.PI / 180;
  // Faixas exclusivamente informativas, não limites para escolha operacional de pista.
  const LOW_HEADWIND_KT = 2.0;
  const LOW_ADVANTAGE_KT = 2.5;
  const norm = d => ((d % 360) + 360) % 360;
  const value = x => x !== null && x !== undefined && String(x).trim() !== '';
  const clean = x => String(x ?? '').trim().toUpperCase();
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pick = (obj, names) => { for (const k of names) if (obj && value(obj[k])) return obj[k]; return null; };
  const deg = x => {
    if (!value(x)) return null;
    const n = Number(String(x).replace(',', '.'));
    return Number.isFinite(n) && n >= 0 && n <= 360 ? norm(n) : null;
  };
  const ident = x => {
    const m = /^(0?[1-9]|[12]\d|3[0-6])([LCR]?)$/.exec(clean(x).replace(/^RWY\s*/, '').replace(/\s+/g, ''));
    return m ? String(Number(m[1])).padStart(2, '0') + m[2] : null;
  };
  const flip = x => {
    if (!x) return null;
    const n = (Number(x.slice(0, 2)) + 17) % 36 + 1;
    return String(n).padStart(2, '0') + ({ L: 'R', R: 'L', C: 'C' }[x.slice(2)] || '');
  };
  const estimate = x => x ? norm(Number(x.slice(0, 2)) * 10) : null;
  const key = (a, b) => [a, b].filter(Boolean).sort().join('/');
  const endA = ['le_ident','leIdent','low_ident','lowIdent','end1_ident','end1Ident','primary_ident','primaryIdent'];
  const endB = ['he_ident','heIdent','high_ident','highIdent','end2_ident','end2Ident','secondary_ident','secondaryIdent'];
  const headA = ['le_heading_degT','leHeadingDegT','le_heading_true','leHeadingTrue','le_true_heading','leTrueHeading'];
  const headB = ['he_heading_degT','heHeadingDegT','he_heading_true','heHeadingTrue','he_true_heading','heTrueHeading'];
  const trueHead = ['heading_degT','headingDegT','heading_true','headingTrue','true_heading','trueHeading','bearing_true','bearingTrue'];
  const fromRows = payload => {
    if (Array.isArray(payload)) return payload;
    for (const k of ['runways','pistas','items','results']) if (Array.isArray(payload?.[k])) return payload[k];
    if (Array.isArray(payload?.data?.runways)) return payload.data.runways;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
  };
  function parseRunway(input, provenance) {
    let row = input;
    if (typeof row === 'string') row = { runway: row };
    if (!row || typeof row !== 'object') return null;
    let a = ident(pick(row, endA)), b = ident(pick(row, endB));
    if (!a && !b) {
      const raw = String(pick(row, ['ident','runway','rwy','runway_ident','runwayIdent','designation','name','label']) ?? '');
      const ends = raw.replace(/^RWY\s*/i, '').split(/[\/\s,–-]+/).map(ident).filter(Boolean);
      a = ends[0] || null; b = ends[1] || null;
    }
    if (!a && !b && Array.isArray(row.ends)) {
      const ends = row.ends.map(x => ident(pick(x, ['ident','name','runway','rwy']))).filter(Boolean);
      a = ends[0] || null; b = ends[1] || null;
    }
    if (!a && !b) return null;
    if (!a) a = flip(b);
    if (!b) b = flip(a);
    if (!a || !b || a === b) return null;
    let ha = deg(pick(row, headA)), hb = deg(pick(row, headB));
    if (ha === null && hb === null && Array.isArray(row.ends)) {
      ha = deg(pick(row.ends[0], trueHead));
      hb = deg(pick(row.ends[1], trueHead));
    }
    if (ha === null && hb === null) ha = deg(pick(row, trueHead));
    let approx = false;
    if (ha === null && hb !== null) { ha = norm(hb + 180); approx = true; }
    if (hb === null && ha !== null) { hb = norm(ha + 180); approx = true; }
    if (ha === null) { ha = estimate(a); approx = true; }
    if (hb === null) { hb = estimate(b); approx = true; }
    if (ha === null || hb === null) return null;
    const lengthFt = Number(pick(row, ['length_ft','lengthFt']) ?? NaN);
    const rawClosed = pick(row, ['closed','is_closed','isClosed']);
    const closed = /^(1|true|yes|y)$/i.test(String(rawClosed ?? ''));
    return {a, b, ha, hb, approx, closed, key: key(a,b), source: provenance,
      lengthFt: Number.isFinite(lengthFt) && lengthFt > 0 ? lengthFt : null,
      surface: String(row.surface ?? '')};
  }
  function unique(rows, provenance) {
    const map = new Map();
    for (const row of rows) {
      const r = parseRunway(row, provenance);
      // Registros fechados do OurAirports não representam pistas operacionais.
      // Ex.: SBBE 07/20 (33 x 33 m) — não deve criar um terceiro eixo.
      if (!r || r.closed) continue;
      const old = map.get(r.key);
      if (!old || (old.approx && !r.approx) || (!old.lengthFt && r.lengthFt)) map.set(r.key, r);
    }
    return [...map.values()].sort((x,y) => x.a.localeCompare(y.a) || x.b.localeCompare(y.b));
  }
  // CSV com aspas, vírgulas, CRLF e BOM; inventário publicado pela própria Volar.
  function parseCSV(text) {
    const rows = [], row = [];
    let cell = '', quoted = false;
    const s = String(text ?? '').replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '"') {
        if (quoted && s[i+1] === '"') { cell += '"'; i++; } else quoted = !quoted;
      } else if (ch === ',' && !quoted) { row.push(cell); cell = ''; }
      else if ((ch === '\r' || ch === '\n') && !quoted) {
        if (ch === '\r' && s[i+1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(x => x !== '')) rows.push(row.slice());
        row.length = 0;
      } else cell += ch;
    }
    if (quoted) throw Error('CSV de pistas malformado (aspas).');
    if (cell || row.length) { row.push(cell); rows.push(row.slice()); }
    if (!rows.length) return [];
    const header = rows.shift().map(x => x.trim());
    if (!header.includes('airport_ident') || !header.includes('le_ident')) throw Error('Inventário mundial possui colunas incompatíveis.');
    return rows.filter(x => x.length === header.length).map(x => Object.fromEntries(header.map((h,i) => [h,x[i].trim()])));
  }
  let worldPromise = null;
  function worldInventory() {
    if (!worldPromise) worldPromise = fetch(INVENTORY_URL, {cache:'default'}).then(async response => {
      if (!response.ok) throw Error('Inventário mundial não publicado (HTTP '+response.status+').');
      const all = parseCSV(await response.text());
      const index = new Map();
      for (const row of all) {
        const icao = clean(row.airport_ident);
        if (!/^[A-Z0-9]{4}$/.test(icao)) continue;
        if (!index.has(icao)) index.set(icao, []);
        index.get(icao).push(row);
      }
      return index;
    }).catch(() => null);
    return worldPromise;
  }
  async function load(icao, fallbackPayload) {
    const index = await worldInventory();
    const world = index?.get(clean(icao)) || [];
    const fallback = fromRows(fallbackPayload);
    const merged = new Map();
    // Fonte mundial prevalece para mesmo eixo; fallback complementa lacunas.
    for (const r of unique(fallback, 'Fonte atual')) merged.set(r.key, r);
    for (const r of unique(world, 'OurAirports')) merged.set(r.key, r);
    const runways = [...merged.values()].sort((a,b) => a.a.localeCompare(b.a));
    return {runways, worldLoaded: Boolean(index), worldMatched: world.length > 0,
      countWorld:world.length, countFallback:fallback.length};
  }
  function wind(m) {
    const speed = value(m?.wspd) ? Number(m.wspd) : NaN;
    const raw = clean(m?.wdir);
    const dir = /^\d{1,3}$/.test(raw) && Number(raw) > 0 ? deg(raw) : null;
    return {speed, dir, valid: Number.isFinite(speed) && speed > 0 && dir !== null,
      calm: Number.isFinite(speed) && speed === 0,
      variable: raw === 'VRB' || raw === 'VAR',
      weak: Number.isFinite(speed) && speed > 0 && speed <= 3,
      gust: value(m?.wgst) && Number.isFinite(Number(m.wgst)) ? Number(m.wgst) : null};
  }
  function calculate(m, inventory) {
    const w = wind(m), ends = [];
    for (const r of inventory.runways) {
      for (const [name, heading] of [[r.a,r.ha],[r.b,r.hb]]) {
        const delta = w.valid ? norm(w.dir-heading) : null;
        const head = delta === null ? null : w.speed*Math.cos(delta*RAD);
        const cross = delta === null ? null : w.speed*Math.sin(delta*RAD);
        ends.push({name,heading,head,cross,runway:r});
      }
    }
    const candidates = ends.filter(x => x.head !== null && !x.runway.closed)
      .sort((x,y) => y.head-x.head || x.name.localeCompare(y.name));
    const best = candidates[0] || null;
    // Somente paralelas do mesmo número e valores quase idênticos entram no grupo.
    const companions = best ? candidates.filter(x => x.name.slice(0,2) === best.name.slice(0,2) &&
      Math.abs(x.head-best.head) <= 0.15).sort((x,y) => x.name.localeCompare(y.name)) : [];
    const bestName = companions.map(x => x.name).join(' / ');
    // Compare com cabeceiras de OUTRA direção, nunca com a paralela equivalente.
    const alternative = best ? candidates.find(x => x.name.slice(0,2) !== best.name.slice(0,2)) || null : null;
    const marginKt = alternative ? best.head - alternative.head : null;
    // Vento significativo também pode ter quase toda a força de través.
    // Nestes casos a indicação é matematicamente correta, mas pouco conclusiva.
    const lowAdvantage = Boolean(best && !w.weak && best.head >= 0 &&
      (best.head <= LOW_HEADWIND_KT || (marginKt !== null && marginKt <= LOW_ADVANTAGE_KT)));
    return { ...inventory, wind:w, ends, best, companions, bestName,
      alternative, marginKt, lowAdvantage };
  }
  const fmt = n => Math.abs(n).toFixed(1).replace('.', ',');
  const point = (heading,r,cx=160,cy=160) => [cx + r*Math.sin(heading*RAD), cy - r*Math.cos(heading*RAD)];
  function compass(model) {
    if (!model.runways.length) return '';
    const R=106, c=160, w=model.wind;
    // Escala legível de 30 em 30 graus. Marcas finas permanecem a cada 10°.
    // A graduação é gráfica; não modifica rumo verdadeiro de pistas ou vento.
    let marks = '';
    for (let d=0; d<360; d+=10) {
      const large=d%30===0, a=point(d,large?121:126), b=point(d,132);
      marks += `<line x1="${a[0].toFixed(2)}" y1="${a[1].toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${b[1].toFixed(2)}" stroke="${large?'#7494a9':'#44677b'}" stroke-width="${large?'1.25':'0.8'}"/>`;
    }
    // N/E/S/W separados das indicações numéricas para evitar conflito nas bordas.
    for (const [d,l] of [[0,'N'],[90,'E'],[180,'S'],[270,'W']]) {
      const p=point(d,150);
      marks += `<text x="${p[0].toFixed(1)}" y="${(p[1]+4).toFixed(1)}" fill="#d7edf8" text-anchor="middle" font-size="13" font-weight="800">${l}</text>`;
    }
    // Graduação de 30 em 30 graus. Nos pontos cardeais, N/E/S/W representam
    // respectivamente 000°/090°/180°/270° (também informados na legenda).
    for (let d=30; d<360; d+=30) {
      if (d%90===0) continue;
      const p=point(d,145);
      marks += `<text x="${p[0].toFixed(1)}" y="${(p[1]+3.7).toFixed(1)}" fill="#c5deeb" text-anchor="middle" font-size="11" font-weight="750">${String(d).padStart(3,'0')}°</text>`;
    }
    let lines='';
    // Organizar por rumo verdadeiro modulo 180 (ambas as direções compartilham
    // um eixo), agrupando paralelas com diferenca de até 6 graus.
    // O afastamento é SOMENTE visual: não representa localização geográfica.
    const entries=model.runways.map((r,i)=>({r,i,selected:model.companions.some(e=>e.runway===r)}));
    const groups=[];
    const axisAngle=r=>norm(r.ha)%180;
    const axisDistance=(a,b)=>{const diff=Math.abs(a-b);return Math.min(diff,180-diff);};
    for (const entry of entries) {
      const angle=axisAngle(entry.r);
      let group=groups.find(g=>axisDistance(g.angle,angle)<=6);
      if (!group) {group={angle,entries:[]};groups.push(group);}
      group.entries.push(entry);
    }
    for (const group of groups) {
      // L/R/C são relativos ao sentido de APROXIMAÇÃO da cabeceira.
      // Escolhemos uma direção canônica (a de menor número no grupo) para
      // posicionar as paralelas, independentemente de a fonte usar LE/HE
      // ou cadastrar primeiro a cabeceira oposta.
      const endpoints=group.entries.flatMap(entry=>[
        {name:entry.r.a,heading:entry.r.ha},
        {name:entry.r.b,heading:entry.r.hb}
      ]);
      endpoints.sort((a,b)=>Number(a.name.slice(0,2))-Number(b.name.slice(0,2)) || a.name.localeCompare(b.name));
      const referenceHeading=endpoints[0].heading;
      const angleDelta=(a,b)=>{const d=Math.abs(norm(a-b));return Math.min(d,360-d);};
      const suffixRank={L:0,C:1,R:2};
      for (const entry of group.entries) {
        const r=entry.r;
        const aligned=angleDelta(r.ha,referenceHeading)<=angleDelta(r.hb,referenceHeading)?r.a:r.b;
        entry.alignedName=aligned;
        const suffix=aligned.slice(2);
        entry.sideRank=Object.prototype.hasOwnProperty.call(suffixRank,suffix)?suffixRank[suffix]:null;
      }
      // Para paralelas identificadas L/C/R, o ordenamento é LEFT → CENTER
      // → RIGHT visto da aproximação. Sem sufixo, apenas um ordenamento
      // determinístico e visual: não inferimos a localização geográfica.
      group.entries.sort((x,y)=>{
        if (x.sideRank!==null && y.sideRank!==null && x.sideRank!==y.sideRank)
          return x.sideRank-y.sideRank;
        if (x.sideRank!==null && y.sideRank===null) return -1;
        if (x.sideRank===null && y.sideRank!==null) return 1;
        return x.alignedName.localeCompare(y.alignedName) || x.r.key.localeCompare(y.r.key);
      });
      const n=group.entries.length;
      const gap=n>1?Math.min(29,96/(n-1)):0;
      group.entries.forEach((entry,index)=>{
        // Offset positivo significa ESQUERDA em relação ao rumo verdadeiro
        // de aproximação. A normal (−cos h, −sin h) aponta para esse lado
        // na projeção SVG: x cresce para leste e y cresce para sul.
        entry.lateral=((n-1)/2-index)*gap;
        entry.referenceHeading=referenceHeading;
        entry.groupSize=n;
      });
    }
    // Pistas preferíveis ao vento são desenhadas por último, em destaque.
    entries.sort((x,y)=>Number(x.selected)-Number(y.selected));
    for (const entry of entries) {
      const r=entry.r, lateral=entry.lateral;
      const dx=-lateral*Math.cos(entry.referenceHeading*RAD), dy=-lateral*Math.sin(entry.referenceHeading*RAD);
      const p1=point(r.ha,R-5),p2=point(r.hb,R-5);
      const x1=p1[0]+dx,y1=p1[1]+dy,x2=p2[0]+dx,y2=p2[1]+dy;
      const stroke=entry.selected?'#7ef1db':r.closed?'#b88a89':'#9bbbd0';
      const width=entry.selected?8:6;
      lines += `<g><line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#061929" stroke-width="${width+3}" stroke-linecap="round"/>`;
      lines += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;
      lines += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#061929" stroke-width="1.2" stroke-dasharray="6 4"/>`;
      // Soleiras físicas: A na ponta oposta ao sentido do heading A, B idem.
      for (const [name,x,y] of [[r.a,x2,y2],[r.b,x1,y1]]) {
        const W=Math.max(29,15+name.length*7);
        lines += `<rect x="${(x-W/2).toFixed(1)}" y="${(y-10).toFixed(1)}" width="${W}" height="20" rx="5" fill="${entry.selected?'#155349':'#102d42'}" stroke="${stroke}" stroke-width="1"/>`;
        lines += `<text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" fill="#fff" font-size="11" font-weight="800" text-anchor="middle">${esc(name)}</text>`;
      }
      lines += '</g>';
    }
    if (w.valid) {
      // METAR: vento DE onde vem. A seta aponta PARA onde ele sopra.
      const a=point(w.dir,120), b=point(norm(w.dir+180),120);
      const arrowAngle=norm(w.dir+180);
      const l=point(arrowAngle-9,96),r=point(arrowAngle+9,96);
      lines += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#ffce83" stroke-width="2.5" opacity="0.9"/>`;
      lines += `<polygon points="${b[0].toFixed(1)},${b[1].toFixed(1)} ${l[0].toFixed(1)},${l[1].toFixed(1)} ${r[0].toFixed(1)},${r[1].toFixed(1)}" fill="#ffce83"/>`;
    }
    return `<div class="vrw-compass vrm-compass"><div class="vrw-compass-title">TODAS AS PISTAS · ORIENTAÇÃO E VENTO</div>`+
      `<svg viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rosa dos ventos com ${model.runways.length} eixos de pista cadastrados">`+
      `<circle cx="${c}" cy="${c}" r="136" fill="none" stroke="#456b82"/>${marks}${lines}</svg>`+
      `<div class="vrw-compass-caption"><span><i></i> Vento</span><span class="runway"><i></i> Pistas</span></div>`+
      `<div class="vrw-compass-foot">N 000° · E 090° · S 180° · W 270°<br>Escala de 30° · separação visual esquemática</div></div>`;
  }
  function inventoryTable(model) {
    if (!model.runways.length) return '';
    let out='<div class="vrm-inventory"><div class="vrm-title">PISTAS CADASTRADAS · COMPONENTES DE VENTO</div><div class="vrm-runway-grid">';
    for (const r of model.runways) {
      const bestHere=model.companions.some(e=>e.runway===r);
      const selected=bestHere&&model.wind.valid?'<span class="vrm-best">MAIOR PROA CALCULADA</span>':'';
      const length=r.lengthFt?` · ${Math.round(r.lengthFt*0.3048).toLocaleString('pt-BR')} m`:'';
      const accuracy=r.approx?'rumos aproximados':'rumos verdadeiros';
      const these=model.ends.filter(e=>e.runway===r);
      const valueLine=model.wind.valid?these.map(e=>`${esc(e.name)}: ${e.head>=0?'proa':'cauda'} ${fmt(e.head)} kt · través ${fmt(e.cross)} kt (${e.cross<0?'esq.':'dir.'})`).join(' <span class="vrm-split">•</span> '):'Sem direção de vento definida para comparar as cabeceiras.';
      out += `<div class="vrm-runway-item"><div class="vrm-runway-name">RWY ${esc(r.a)} / ${esc(r.b)} ${selected}</div>`+
        `<div class="vrm-runway-meta">${accuracy}${length}${r.closed?' · marcada fechada no inventário':''}</div>`+
        `<div class="vrm-runway-wind">${valueLine}</div></div>`;
    }
    const coverage=model.worldMatched?'Inventário mundial OurAirports consultado.':'Inventário mundial sem correspondência ou indisponível; exibindo as pistas retornadas pelo módulo original.';
    out += `</div><p class="vrm-note">${coverage} São dados comunitários: uma pista pode estar ausente ou sujeita a restrições/NOTAM. Nenhuma pista é considerada liberada por esta análise.</p></div>`;
    return out;
  }
  function render(m, inventory) {
    const model=calculate(m,inventory);
    if (!model.runways.length) return {model,html:'<div class="vrw-subtitle">PISTAS E VENTO</div><p class="vrw-empty">Não há pistas físicas cadastradas nas fontes consultadas para este aeroporto.</p>'};
    const w=model.wind;
    let intro='<div class="vrw-subtitle">PISTA MAIS FAVORÁVEL AO VENTO</div>';
    if (model.best) {
      intro += `<div class="vrw-primary"><strong class="vrw-ident">${esc(model.bestName)}</strong><span class="vrw-wind">Vento ${String(w.dir).padStart(3,'0')}° / ${w.speed} kt</span>`+
        (w.weak?'<span class="vrm-weak">TENDÊNCIA FRACA</span>':'')+
        (model.lowAdvantage?'<span class="vrm-low-advantage">VANTAGEM METEOROLÓGICA REDUZIDA</span>':'')+'</div>';
      intro += '<div class="vrw-grid">'+
        `<div><small>${model.best.head>=0?'Proa':'Cauda'}</small><strong>${fmt(model.best.head)} kt</strong></div>`+
        `<div><small>Través ${model.best.cross<0?'da esquerda':'da direita'}</small><strong>${fmt(model.best.cross)} kt</strong></div></div>`;
      if (w.weak) intro += '<p class="vrw-note">Vento muito fraco: diferença matemática entre pistas, sem preferência operacional significativa.</p>';
      if (model.lowAdvantage) {
        const lowProa = model.best.head <= LOW_HEADWIND_KT;
        const reason = lowProa
          ? `A cabeceira indicada recebe apenas ${fmt(model.best.head)} kt de proa, com ${fmt(model.best.cross)} kt de través.`
          : `A vantagem sobre a próxima direção cadastrada é de apenas ${fmt(model.marginKt)} kt de proa.`;
        intro += `<p class="vrw-note vrm-advantage-notice"><strong>Indicação meteorológica pouco conclusiva.</strong> ${reason} Pequenas mudanças no vento podem mudar a escolha matemática. Consulte também a preferência operacional publicada, ATIS e ATC.</p>`;
      }
      if (w.gust!==null && w.gust>w.speed) intro += `<p class="vrw-note">Rajadas ${w.gust} kt; componentes calculadas com vento sustentado.</p>`;
    } else if (w.calm) intro += '<p class="vrw-empty">Vento calmo. Sem cabeceira preferível pelo vento; confira ATIS/ATC e preferências operacionais.</p>';
    else if (w.variable) intro += '<p class="vrw-empty">Vento variável: sem direção definida para determinar cabeceira pelo vento.</p>';
    else intro += '<p class="vrw-empty">Vento sem direção/intensidade suficientes para comparar cabeceiras.</p>';
    intro += `<p class="vrw-note">${model.runways.length} pista(s) física(s) cadastrada(s). Seleção exclusivamente matemática, não é a pista em uso. Confirme ATIS/ATC/AIP/NOTAM.</p>`;
    return {model, html:`<div class="vrw-runway-summary">${intro}</div>${compass(model)}${inventoryTable(model)}`};
  }
  global.VolarMultiRunway=Object.freeze({load,calculate,render,parseCSV,parseRunway,unique,fromRows});
})(window);
