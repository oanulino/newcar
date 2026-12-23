(() => {
  const controls = document.querySelector('#measurement');
  const allow = controls.querySelector('#allow-measurement');
  const deny = controls.querySelector('#deny-measurement');
  const status = controls.querySelector('[role="status"]');
  const initialLinks = Array.from(document.querySelectorAll('a[href^="https://wa.me/"]'),
    link => [link, link.getAttribute('href')]);
  let active = false;

  function load(src, attrs = {}) {
    const script = document.createElement('script');
    for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
    script.referrerPolicy = 'no-referrer';
    script.src = src;
    document.head.append(script);
  }
  function clean() {
    // Remove accessible first-party measurement cookies. Leave unrelated cookies intact.
    for (const pair of document.cookie.split(';')) {
      const name = pair.split('=')[0].trim();
      if (!/^(_ga(?:_|$)|_gid$|_gat(?:_|$)|_gcl_|_gac_)/.test(name)) continue;
      for (const path of ['/', '/newcar', '/newcar/']) {
        for (const domain of ['', '; Domain=' + location.hostname, '; Domain=newcar.srv.br']) {
          document.cookie = `${name}=; Max-Age=0; Path=${path}${domain}`;
        }
      }
    }
    try { localStorage.removeItem('_gcl_ls'); } catch { /* storage may be disabled */ }
    for (const [link, href] of initialLinks) link.setAttribute('href', href);
  }
  allow.addEventListener('click', () => {
    if (active) return;
    active = true;
    allow.disabled = true;
    deny.textContent = 'Retirar permissão';
    status.textContent = 'Medição permitida nesta página.';
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({'gtm.start': Date.now(), event: 'gtm.js'});
    window.dispatchEvent(new Event('newcar-measurement-start'));
    load('https://www.googletagmanager.com/gtm.js?id=GTM-PSDKZQ7B');
    load('https://crm.gustavoanulino.com.br/rastreio/v1.js', {
      'data-org': 'new-car-pecas-e-servicos', 'data-google-whatsapp': '5534993410023', 'data-storage': 'none'
    });
  });
  deny.addEventListener('click', () => {
    clean();
    status.textContent = 'Medição desativada. Você pode pedir atendimento normalmente.';
    if (!active) return;
    const url = new URL(location.href);
    for (const key of Array.from(url.searchParams.keys())) {
      if (/^(?:utm_|(?:gclid|gbraid|wbraid|fbclid|gclsrc|dclid|gad_source|gad_campaignid)$)/i.test(key)) url.searchParams.delete(key);
    }
    history.replaceState(null, '', url);
    location.reload();
  });
  window.addEventListener('pageshow', event => { if (event.persisted && active) location.reload(); });
})();
