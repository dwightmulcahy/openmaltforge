// Aggregate V8 executed source ranges across browser pages and navigations.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../web/js');
const excluded = /^(?:data(?:_eaux)?|.*_seed|logos)\.js$/;
const sources = new Map();
const pending = new Set();

function record(entries) {
  for (const entry of entries) {
    let url;
    try { url = new URL(entry.url); } catch { continue; }
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) continue;
    const match = /^\/js\/([^/]+\.js)$/.exec(url.pathname);
    if (!match || excluded.test(match[1])) continue;
    const name = match[1];
    const source = fs.readFileSync(path.join(root, name), 'utf8');
    if (entry.source !== source) throw new Error('Coverage source mismatch: ' + name);
    if (!sources.has(name)) sources.set(name, []);
    sources.get(name).push(...executedRanges(entry.functions));
  }
}

// Playwright exposes raw V8 function ranges. A nested unexecuted block
// overrides its executed parent; coverage from separate scripts is unioned later.
function executedRanges(functions) {
  const ranges = functions.flatMap(f => f.ranges);
  const boundaries = [...new Set(ranges.flatMap(r => [r.startOffset, r.endOffset]))].sort((a,b)=>a-b);
  const result = [];
  for (let i=1;i<boundaries.length;i++) {
    const start=boundaries[i-1], end=boundaries[i];
    const enclosing=ranges.filter(r=>r.startOffset<=start && r.endOffset>=end)
      .sort((a,b)=>(a.endOffset-a.startOffset)-(b.endOffset-b.startOffset));
    if (enclosing.length && enclosing[0].count>0) result.push([start,end]);
  }
  return union(result);
}

async function attach(page, context) {
  const start = () => page.coverage.startJSCoverage({resetOnNavigation:false, reportAnonymousScripts:false});
  await start();
  const close = context.close.bind(context);
  const collect = async () => {
    record(await page.coverage.stopJSCoverage());
  };
  // V8 may discard the old execution context on reload. Snapshot it first.
  const reload = page.reload;
  page.reload = async (...args) => {
    pending.delete(collect);
    await collect();
    await start();
    pending.add(collect);
    return reload.apply(page, args);
  };
  pending.add(collect);
  context.close = async (...args) => {
    try {
      if (pending.delete(collect)) await collect();
    } finally {
      await close(...args);
    }
  };
}
function union(ranges) {
  const result=[];
  for (const [start,end] of [...ranges].sort((a,b)=>a[0]-b[0])) {
    const last=result[result.length-1];
    if(last && start<=last[1]) last[1]=Math.max(last[1],end);
    else result.push([start,end]);
  }
  return result;
}
async function finish(output = process.env.OMF_JS_COVERAGE) {
  for (const collect of pending) await collect();
  pending.clear();
  const files={};
  for (const name of fs.readdirSync(root).filter(n=>n.endsWith('.js')&&!excluded.test(n)).sort()) {
    const source=fs.readFileSync(path.join(root,name),'utf8');
    const ranges=union(sources.get(name)||[]);
    const covered=ranges.reduce((n,[a,b])=>n+b-a,0);
    files['web/js/'+name]={covered,total:source.length,ranges};
  }
  if (!Object.values(files).some(f=>f.covered>0)) throw new Error('No JavaScript coverage collected');
  fs.writeFileSync(output,JSON.stringify({metric:'UTF-16 source offsets (not line or branch coverage)',files},null,2)+'\n');
  const total=Object.values(files).reduce((n,f)=>n+f.total,0);
  const covered=Object.values(files).reduce((n,f)=>n+f.covered,0);
  console.log('JS source range coverage: '+(100*covered/total).toFixed(2)+'% ('+covered+'/'+total+')');
}
module.exports={attach,finish,union,record,executedRanges};
