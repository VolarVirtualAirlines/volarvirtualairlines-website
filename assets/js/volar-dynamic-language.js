/* Volar Dynamic Language V1.0.1 — reusable, offline localization for live DOM. */
(function () {
  'use strict';
  if (window.VolarDynamicLanguage) return;
  const catalogs = new Map();
  const roots = new Set();
  const observers = new Map();
  const selector = '[data-vdl-scope][data-vdl-key]';
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const format = (template, params) => String(template ?? '').replace(/\{([a-zA-Z0-9_]+)\}/g,
    (match, key) => params && own(params, key) ? String(params[key]) : match);
  function locale() {
    const tag = String(document.documentElement.lang || 'pt-BR').trim().toLowerCase().replace(/_/g, '-');
    // Both traditional and simplified Chinese can be registered independently.
    if (/^zh(?:-|$)/.test(tag)) return /(?:^|-)(?:hant|tw|hk|mo)(?:-|$)/.test(tag) ? 'zh-hant' : 'zh';
    return tag.split('-')[0] || 'pt';
  }
  function resolve(scope, key, fallback, params) {
    const catalog = catalogs.get(scope);
    const preferred = locale();
    for (const language of [...new Set([preferred, preferred.split('-')[0], 'pt'])]) {
      const dict = catalog && own(catalog, language) && catalog[language];
      if (dict && own(dict, key) && typeof dict[key] === 'string') {
        return {text:format(dict[key],params), language};
      }
    }
    return {text:format(fallback,params), language:'pt'};
  }
  function text(scope, key, fallback, params) {
    return resolve(scope,key,fallback,params).text;
  }
  // Values are escaped and stored as data, never interpolated as arbitrary HTML.
  function markup(scope,key,fallback,params) {
    const result=resolve(scope,key,fallback,params);
    return '<span class="notranslate" translate="no" dir="auto" lang="'+escapeHtml(result.language)+'"'+
      ' data-vdl-scope="'+escapeHtml(scope)+'" data-vdl-key="'+escapeHtml(key)+'"'+
      ' data-vdl-fallback="'+escapeHtml(fallback)+'" data-vdl-params="'+escapeHtml(JSON.stringify(params||{}))+'">'+
      escapeHtml(result.text)+'</span>';
  }
  function update(node) {
    if (!node || !node.matches(selector)) return;
    let params;
    try { params=JSON.parse(node.getAttribute('data-vdl-params')||'{}'); } catch (_) { params={}; }
    const result=resolve(node.getAttribute('data-vdl-scope'),node.getAttribute('data-vdl-key'),
      node.getAttribute('data-vdl-fallback')||'',params);
    if(node.textContent!==result.text) node.textContent=result.text;
    if(node.getAttribute('lang')!==result.language) node.setAttribute('lang',result.language);
  }
  function scan(root) {
    if(!root || root.nodeType!==1) return;
    if(root.matches(selector)) update(root);
    root.querySelectorAll(selector).forEach(update);
  }
  // Também aceita uma raiz explícita para overlays pequenos (Leaflet etc.).
  function refresh(root) {
    if(root && root.nodeType===1) scan(root);
    else roots.forEach(scan);
  }
  function register(scope,dictionaries) {
    if(typeof scope!=='string' || !dictionaries || typeof dictionaries!=='object') return;
    catalogs.set(scope,dictionaries);
    refresh();
  }
  function watch(root,options={}) {
    if(!root || roots.has(root)) return;
    if(options.protect) {root.classList.add('notranslate');root.setAttribute('translate','no');}
    roots.add(root);
    scan(root);
    // Contextos de alta frequência podem localizar conteúdo no próprio render.
    if(options.observe===false||typeof MutationObserver!=='function')return;
    const observer=new MutationObserver(records=>{
      for(const record of records) {
        // Only newly created text labels, not continuous map position/telemetry attributes.
        record.addedNodes.forEach(node=>{
          if(node.nodeType===1)scan(node);
        });
      }
    });
    observer.observe(root,{subtree:true,childList:true});
    observers.set(root,observer);
  }
  function unwatch(root) {
    observers.get(root)?.disconnect();
    observers.delete(root);roots.delete(root);
  }
  // Same active language signal as Volar Language Center; no cookies or translation API.
  if(typeof MutationObserver==='function') {
    let previousLocale=locale();
    new MutationObserver(()=>{
      const currentLocale=locale();
      if(currentLocale===previousLocale)return;
      previousLocale=currentLocale;
      refresh();
    }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }
  window.addEventListener('pageshow',refresh);
  window.VolarDynamicLanguage=Object.freeze({register,locale,text,markup,watch,unwatch,refresh});
})();
