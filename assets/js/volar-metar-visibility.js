/*
 * VOLAR METAR Visibility v1.0.0 — apresentacao em quilometros.
 * Somente formatacao de interface. Nunca modifica o METAR NOAA original,
 * categoria VFR/IFR, pista recomendada, vento ou outras fontes de dados.
 * Compatibilidade: visibilidade ICAO em metros e FAA em statute miles (SM).
 */
(() => {
  'use strict';
  const SM_TO_KM = 1.609344;
  const numberPt = n => Number(n).toLocaleString('pt-BR', {
    maximumFractionDigits: n < 1 ? 2 : 1
  });
  const kmValue = n => `${numberPt(n)} km`;

  function fraction(text) {
    if (/^\d+(?:\.\d+)?$/.test(text)) return Number(text);
    const mixed = text.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if (mixed && Number(mixed[3])) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
    const simple = text.match(/^(\d+)\/(\d+)$/);
    if (simple && Number(simple[2])) return Number(simple[1]) / Number(simple[2]);
    return null;
  }

  function fromMiles(text) {
    let value = String(text || '').trim().toUpperCase().replace(/\s+/g, ' ');
    let qualifier = '';
    if (value.startsWith('P')) {qualifier = 'greater'; value = value.slice(1);}
    else if (value.startsWith('M')) {qualifier = 'less'; value = value.slice(1);}
    value = value.replace(/\s*SM$/, '').replace(/\+$/, '');
    if (/\+(?:\s*SM)?$/.test(String(text).trim().toUpperCase())) qualifier = 'greater';
    const miles = fraction(value);
    if (miles === null || !Number.isFinite(miles) || miles < 0) return null;
    const km = miles * SM_TO_KM;
    if (qualifier === 'greater') {
      // Arredondar para baixo para não aumentar indevidamente o limiar mínimo.
      const lower = Math.floor((km + 1e-9) * 10) / 10;
      return `Mais de ${kmValue(lower)}`;
    }
    if (qualifier === 'less') {
      // Arredondar para cima para não reduzir indevidamente o limiar máximo.
      const upper = Math.ceil((km - 1e-9) * 100) / 100;
      return `Menos de ${kmValue(upper)}`;
    }
    return kmValue(km);
  }

  function fromMeters(token) {
    const match = token.match(/^(\d{4})(?:NDV)?$/);
    if (!match) return null;
    const meters = Number(match[1]);
    if (meters === 9999) return '10 km ou +';
    if (meters === 0) return 'Menos de 0,05 km';
    return kmValue(meters / 1000);
  }

  function format(record) {
    if (!record || typeof record !== 'object') return 'Não informado';
    const raw = String(record.rawOb || '').trim().toUpperCase();
    const tokens = raw.replace(/=$/, '').split(/\s+/).filter(Boolean);
    const timeIndex = tokens.findIndex(t => /^\d{6}Z$/.test(t));
    const windIndex = tokens.findIndex(t => /^(?:\d{3}|VRB|\/\/\/)(?:\d{2,3}|\/\/)(?:G(?:\d{2,3}|\/\/))?(?:KT|MPS|KMH)$/.test(t));
    const start = windIndex >= 0 ? windIndex + 1 : timeIndex >= 0 ? timeIndex + 1 : 0;
    // A visibilidade principal aparece logo apos o vento e sua variacao.
    // Limitar a busca evita confundir pressão, observações e grupos de pista.
    const main = tokens.slice(start, start + 6);
    if (main.includes('CAVOK')) return '10 km ou +';
    for (let i = 0; i < main.length; i++) {
      const token = main[i];
      const meters = fromMeters(token);
      if (meters !== null) return meters;
      const combined = i > 0 && /^(?:P|M)?(?:\d+(?:\.\d+)?|\d+\/\d+)SM$/.test(token) && /^\d+$/.test(main[i-1])
        ? `${main[i-1]} ${token}` : token;
      if (/^(?:P|M)?(?:\d+(?:\.\d+)?|\d+\/\d+|\d+ \d+\/\d+)SM$/.test(combined)) {
        const translated = fromMiles(combined);
        if (translated) return translated;
      }
    }
    // NOAA visib costuma ser expressa em SM (p.ex. "6+" = mais de 6 SM).
    // Se o METAR possui CAVOK/9999, ele ja foi interpretado acima como >=10 km.
    const v = record.visib;
    if (v === null || v === undefined || String(v).trim() === '') return 'Não informado';
    const fallback = String(v).trim().toUpperCase();
    if (/^(?:P|M)?\d+(?:\.\d+)?(?:\+)?(?:\s*SM)?$/.test(fallback) ||
        /^(?:P|M)?(?:\d+\/\d+|\d+ \d+\/\d+)SM$/.test(fallback)) {
      return fromMiles(fallback) || 'Não informado';
    }
    return 'Não informado';
  }

  window.VolarMetarVisibility = Object.freeze({format});
})();
