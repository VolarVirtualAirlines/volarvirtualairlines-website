/*
 * VOLAR Live Operations V7.6.39 — Weather Visual Intelligence Integration.
 * Adapta APENAS a janela METAR existente ao visual do Weather Center V1.13.1.
 * Mantém intocados radar, serviços, telemetria, ATC, OFP, NOAA e pistas.
 * Animações são ilustrações dos grupos METAR, NÃO previsão em tempo real.
 * Módulo adicional: se indisponível, o modal anterior permanece funcional.
 */
(() => {
  'use strict';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));
  const digits = n => Number(n).toLocaleString('pt-BR');
  const PLACEHOLDERS = /^(?:—|-|não informado|indisponível)$/i;
  const css = `
/* V1.13: exclusivamente .vvi-*; não sobrescreve estilos anteriores. */
.vvi-strip{margin:13px 0 16px;padding:15px;border:1px solid #365e74;border-radius:14px;
 background:linear-gradient(115deg,#102a40,#0a2032 62%,#0d2e42);box-shadow:inset 0 1px #ffffff0b}
.vvi-strip-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:11px}
.vvi-strip-title{font:800 10px/1.4 Inter,system-ui,sans-serif;letter-spacing:.12em;color:#8cebe7;text-transform:uppercase}
.vvi-strip-caption{font-size:10px;color:#91b8cc}
.vvi-tiles{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px}
.vvi-tile{min-height:118px;min-width:0;padding:12px 11px;border-radius:11px;border:1px solid #34566d;
 background:linear-gradient(145deg,#12374d,#0c273a);display:flex;flex-direction:column;gap:6px;justify-content:center}
.vvi-tile small{display:block;color:#99c5d5;font-size:10px;font-weight:750;line-height:1.35}
.vvi-tile strong{display:block;color:#f2fcff;font:800 clamp(13px,1.1vw,18px)/1.25 Inter,system-ui,sans-serif;
 overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.vvi-tile em{display:block;color:#b6d8e5;font:600 10px/1.45 Inter,system-ui,sans-serif;overflow-wrap:anywhere}
.vvi-category{border-color:#3a7588;background:linear-gradient(155deg,#164456,#0c293d)}
.vvi-category[data-cat="VFR"]{border-color:#327e68;background:linear-gradient(155deg,#14503f,#0c302e)}
.vvi-category[data-cat="MVFR"]{border-color:#456e9e;background:linear-gradient(155deg,#173d60,#102b45)}
.vvi-category[data-cat="IFR"]{border-color:#925b61;background:linear-gradient(155deg,#4e2d3a,#2b2436)}
.vvi-category[data-cat="LIFR"]{border-color:#9966a2;background:linear-gradient(155deg,#492b55,#29213e)}
.vvi-category strong{font-size:clamp(23px,2vw,31px);color:#b4f6dd}
.vvi-category[data-cat="IFR"] strong{color:#ffc2be}
.vvi-category[data-cat="LIFR"] strong{color:#f0c3ff}
.vvi-category[data-cat="MVFR"] strong{color:#aedbff}
.vvi-weather{padding:9px 10px;position:relative;overflow:hidden}
.vvi-weather-line{display:flex;gap:7px;align-items:center;min-height:66px}
.vvi-weather-reading{min-width:0;flex:1}
.vvi-weather-reading strong{font-size:15px}
.vvi-scene{position:relative;width:66px;height:66px;flex:0 0 66px;overflow:hidden}
.vvi-sun{position:absolute;left:22px;top:14px;width:27px;height:27px;border-radius:50%;
 background:radial-gradient(circle at 35% 30%,#ffefac,#ffce59 58%,#ec9d31 100%);
 box-shadow:0 0 0 6px #ffc65914,0 0 20px #ffc65f61;animation:vvi-sun-breathe 5s ease-in-out infinite}
.vvi-rays{position:absolute;left:15px;top:7px;width:41px;height:41px;border-radius:50%;
 background:repeating-conic-gradient(from 0deg,#ffe498 0deg 7deg,transparent 7deg 45deg);
 -webkit-mask:radial-gradient(circle,transparent 0 19px,#000 20px);
 mask:radial-gradient(circle,transparent 0 19px,#000 20px);
 animation:vvi-rays-spin 32s linear infinite}
.vvi-cloud{position:absolute;left:7px;top:24px;width:49px;height:23px;border-radius:18px;
 background:linear-gradient(170deg,#f5fdff,#a7c9dc);box-shadow:0 4px 10px #0002;
 animation:vvi-cloud-drift 5s ease-in-out infinite alternate}
.vvi-cloud::before{content:"";position:absolute;left:7px;top:-12px;width:25px;height:25px;border-radius:50%;background:inherit}
.vvi-cloud::after{content:"";position:absolute;left:26px;top:-8px;width:19px;height:19px;border-radius:50%;background:inherit}
.vvi-cloud.back{left:22px;top:11px;opacity:.65;transform:scale(.7);animation-duration:7s}
.vvi-cloud.dark{background:linear-gradient(170deg,#829eb5,#3e6482)}
.vvi-cloud.darker{background:linear-gradient(170deg,#7187a6,#2b4764)}
.vvi-drops{position:absolute;left:8px;top:44px;width:48px;height:21px;overflow:hidden}
.vvi-drops i{position:absolute;top:-9px;left:calc(var(--n)*9px);height:12px;width:2px;border-radius:2px;
 background:#80d9fa;transform:rotate(18deg);animation:vvi-rain-fall .8s linear infinite;animation-delay:calc(var(--n)*-.19s)}
.vvi-snowflakes{position:absolute;left:5px;top:39px;width:59px;color:#dbf5ff;font-size:12px;letter-spacing:10px;
 animation:vvi-snow-drift 2.4s ease-in-out infinite}
.vvi-bolt{position:absolute;left:29px;top:37px;width:16px;height:28px;opacity:0;
 background:#ffe1a3;clip-path:polygon(46% 0,100% 0,60% 45%,94% 45%,17% 100%,42% 56%,13% 56%);
 filter:drop-shadow(0 0 5px #ffebbb);animation:vvi-lightning 9s linear infinite}
.vvi-fog{position:absolute;left:9px;top:24px;width:47px;display:grid;gap:8px;animation:vvi-fog-move 5s ease-in-out infinite alternate}
.vvi-fog i{display:block;height:5px;border-radius:10px;background:#b4cbd8b3}
.vvi-scene[data-type="clear"] .vvi-cloud,.vvi-scene[data-type="clear"] .vvi-drops,
.vvi-scene[data-type="clear"] .vvi-snowflakes,.vvi-scene[data-type="clear"] .vvi-bolt,.vvi-scene[data-type="clear"] .vvi-fog{display:none}
.vvi-scene[data-type="partly"] .vvi-sun{left:24px;top:6px}.vvi-scene[data-type="partly"] .vvi-rays{left:17px;top:0}
.vvi-scene[data-type="partly"] .vvi-cloud{top:32px}
.vvi-scene[data-type="partly"] .vvi-drops,.vvi-scene[data-type="partly"] .vvi-snowflakes,.vvi-scene[data-type="partly"] .vvi-bolt,.vvi-scene[data-type="partly"] .vvi-fog{display:none}
.vvi-scene[data-type="cloudy"] .vvi-sun,.vvi-scene[data-type="cloudy"] .vvi-rays,
.vvi-scene[data-type="cloudy"] .vvi-drops,.vvi-scene[data-type="cloudy"] .vvi-snowflakes,.vvi-scene[data-type="cloudy"] .vvi-bolt,.vvi-scene[data-type="cloudy"] .vvi-fog{display:none}
.vvi-scene[data-type="rain"] .vvi-sun,.vvi-scene[data-type="rain"] .vvi-rays,.vvi-scene[data-type="rain"] .vvi-snowflakes,.vvi-scene[data-type="rain"] .vvi-bolt,.vvi-scene[data-type="rain"] .vvi-fog{display:none}
.vvi-scene[data-type="storm"] .vvi-sun,.vvi-scene[data-type="storm"] .vvi-rays,.vvi-scene[data-type="storm"] .vvi-snowflakes,.vvi-scene[data-type="storm"] .vvi-fog{display:none}
.vvi-scene[data-type="snow"] .vvi-sun,.vvi-scene[data-type="snow"] .vvi-rays,.vvi-scene[data-type="snow"] .vvi-drops,.vvi-scene[data-type="snow"] .vvi-bolt,.vvi-scene[data-type="snow"] .vvi-fog{display:none}
.vvi-scene[data-type="unknown"] .vvi-sun,.vvi-scene[data-type="unknown"] .vvi-rays,.vvi-scene[data-type="unknown"] .vvi-drops,.vvi-scene[data-type="unknown"] .vvi-snowflakes,.vvi-scene[data-type="unknown"] .vvi-bolt,.vvi-scene[data-type="unknown"] .vvi-fog,.vvi-scene[data-type="unknown"] .vvi-cloud{display:none}
.vvi-scene[data-type="unknown"]::after{content:"?";display:grid;place-items:center;position:absolute;inset:10px 20px 10px 20px;border-radius:50%;font:bold 24px Inter,sans-serif;color:#b5d1de;border:1px solid #506b7d}
.vvi-scene[data-type="fog"] .vvi-sun,.vvi-scene[data-type="fog"] .vvi-rays,.vvi-scene[data-type="fog"] .vvi-drops,.vvi-scene[data-type="fog"] .vvi-snowflakes,.vvi-scene[data-type="fog"] .vvi-bolt,.vvi-scene[data-type="fog"] .vvi-cloud{display:none}
.vvi-guide{margin:11px 0 13px;border:1px solid #395a73;background:#0c293b;border-radius:10px;overflow:hidden}
.vvi-guide summary{display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;padding:12px 15px;
 color:#baf2ec;font-size:12px;font-weight:800;list-style:none;user-select:none}
.vvi-guide summary::-webkit-details-marker{display:none}
.vvi-guide summary::after{content:"▾";font-size:16px;color:#8cced8;transition:transform .2s}
.vvi-guide[open] summary::after{transform:rotate(180deg)}
.vvi-guide summary:hover{background:#174057}
.vvi-guide[open] summary{border-bottom:1px solid #34566e}
.vvi-guide-content{padding:13px 15px 15px}
.vvi-guide-intro{margin:0 0 12px;font-size:11px;line-height:1.6;color:#b8d8e5}
.vvi-guide-rows{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.vvi-guide-row{min-width:0;padding:9px 11px;background:#102f43;border:1px solid #2d5268;border-radius:8px}
.vvi-guide-row code{display:inline-block;font:800 12px/1.4 ui-monospace,Consolas,monospace;
 color:#8ff4e7;background:#19475b;border-radius:4px;padding:2px 5px;overflow-wrap:anywhere}
.vvi-guide-row strong{display:block;margin:5px 0 2px;font-size:11px;color:#e9fbff}
.vvi-guide-row p{margin:0;color:#aacddc;font-size:11px;line-height:1.5}
.vvi-guide-note{margin:12px 0 0;color:#93b9c9;font-size:10px;line-height:1.6}
@keyframes vvi-sun-breathe{50%{box-shadow:0 0 0 8px #ffc6591a,0 0 27px #ffc65f85;filter:brightness(1.08)}}
@keyframes vvi-rays-spin{to{transform:rotate(360deg)}}
@keyframes vvi-cloud-drift{to{translate:5px 0}}
@keyframes vvi-rain-fall{to{translate:-5px 28px}}
@keyframes vvi-snow-drift{50%{transform:translate(5px,8px)}}
@keyframes vvi-lightning{0%,87%,90%,92%,94%,100%{opacity:0}88%,91%,93%{opacity:.7}}
@keyframes vvi-fog-move{to{transform:translateX(8px);opacity:.75}}
@media(max-width:1160px){.vvi-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:600px){.vvi-strip{padding:10px}.vvi-tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
 .vvi-tile{min-height:105px;padding:9px}.vvi-guide-rows{grid-template-columns:1fr}}
@media(max-width:360px){.vvi-tiles{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.vvi-strip *, .vvi-guide *{animation:none!important;transition:none!important}
 .vvi-bolt{opacity:0!important}}

/* V7.6.39 — complemento adaptado para o modal Live Operations; isolado de radar e outros modais. */
.vlo-metar-dialog .vvi-strip{margin:12px 0 15px}
.vlo-metar-dialog .vvi-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}
.vlo-metar-dialog .vvi-tile{min-height:103px}
.vlo-metar-dialog .vvi-category strong{font-size:25px}
.vlo-metar-dialog .vvi-guide{margin:11px 0 15px}
.vlo-metar-dialog .vlo-metar-complementary{margin:15px 0 17px}
.vlo-metar-dialog .vlo-metar-complementary-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:9px}
.vlo-metar-dialog .vlo-metar-complementary-head strong{font:850 11px/1.4 Inter,system-ui,sans-serif;letter-spacing:.09em;color:#91e4e4}
.vlo-metar-dialog .vlo-metar-complementary-head strong i{color:#d0b7f4;margin-right:7px}
.vlo-metar-dialog .vlo-metar-complementary-head span{font:600 10px/1.4 Inter,system-ui,sans-serif;color:#8facbf}
.vlo-metar-dialog .vlo-metar-complementary-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));gap:10px}
.vlo-metar-dialog .vlo-metar-complementary-tile{position:relative;min-height:88px;border:1px solid #345b71;border-radius:11px;background:linear-gradient(145deg,#113349,#0c2639 80%);padding:12px 14px 12px 16px;min-width:0}
.vlo-metar-dialog .vlo-metar-complementary-tile::before{position:absolute;content:"";top:12px;bottom:12px;left:0;width:3px;border-radius:0 5px 5px 0;background:#4acecf;opacity:.8}
.vlo-metar-dialog .vlo-metar-complementary-tile:nth-child(2)::before{background:#e5c47c}
.vlo-metar-dialog .vlo-metar-complementary-tile:nth-child(3)::before{background:#77acd7}
.vlo-metar-dialog .vlo-metar-complementary-tile:nth-child(4)::before{background:#bc8cf3}
.vlo-metar-dialog .vlo-metar-complementary-tile small{display:block;padding-right:29px;margin:0 0 8px;color:#a1d6dd;font:800 10px/1.4 Inter,system-ui,sans-serif}
.vlo-metar-dialog .vlo-metar-complementary-tile small i{margin-right:5px;color:#7fd9dd}
.vlo-metar-dialog .vlo-metar-complementary-tile strong{display:block;color:#e8f8ff;font:800 14px/1.5 Inter,system-ui,sans-serif;overflow-wrap:anywhere}
.vlo-metar-dialog .vlo-metar-complementary-note{margin-top:4px;color:#83aabb;font:600 10px/1.45 Inter,system-ui,sans-serif}
.vlo-metar-dialog .vlo-metar-complementary-tile .vwx-meaning{margin:7px 28px 0 0}
.vlo-metar-dialog .vlo-metar-complementary-tile .vwx-info-btn{right:9px;top:9px}
.vlo-metar-dialog .vvi-guide-row code{white-space:normal}
.vlo-metar-dialog [hidden]{display:none!important}
@media(max-width:640px){.vlo-metar-dialog .vvi-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.vlo-metar-dialog .vvi-tile{min-height:103px}}
@media(max-width:385px){.vlo-metar-dialog .vvi-tiles{grid-template-columns:1fr}}
`;

  const PRESENT_WX = /^(?:\+|-)?(?:VC)?(?:TS|SH|FZ|BL|DR|MI|BC|PR)?(?:RA|DZ|SN|SG|PL|GR|GS|FG|BR|HZ|FU|DU|SA|VA|SQ|FC|SS|DS|TS){1,2}$/;
  function activeWeather(tokens,display) {
    const endIndex=tokens.findIndex(t => /^(?:M?\d{2}\/(?:M?\d{2}|\/)|Q\d{4}|A\d{4}|RMK|NOSIG|BECMG|TEMPO)$/.test(t));
    const head=tokens.slice(0,endIndex===-1?tokens.length:endIndex);
    const found=head.filter(t=>PRESENT_WX.test(t));
    if(found.length) return found.join(' ');
    // Se há referência apenas a fenômenos recentes, não animar uma tempestade passada.
    if(tokens.some(t=>/^RE(?:TS|RA|SH|SN|DZ|FG|GR|GS)/.test(t))) return '';
    return String(display||'').toUpperCase().split(/\s+/).filter(t=>PRESENT_WX.test(t)).join(' ');
  }

  function weatherState(raw, wxDisplay) {
    const tokens = raw.toUpperCase().split(/\s+/).filter(Boolean);
    const wx = activeWeather(tokens, wxDisplay);
    const has = re => re.test(wx);
    const clouds = tokens.filter(t => /^(FEW|SCT|BKN|OVC|VV)\d{3}(CB|TCU)?$/.test(t));
    if (has(/(?:TS|FC|SQ)/)) return {type:'storm',title:'Trovoada',note:has(/(?:RA|DZ)/)?'Chuva e atividade elétrica':'Atividade convectiva reportada'};
    if (has(/(?:SN|SG|PL|GS|GR)/)) return {type:'snow',title:has(/(?:GR|GS)/)?'Granizo':'Neve',note:'Precipitação sólida reportada'};
    if (has(/(?:RA|DZ)/)) return {type:'rain',title:wx.includes('+')?'Chuva forte':wx.includes('-')?'Chuva leve':'Chuva',note:'Precipitação observada'};
    if (has(/(?:FG|BR|HZ|FU|VA|DU|SA)/)) return {type:'fog',title:'Visibilidade reduzida',note:'Névoa, nevoeiro ou partículas'};
    if (clouds.some(t => /^(BKN|OVC)/.test(t))) return {type:'cloudy',title:'Nublado',note:'Cobertura significativa de nuvens'};
    if (clouds.some(t => /^(SCT|FEW)/.test(t))) return {type:'partly',title:'Parcialmente nublado',note:'Nuvens isoladas ou esparsas'};
    if (tokens.includes('CAVOK') || tokens.some(t => /^(NSC|NCD|SKC|CLR)$/.test(t)))
      return {type:'clear',title:'Sem nuvens significativas',note:'Conforme observação METAR'};
    return {type:'unknown',title:'Céu não informado',note:'O METAR não permite caracterizar o céu com segurança'};
  }

  function reportedCeiling(raw) {
    const groups = raw.toUpperCase().split(/\s+/).filter(t => /^(?:BKN|OVC|VV)\d{3}$/.test(t) || /^(?:BKN|OVC)\d{3}(?:CB|TCU)$/.test(t));
    if (groups.length) {
      const base = Math.min(...groups.map(x => Number(x.match(/\d{3}/)[0]) * 100));
      return digits(base) + ' ft';
    }
    return /\bCAVOK\b|\b(?:NSC|NCD|SKC|CLR)\b/.test(raw.toUpperCase()) ? 'Sem teto reportado' : 'Não informado';
  }

  function explainWx(code) {
    const val = code.toUpperCase();
    if (/^RE/.test(val)) return ['Fenômeno recente', 'Ocorreu antes da observação; não significa que esteja acontecendo agora.'];
    let parts = [];
    if (val.startsWith('+')) parts.push('intensidade forte');
    else if (val.startsWith('-')) parts.push('intensidade leve');
    if (val.includes('VC')) parts.push('nas proximidades');
    const defs = [['TS','trovoada'],['SH','pancadas'],['FZ','congelante'],['RA','chuva'],['DZ','chuvisco'],['SN','neve'],['GR','granizo'],['GS','granizo pequeno'],['FG','nevoeiro'],['BR','névoa úmida'],['HZ','névoa seca'],['FU','fumaça'],['SQ','rajadas violentas'],['FC','nuvem-funil/tornado']];
    for (const [tag,name] of defs) if (val.includes(tag)) parts.push(name);
    return ['Fenômeno meteorológico',parts.length ? parts.join(' · ') : 'Código de tempo presente; consulte a legenda de fenômenos.'];
  }

  function tokenMeaning(token,index,tokens) {
    const t = token.toUpperCase().replace(/=$/,'');
    if (/^(METAR|SPECI)$/.test(t)) return [t==='SPECI'?'Observação especial':'Observação regular',t==='SPECI'?'Boletim emitido por mudança significativa das condições.':'Boletim meteorológico aeronáutico regular.'];
    if (index===0 && /^[A-Z]{4}$/.test(t) || index===1 && /^(?:METAR|SPECI)$/.test(tokens[0]) && /^[A-Z]{4}$/.test(t)) return ['Aeroporto',`Indicador ICAO: ${t}.`];
    if (/^\d{6}Z$/.test(t)) return ['Horário UTC',`Dia ${t.slice(0,2)}, às ${t.slice(2,4)}:${t.slice(4,6)} UTC (Zulu).`];
    if (/^(AUTO|COR)$/.test(t)) return [t==='AUTO'?'Observação automática':'Correção','Identifica a modalidade ou correção do boletim.'];
    const w=t.match(/^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)$/);
    if (w) return ['Vento',`${w[1]==='VRB'?'Direção variável':'Vindo de '+w[1]+'°'}, ${Number(w[2])} ${w[4]==='KT'?'nós':w[4]}${w[3]?', rajadas de '+Number(w[3])+' '+(w[4]==='KT'?'nós':w[4]):''}.`];
    if (/^\d{3}V\d{3}$/.test(t)) return ['Variação de direção do vento',`Vento variando entre ${t.slice(0,3)}° e ${t.slice(4)}°.`];
    if (t==='CAVOK') return ['CAVOK','Visibilidade de pelo menos 10 km, sem nuvens significativas abaixo do limite aplicável e sem tempo significativo.'];
    if (/^\d{4}$/.test(t)) return ['Visibilidade predominante',t==='9999'?'10 km ou mais.':`${digits(Number(t))} metros.`];
    if (/^(?:P|M)?\d+(?:\/\d+)?SM$/.test(t)) return ['Visibilidade em milhas','Visibilidade expressa em milhas terrestres (SM).'];
    const c=t.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?$/);
    if (c) return ['Camadas de nuvens',`${{FEW:'Poucas nuvens',SCT:'Nuvens esparsas',BKN:'Nuvens fragmentadas',OVC:'Céu encoberto',VV:'Visibilidade vertical'}[c[1]]}, base ${digits(Number(c[2])*100)} pés${c[3]==='CB'?', cumulonimbus':c[3]==='TCU'?', cúmulos congestus':''}.`];
    if (/^(NSC|NCD|SKC|CLR)$/.test(t)) return ['Céu','Sem nuvens significativas ou sem nuvens detectadas, conforme o código utilizado.'];
    const temp=t.match(/^(M?\d{2})\/(M?\d{2}|\/)$|^(M?\d{2})\/(M?\d{2})$/);
    if (temp) {
      const arr=t.split('/'); const convert = x => x==='//'? 'não informado':(x.startsWith('M') ? '-'+Number(x.slice(1)) : String(Number(x)))+' °C';
      return ['Temperatura / ponto de orvalho',`${convert(arr[0])} / ${convert(arr[1])}.`];
    }
    if (/^Q\d{4}$/.test(t)) return ['Pressão QNH',`${t.slice(1)} hPa.`];
    if (/^A\d{4}$/.test(t)) return ['Ajuste altimétrico',`${(Number(t.slice(1))/100).toFixed(2)} inHg.`];
    if (t==='NOSIG') return ['Tendência','Sem mudanças significativas previstas no período indicado.'];
    if (/^(BECMG|TEMPO|PROB30|PROB40)$/.test(t)) return ['Tendência meteorológica','Indica mudanças previstas, temporárias ou probabilísticas.'];
    if (t==='RMK') return ['Observações','Início do grupo de observações complementares.'];
    if (/^RE(?:TS|SH|RA|SN|DZ|FG|GR|GS)/.test(t)) return explainWx(t);
    if (/^(?:\+|-)?(?:VC)?(?:TS|SH|FZ|BL|DR|MI|BC|PR)?(?:RA|DZ|SN|SG|PL|GR|GS|FG|BR|HZ|FU|DU|SA|VA|SQ|FC|SS|DS|TS){1,2}$/.test(t)) return explainWx(t);
    if (/^\d{2}[LR]\/?\d{4}/.test(t) || /^R\d{2}/.test(t)) return ['Condição ou alcance de pista','Código específico da pista; verificar interpretação detalhada na documentação aeronáutica.'];
    return ['Grupo complementar','Código adicional que pode depender do padrão regional ou de contexto.'];
  }


  const sceneMarkup = '<div class="vvi-rays"></div><div class="vvi-sun"></div><div class="vvi-cloud back"></div><div class="vvi-cloud dark"></div><div class="vvi-drops"><i style="--n:0"></i><i style="--n:1"></i><i style="--n:2"></i><i style="--n:3"></i><i style="--n:4"></i></div><div class="vvi-snowflakes">❄ ❄</div><div class="vvi-bolt"></div><div class="vvi-fog"><i></i><i></i><i></i></div>';

  const categoryLabels={VFR:'VFR · visual',MVFR:'MVFR · marginal',IFR:'IFR · instrumentos',LIFR:'LIFR · baixa visibilidade'};
  const asText=(v,unit='')=>v===null||v===undefined||v===''?'Não informado':String(v)+(unit?' '+unit:'');
  const isNumeric=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
  const cloudLabels={SKC:'Céu limpo',CLR:'Céu limpo',FEW:'Poucas',SCT:'Esparsas',BKN:'Fragmentadas',OVC:'Encoberto',VV:'Visibilidade vertical'};
  function cloudLayers(rows){
    return rows.map(c=>{
      const title=cloudLabels[c?.cover]||String(c?.cover||'Nuvens');
      return title+(isNumeric(c?.base)?' '+Math.round(Number(c.base)).toLocaleString('pt-BR')+' ft':'');
    }).join(' · ');
  }
  function windDisplay(m){
    if(m.wspd===null||m.wspd===undefined)return 'Não informado';
    const dir=String(m.wdir??'VRB');
    const direction=dir==='VRB'?'Variável':/^\d+$/.test(dir)?dir.padStart(3,'0')+'°':dir;
    return direction+' / '+m.wspd+' kt'+(isNumeric(m.wgst)?' · rajadas '+m.wgst+' kt':'');
  }
  function supplementary(label,value,note,icon){
    return `<div class="vlo-metar-complementary-tile"><small><i class="fas ${icon}" aria-hidden="true"></i>${escapeHtml(label)}</small>`+
      `<strong>${escapeHtml(value)}</strong><div class="vlo-metar-complementary-note">${escapeHtml(note)}</div></div>`;
  }
  function enhance(body,m){
    // Aperfeiçoamento idempotente: nunca refaz a consulta nem altera os painéis de pista.
    if(!body||!m?.rawOb||body.querySelector('.vvi-strip'))return;
    const meta=body.querySelector('.vlo-metar-sub');
    const rawEl=body.querySelector('.vlo-metar-raw');
    const oldGrid=body.querySelector('.vlo-metar-grid');
    if(!meta||!rawEl||!oldGrid)return;
    const raw=String(m.rawOb||'').trim();
    const tokens=raw.replace(/=$/,'').trim().split(/\s+/).filter(Boolean).slice(0,40);
    const wxString=String(m.wxString||'').trim();
    const state=weatherState(raw,wxString);
    const category=String(m.fltCat||'').trim().toUpperCase();
    const knownCategory=/^(VFR|MVFR|IFR|LIFR)$/.test(category)?category:'UNKNOWN';

    const strip=document.createElement('section');
    strip.className='vvi-strip';
    strip.setAttribute('aria-label','Resumo meteorológico ilustrado');
    strip.innerHTML=`<div class="vvi-strip-head"><span class="vvi-strip-title">VOLAR · WEATHER VISUAL INTELLIGENCE</span>`+
      `<span class="vvi-strip-caption">Representação ilustrativa dos dados observados</span></div>`+
      `<div class="vvi-tiles">`+
      `<div class="vvi-tile vvi-category" data-cat="${knownCategory}"><small>Condição de voo</small><strong>${escapeHtml(category||'—')}</strong><em>${escapeHtml(categoryLabels[category]||'Categoria não informada')}</em></div>`+
      `<div class="vvi-tile vvi-weather"><small>Condições observadas</small><div class="vvi-weather-line"><div class="vvi-scene" data-type="${state.type}" aria-hidden="true">${sceneMarkup}</div><div class="vvi-weather-reading"><strong>${escapeHtml(asText(m.temp,'°C'))}</strong><em>${escapeHtml(state.title)}</em></div></div></div>`+
      `<div class="vvi-tile"><small>Vento</small><strong>${escapeHtml(windDisplay(m))}</strong><em>Direção e intensidade</em></div>`+
      `<div class="vvi-tile"><small>Visibilidade</small><strong>${escapeHtml(window.VolarMetarVisibility?.format(m) ?? (/\bCAVOK\b/i.test(raw)?'10 km ou +':asText(m.visib,'SM')))}</strong><em>Observação reportada</em></div>`+
      `<div class="vvi-tile"><small>Teto de nuvens</small><strong>${escapeHtml(reportedCeiling(raw))}</strong><em>BKN / OVC / VV</em></div>`+
      `<div class="vvi-tile"><small>QNH</small><strong>${escapeHtml(asText(m.altim,'hPa'))}</strong><em>Pressão atmosférica</em></div>`+
      `</div>`;
    strip.querySelector('.vvi-scene').title=state.note;
    meta.insertAdjacentElement('afterend',strip);

    const guide=document.createElement('details');
    guide.className='vvi-guide';
    guide.innerHTML=`<summary><span><i class="fas fa-book-open" aria-hidden="true"></i> Entender este METAR — explicação de cada código</span></summary>`+
      `<div class="vvi-guide-content"><p class="vvi-guide-intro">Decodificação educativa do boletim consultado. Os grupos seguem a ordem do METAR/SPECI.</p>`+
      `<div class="vvi-guide-rows">${tokens.map((token,index)=>{
         const [name,description]=tokenMeaning(token,index,tokens);
         return `<div class="vvi-guide-row"><code>${escapeHtml(token)}</code><strong>${escapeHtml(name)}</strong><p>${escapeHtml(description)}</p></div>`;
       }).join('')}</div>`+
      `<p class="vvi-guide-note">Leitura didática. Códigos especiais ou regionais podem requerer documentação oficial. Para decisões de voo, confirme ATIS, ATC e NOTAM.</p></div>`;
    rawEl.insertAdjacentElement('afterend',guide);

    // Preserva e MOVE o botão roxo e o handler delegado já existente, sem criar cópias.
    const phenomena=oldGrid.querySelector('.vwx-phenomena');
    const complement=document.createElement('section');
    complement.className='vlo-metar-complementary';
    complement.setAttribute('aria-label','Detalhes complementares do METAR');
    complement.innerHTML=`<div class="vlo-metar-complementary-head"><strong><i class="fas fa-layer-group" aria-hidden="true"></i> DETALHES COMPLEMENTARES</strong><span>Informações adicionais à leitura visual</span></div>`+
      `<div class="vlo-metar-complementary-grid"></div>`;
    const grid=complement.querySelector('.vlo-metar-complementary-grid');
    grid.insertAdjacentHTML('beforeend',supplementary('Ponto de orvalho',asText(m.dewp,'°C'),'Temperatura de saturação','fa-thermometer-half'));
    if(isNumeric(m.temp)&&isNumeric(m.dewp)&&Number(m.temp)>=Number(m.dewp)){
      const delta=(Number(m.temp)-Number(m.dewp)).toLocaleString('pt-BR',{maximumFractionDigits:1});
      grid.insertAdjacentHTML('beforeend',supplementary('Diferença T / Td',delta+' °C','Temperatura menos ponto de orvalho','fa-temperature-low'));
    }
    const variation=raw.toUpperCase().match(/(?:^|\s)(\d{3})V(\d{3})(?=\s|$)/);
    if(variation)grid.insertAdjacentHTML('beforeend',supplementary('Variação de direção',variation[1]+'° a '+variation[2]+'°','Faixa de vento reportada','fa-arrows-alt-h'));
    const clouds=Array.isArray(m.clouds)?m.clouds:[];
    const layers=clouds.filter(c=>/^(FEW|SCT|BKN|OVC|VV)$/i.test(String(c?.cover||'')));
    if(layers.length)grid.insertAdjacentHTML('beforeend',supplementary('Camadas de nuvens',cloudLayers(layers),'Cobertura e altura quando informadas','fa-cloud'));
    if(wxString&&phenomena){
      phenomena.classList.add('vlo-metar-complementary-tile');
      const oldName=phenomena.querySelector('small');
      if(oldName)oldName.innerHTML='<i class="fas fa-cloud-showers-heavy" aria-hidden="true"></i> Códigos de fenômenos';
      grid.appendChild(phenomena);
    }
    oldGrid.replaceWith(complement);
  }

  function installStyles(){
    if(document.getElementById('vlo-visual-weather-css'))return;
    const style=document.createElement('style');
    style.id='vlo-visual-weather-css';
    style.textContent=css;
    document.head.appendChild(style);
  }
  installStyles();
  window.VolarLiveWeatherVisual=Object.freeze({enhance});
})();
