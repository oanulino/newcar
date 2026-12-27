(() => {
  const key = 'newcar.choices.v2';
  const byId = id => document.getElementById(id);
  const panel = byId('cookies');
  const none = {visits:false, ads:false};
  const original = [...document.querySelectorAll('a[href^="https://wa.me/"]')].map(a => [a,a.href]);
  let active = null;
  const version = '4b0974314c509e50b441b38dc93df711ea7e339fc818a45c2c2408b3f667cd87';
  // Outside the live origin, keep this demonstration separate from real consent.
  if (location.origin !== 'https://www.newcar.srv.br') {
    const note = document.createElement('p');
    note.setAttribute('role','status');
    note.textContent = 'Prévia sem rastreamento. Verificando a versão do aviso…';
    byId('cookie-title').after(note);
    const summary = byId('cookie-summary');
    const details = byId('cookie-details');
    let selected = none;
    function display(edit) {
      panel.hidden = false;
      details.hidden = !edit;
      summary.hidden = edit;
      byId('save').hidden = !edit;
      byId('configure').hidden = edit;
      byId('configure').setAttribute('aria-expanded',String(edit));
      for (const field of ['visits','ads']) byId(field).checked = selected[field];
    }
    function simulate(value) {
      selected = value;
      panel.hidden = true;
    }
    byId('accept').onclick = () => simulate({visits:true,ads:true});
    byId('reject').onclick = () => simulate(none);
    byId('configure').onclick = byId('cookie-reopen').onclick = () => display(true);
    byId('save').onclick = () => simulate({visits:byId('visits').checked,ads:byId('ads').checked});
    display(false);
    fetch('/api/consent',{credentials:'same-origin',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'})
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (data?.mode !== 'preview' || data.version !== version) throw Error();
        note.textContent = 'Prévia validada. Escolhas simuladas nesta página, sem rastreamento.';
      }).catch(() => { note.textContent = 'Prévia sem rastreamento. Não foi possível validar a versão do aviso.'; });
    return;
  }
  const read = () => JSON.parse(localStorage.getItem(key));
  const write = state => localStorage.setItem(key, JSON.stringify(state));
  const lock = fn => navigator.locks.request(key,fn);
  let generation = 0;
  let navigating = false;
  async function record(body) {
    const r=await fetch('/api/consent',{method:'POST',mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,version})});
    if(!r.ok) throw Error();
    const answer=await r.json();
    if(answer.ok!==true || answer.id!==body.id) throw Error();
    return answer;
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
  // Only values explicitly reviewed as public campaign labels may travel in UTMs.

  function attribution() {
    const params=new URLSearchParams(location.search);
    const input=Object.fromEntries(params), out=normalize(input);
    const ids=['gclid','gbraid','wbraid'].filter(k=>out[k]);
    if(ids.length!==1 || ['gclid','gbraid','wbraid'].filter(k=>params.has(k)).length!==1 || [...params.keys()].some(k=>params.getAll(k).length!==1)) return null;
    for(const [k,v] of params) {
      if(k.startsWith('utm_') && (out[k]!==v)) return null;
    }
    return {out,kind:ids[0]};
  }
  for(const [button,href] of original) {
    button.setAttribute('data-rastreio-ignorar','');
    button.addEventListener('click',async e=>{
      if(!active?.ads || e.defaultPrevented || e.button!==0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const source=attribution(); if(!source) return;
      e.preventDefault(); if(navigating) return;
      navigating=true; const ticket=generation; let target=href;
      try {
        const state=read(), receipt=state?.last;
        if(!receipt?.ads || state.pending.length) throw Error();
        const id=crypto.randomUUID();
        const answer=await record({op:'click',owner:state.owner,id,choice:receipt.id,fields:source.out});
        const current=read();
        if(ticket===generation && active?.ads && !current.pending.length && current.last?.id===receipt.id){
          target=answer.destination;
        }
      } catch { /* Direct contact is always available. */ }
      location.assign(target);
    });
  }
  function activate(choice) {
    active=choice;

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
  async function sync(value) {
    const ticket=++generation;
    if(value){signal('update',none);clean();active=null;panel.hidden=true;space();}
    try {
      const last=await lock(async()=>{
        let state=read();
        if(!state && !value) return null;
        state ||= {owner:crypto.randomUUID(),pending:[],last:null};
        if(value){
          const prev=state.pending.at(-1)?.id || state.last?.id || '';
          state.pending.push({...value,prev,id:crypto.randomUUID()});write(state);
        }
        while(state.pending.length){
          const next=state.pending[0];
          await record({...next,owner:state.owner,op:'choice'});
          state.last=state.pending.shift(); write(state);
        }
        if(state.last) await record({op:'current',owner:state.owner,id:state.last.id,ads:state.last.ads,visits:state.last.visits});
        return state.last;
      });
      if(ticket!==generation) return;
      if(last){panel.hidden=true;space();activate(last);}else show(false);
    } catch {if(ticket===generation){active=null;clean();show(false);}}
  }
  function choose(value){
    const reload=active && (active.ads || active.visits);
    const done=sync(value);
    if(reload) done.finally(()=>location.reload());
    return done;
  }
  byId('accept').onclick=()=>choose({visits:true,ads:true});byId('reject').onclick=()=>choose(none);
  byId('save').onclick=()=>choose({visits:byId('visits').checked,ads:byId('ads').checked});
  byId('configure').onclick=()=>{show(true);byId('visits').focus();};
  byId('cookie-reopen').onclick=()=>{show(true);byId('visits').focus();};
  sync();
  window.addEventListener('online',()=>{if(!active) sync();});
  window.addEventListener('storage',e=>{if(e.key===key || e.key===null){++generation;active=null;clean();location.reload();}});
  window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
})();
