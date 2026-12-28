const {createHash} = require('node:crypto');
const policy = require('../lib/policy.json');
const origin = 'https://www.newcar.srv.br';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hash = s => createHash('sha256').update(s).digest('hex');
const latest = '(SELECT id FROM choices WHERE owner=? ORDER BY seq DESC LIMIT 1)';
async function execute(sql, values) {
  const url = new URL(process.env.NEW_CAR_DB_URL);
  if(url.protocol !== 'https:' || !url.hostname.endsWith('.turso.io') || url.port || url.username || url.password || !process.env.NEW_CAR_DB_TOKEN) throw Error();
  const args = values.map(value => ({type:'text',value:String(value)}));
  const r = await fetch(url.origin+'/v2/pipeline',{method:'POST',redirect:'error',signal:AbortSignal.timeout(3500),headers:{Authorization:'Bearer '+process.env.NEW_CAR_DB_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({requests:[{type:'execute',stmt:{sql,args}},{type:'close'}]})});
  if(!r.ok) throw Error();
  const data=await r.json(); const rows=data.results[0]?.response?.result?.rows;
  if(!Array.isArray(rows)) throw Error(); return rows.map(row=>row.map(cell=>cell.value));
}
function handler(run=execute, transport=fetch){return async (req,res)=>{
  res.setHeader('Cache-Control','no-store');
  // A preview validates the notice version only. No receipts or external calls.
  if (process.env.VERCEL_ENV === 'preview') {
    if (req.method !== 'GET') return res.status(405).end();
    return res.status(200).json({mode:'preview',version:policy.version});
  }
  if(req.method!=='POST'||req.headers.origin!==origin||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) return res.status(403).end();
  const b=req.body||{};
  if(b.version!==policy.version || !uuid.test(b.owner)|| !uuid.test(b.id)) return res.status(400).end();
  const owner=hash(b.owner); let ok=false;
  try {
    if(b.op==='choice' && (b.prev===''||uuid.test(b.prev)) && typeof b.ads==='boolean' && typeof b.visits==='boolean') {
      const values=[owner,b.id,b.prev,+b.ads,+b.visits,policy.version,policy.html];
      ok=(await run(`INSERT INTO choices(owner,id,prev,ads,visits,version,notice) SELECT ?,?,?,?,?,?,? WHERE coalesce(${latest},'')=? ON CONFLICT DO NOTHING RETURNING id`,[...values,owner,b.prev])).length>0;
      if(!ok) ok=(await run('SELECT id FROM choices WHERE owner=? AND id=? AND prev=? AND ads=? AND visits=? AND version=?',values.slice(0,6))).length>0;
    } else if(b.op==='current' && typeof b.ads==='boolean' && typeof b.visits==='boolean') {
      ok=(await run(`SELECT id FROM choices WHERE owner=? AND id=? AND version=? AND ads=? AND visits=? AND id=${latest}`,[owner,b.id,policy.version,+b.ads,+b.visits,owner])).length>0;
    } else if(b.op==='click' && uuid.test(b.choice)) {
      const destination=await require('../lib/desk').resolve(run,transport,b,owner,policy.version);
      return res.status(200).json({ok:true,id:b.id,destination});
    }
    return res.status(ok?200:409).json({ok,id:ok?b.id:null});
  } catch {return res.status(503).end();}
};}
module.exports=handler();module.exports.handler=handler;
