const { test } = require('node:test');
const assert = require('node:assert/strict');
const { executedRanges, union, attach } = require('./coverage');
const r = (startOffset,endOffset,count) => ({startOffset,endOffset,count});
test('unexecuted nested blocks override executed parents', () => {
  assert.deepEqual(executedRanges([{ranges:[r(0,100,1),r(20,40,0),r(25,30,1)]}]), [[0,20],[25,30],[40,100]]);
});
test('separate functions and gaps are not implicitly covered', () => {
  assert.deepEqual(executedRanges([{ranges:[r(0,10,1)]},{ranges:[r(20,30,0)]},{ranges:[r(40,50,2)]}]), [[0,10],[40,50]]);
  assert.deepEqual(executedRanges([]), []);
});
test('union handles overlap, adjacency and repeated observations', () => {
  const input=[[8,12],[0,4],[3,8],[0,4],[15,18]];
  assert.deepEqual(union(input), [[0,12],[15,18]]);
  assert.deepEqual(input, [[8,12],[0,4],[3,8],[0,4],[15,18]]);
});
test('coverage is collected before context closes and only once', async () => {
  const events=[];
  const page={coverage:{startJSCoverage:async options=>{assert.equal(options.resetOnNavigation,false);events.push('start');},stopJSCoverage:async()=>{events.push('stop');return [];}}};
  const context={close:async()=>events.push('close')};
  await attach(page,context);
  await context.close();
  await context.close();
  assert.deepEqual(events,['start','stop','close','close']);
});
test('context closes even when coverage collection fails', async () => {
  let closed=false;
  const page={coverage:{startJSCoverage:async()=>{},stopJSCoverage:async()=>{throw Error('collection failed');}}};
  const context={close:async()=>{closed=true;}};
  await attach(page,context);
  await assert.rejects(context.close(), /collection failed/);
  assert.equal(closed,true);
});
test('reload preserves the union of executed ranges from both documents', async t => {
  const fs = require('node:fs');
  const path = require('node:path');
  const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'omf-coverage-'));
  t.after(() => fs.rmSync(tmp, {recursive:true, force:true}));
  const source = fs.readFileSync(path.join(__dirname, '../../web/js/dialog.js'), 'utf8');
  const snapshots = [[r(0,20,1)], [r(10,30,1),r(15,18,0)]];
  const events = [];
  const page = {
    coverage: {
      async startJSCoverage() { events.push('start'); },
      async stopJSCoverage() {
        events.push('stop');
        return [{source, url:'http://localhost/js/dialog.js', functions:[{ranges:snapshots.shift()}]}];
      }
    },
    async reload(options) {
      assert.equal(this,page);
      events.push('reload');
      return options.waitUntil;
    }
  };
  const context = {close:async()=>events.push('close')};
  await attach(page,context);
  assert.equal(await page.reload({waitUntil:'load'}),'load');
  await context.close();
  const file = path.join(tmp,'ranges.json');
  await require('./coverage').finish(file);
  const entry = JSON.parse(fs.readFileSync(file,'utf8')).files['web/js/dialog.js'];
  assert.deepEqual(entry.ranges,[[0,30]]);
  assert.equal(entry.covered,30);
  assert.deepEqual(events,['start','stop','start','reload','stop','close']);
});
