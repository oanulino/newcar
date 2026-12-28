const { createHash } = require('node:crypto');
const org = 'newcar-uberlandia'; // This deployment and its receipts database belong exclusively to this store.
const route = 'https://crm.gustavoanulino.com.br/api/v1/anuncios/google/new-car-pecas-e-servicos';
const phone = '5534993410023';
const google = ['gclid','gbraid','wbraid'];
const utms = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','utm_ad','utm_adset','utm_placement'];
const sha = value => createHash('sha256').update(value).digest('hex');
function attribution(fields) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) throw Error('fields');
  const keys = Object.keys(fields).sort();
  const ids = keys.filter(k => google.includes(k));
  if (!ids.length || !keys.every(k=>google.includes(k)||utms.includes(k))) throw Error('keys');
  const labels = new Set(['google','cpc',...JSON.parse(process.env.NEW_CAR_PUBLIC_LABELS || '[]')]);
  const url = new URL(route);
  for (const k of keys) {
    const v = fields[k];
    if (typeof v !== 'string' || !(google.includes(k) ? /^[A-Za-z0-9._~-]{1,512}$/.test(v) : labels.has(v) && /^[\p{L}\p{N} _.~-]{1,200}$/u.test(v))) throw Error('value');
    url.searchParams.set(k,v);
  }
  return {url,identifiers:JSON.stringify(ids.map(kind => [kind,sha(fields[kind])]))};
}
function destination(raw,template) {
  if (!raw || !template || template.split('{token}').length !== 2) throw Error('contract');
  const u = new URL(raw);
  if (u.protocol!=='https:' || u.username || u.password || u.port || u.hash) throw Error('destination');
  const web = u.hostname==='web.whatsapp.com' && u.pathname==='/send';
  if (!(web ? u.searchParams.get('phone')===phone : u.hostname==='wa.me' && u.pathname==='/'+phone)) throw Error('phone');
  for(const key of u.searchParams.keys()) if(!((web && key==='phone') || key==='text') || u.searchParams.getAll(key).length!==1) throw Error('query');
  const text = u.searchParams.get('text') || '';
  const marker = /\[ref:([23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6})\]/.exec(text);
  if (!marker || text.split('[ref:').length !== 2 ||
      !template.includes('[ref:{token}]') || text !== template.replace('{token}', marker[1])) throw Error('marker');
  const token = marker[1];
  return {token,href:u.href};
}
const current=`EXISTS(SELECT 1 FROM choices c WHERE c.owner=? AND c.id=? AND c.ads=1 AND c.version=? AND c.seq=(SELECT MAX(seq) FROM choices WHERE owner=c.owner))`;
async function resolve(run,transport,b,owner,version) {
  const template=process.env.NEW_CAR_MARKER_TEMPLATE;
  if (!template || process.env.NEW_CAR_NATIVE_ENABLED!=='yes') throw Error('inactive');
  const {url,identifiers}=attribution(b.fields);
  const key=[org,b.id,b.choice,identifiers,sha(url.href)], guard=[owner,b.choice,version];
  const match='org=? AND request_id=? AND receipt=? AND identifier_hashes=? AND fingerprint=?';
  async function confirmed() {
    const rows=await run(`SELECT destination FROM attempts a WHERE ${match} AND token IS NOT NULL AND (SELECT count(*) FROM attempts x WHERE x.org=a.org AND x.token=a.token)=1 AND ${current}`,[...key,...guard]);
    if(rows.length!==1) throw Error('unconfirmed');
    return destination(rows[0][0],template).href;
  }
  const reserved=await run(`INSERT INTO attempts(org,request_id,receipt,identifier_hashes,fingerprint) SELECT ?,?,?,?,? WHERE ${current} ON CONFLICT DO NOTHING RETURNING request_id`,[...key,...guard]);
  if(!reserved.length){
    return confirmed();
  }
  const response=await transport(url,{method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(2200)});
  await response.body?.cancel();
  if(response.status!==302) throw Error('upstream');
  const {token,href}=destination(response.headers.get('location'),template);
  const saved=await run(`UPDATE attempts SET token=?,destination=? WHERE ${match} AND token IS NULL AND ${current} RETURNING request_id`,[token,href,...key,...guard]);
  if(saved.length!==1) throw Error('revoked');
  return confirmed();
}
module.exports={resolve,destination};
