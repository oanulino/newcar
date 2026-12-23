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
  function activate(choice) {
    active=choice; signal('update',choice);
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
    if (choice.ads) load('https://crm.gustavoanulino.com.br/rastreio/v1.js',{'data-org':'new-car-pecas-e-servicos','data-google-whatsapp':'5534993410023','data-storage':'none'});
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
