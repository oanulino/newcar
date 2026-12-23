(() => {
  const key = 'newcar.cookies.v1';
  const byId = id => document.getElementById(id);
  const panel = byId('cookies');
  const none = {visits:false, ads:false};
  const original = [...document.querySelectorAll('a[href^="https://wa.me/"]')].map(a => [a,a.href]);
  let active = null;
  function stored() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value && typeof value.visits === 'boolean' && typeof value.ads === 'boolean' ? value : null;
    } catch { return null; }
  }
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  function signal(command, value) {
    const ads = value.ads ? 'granted' : 'denied';
    gtag('consent',command,{analytics_storage:value.visits?'granted':'denied',ad_storage:ads,ad_user_data:ads,ad_personalization:'denied'});
  }
  signal('default',none);
  function load(src, attrs = {}) {
    const s = document.createElement('script');
    Object.entries(attrs).forEach(([k,v])=>s.setAttribute(k,v));
    s.referrerPolicy='no-referrer'; s.src=src; document.head.append(s);
  }
  // Set only after the named NewCar site link and WhatsApp destination are verified.
  const siteLinkId = '';
  const crm = 'https://crm.gustavoanulino.com.br';
  // Parameter normalization from the verified DeskComm v1 public tracker.
  var utms = [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "utm_adset",
    "utm_ad",
    "utm_placement",
    "fbclid",
  ];
  // Parâmetros próprios de IDs: UTMs numéricas não são promovidas a IDs.
  // O servidor normaliza estes aliases para google_*_id ao guardar o recibo.
  var googleIds = [
    "google_campaign_id", "campaignid", "campaign_id",
    "google_adgroup_id", "adgroupid", "adgroup_id",
    "google_ad_id", "creative", "ad_id",
    "google_customer_id", "customerid", "customer_id",
  ];
  function normalize(input) {
    var out = {};
    ["gclid", "gbraid", "wbraid"].forEach(function (name) {
      var value = input[name];
      if (typeof value === "string" && /^[A-Za-z0-9._~-]{1,512}$/.test(value.trim()))
        out[name] = value.trim();
    });
    utms.forEach(function (name) {
      var value = input[name];
      var googleOrigin = Boolean(out.gclid || out.gbraid || out.wbraid);
      if (
        typeof value !== "string" || !value.trim() || /[{}<>]/.test(value)
      ) return;
      // O fbclid é identificador de clique, como os do Google: vai inteiro (até 512) ou não vai.
      // Cortado em 200 ele ainda parece válido, mas não casa com clique nenhum na Meta.
      if (name === "fbclid") {
        if (/^[A-Za-z0-9._~-]{1,512}$/.test(value.trim())) out[name] = value.trim();
        return;
      }
      if (googleOrigin && (
        value.trim().length > 200 || /[\u0000-\u001f\u007f]/.test(value) ||
        /(?:[a-z][a-z0-9+.-]*:\/\/|https?:|javascript:|data:|file:|mailto:|tel:|about:|www\.)/i.test(value)
      )) return;
      out[name] = value.trim().slice(0, 200);
    });
    googleIds.forEach(function (name) {
      if (!out.gclid && !out.gbraid && !out.wbraid) return;
      var value = input[name];
      if (typeof value !== "string") return;
      var customer = /customer/.test(name);
      var valid = customer
        ? /^(?:[0-9]{10}|[0-9]{3}-[0-9]{3}-[0-9]{4})$/.test(value.trim())
        : /^[0-9]{1,30}$/.test(value.trim());
      if (valid) out[name] = customer ? value.trim().replace(/-/g, "") : value.trim();
    });
    return out;
  }
  function routeButtons() {
    const params = new URLSearchParams(location.search);
    const origin = normalize(Object.fromEntries(params));
    let destination;
    if (origin.gclid || origin.gbraid || origin.wbraid) {
      destination = new URL('/api/v1/anuncios/google/new-car-pecas-e-servicos', crm);
      for (const [name, value] of Object.entries(origin)) destination.searchParams.set(name, value);
    } else if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(siteLinkId)
        && !['gclid', 'gbraid', 'wbraid', 'fbclid', 'dclid'].some(name => params.has(name))) {
      destination = new URL('/api/v1/rastreio/' + siteLinkId, crm);
      for (const [name, value] of Object.entries(origin)) destination.searchParams.set(name, value);
    }
    for (const [button, href] of original) {
      if (new URL(href).pathname === '/5534993410023') button.href = destination ? destination.href : href;
    }
  }
  function activate(choice) {
    active=choice;
    if (choice.ads) routeButtons();
    signal('update',choice);
    if (choice.visits && choice.ads) {
      window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});
      window.dispatchEvent(new Event('newcar-measurement-start'));
      load('https://www.googletagmanager.com/gtm.js?id=GTM-PSDKZQ7B');
    } else if (choice.visits) {
      // The live container also starts advertising tags. Use its Clarity project alone.
      window.clarity = function(){ (window.clarity.q ||= []).push(arguments); };
      window.clarity('consentv2',{analytics_Storage:'granted',ad_Storage:'denied'});
      load('https://www.clarity.ms/tag/y91w89zpgc');
    }

  }
  function space(){document.body.style.setProperty('--cookie-space',panel.hidden?'0px':`${Math.ceil(panel.getBoundingClientRect().height)+12}px`);}
  new ResizeObserver(space).observe(panel);
  function show(details) {
    panel.hidden=false; byId('cookie-details').hidden=!details; byId('cookie-summary').hidden=details;
    byId('configure').hidden=details; byId('configure').setAttribute('aria-expanded',String(details)); byId('save').hidden=!details;
    const choice=active || none; byId('visits').checked=choice.visits; byId('ads').checked=choice.ads; space();
  }
  function clean() {
    for(const [a,href] of original) a.href=href;
    for(const cookie of document.cookie.split(';')) {
      const name=cookie.split('=')[0].trim();
      if(!/^(_ga($|_)|_gcl_|_gac_|_gid$|_gat($|_)|_fb[cp]$|_clck$|_clsk$)/.test(name)) continue;
      for(const path of ['/','/newcar','/newcar/']) for(const domain of ['',`; Domain=${location.hostname}`,'; Domain=newcar.srv.br']) document.cookie=`${name}=; Max-Age=0; Path=${path}${domain}`;
    }
    try { localStorage.removeItem('_gcl_ls'); } catch {}
  }
  function choose(value) {

    try { localStorage.setItem(key,JSON.stringify(value)); } catch { /* This document only. */ }
    panel.hidden=true;space();byId('cookie-reopen').focus({preventScroll:true});
    if(active && (active.ads || active.visits) && (active.ads!==value.ads || active.visits!==value.visits)) {
      signal('update',value);clean();
      if(active.ads && !value.ads){ const url=new URL(location.href); for(const k of [...url.searchParams.keys()]) if(/^(utm_|(?:gclid|gbraid|wbraid|fbclid|gclsrc|dclid|gad_source|gad_campaignid)$)/i.test(k)) url.searchParams.delete(k);history.replaceState(null,'',url); }
      location.reload();return;
    }
    if(!active || active.visits!==value.visits || active.ads!==value.ads) activate(value);
  }
  byId('accept').onclick=()=>choose({visits:true,ads:true});byId('reject').onclick=()=>choose(none);
  byId('save').onclick=()=>choose({visits:byId('visits').checked,ads:byId('ads').checked});
  byId('configure').onclick=()=>{show(true);byId('visits').focus();};
  byId('cookie-reopen').onclick=()=>{show(true);byId('visits').focus();};
  const previous=stored();if(previous) activate(previous);else show(false);
  window.addEventListener('storage',e=>{if(e.key===key || e.key===null){clean();location.reload();}});
  window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
})();
