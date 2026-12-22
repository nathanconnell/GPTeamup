// From the project folder run node --test model.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const section = name => page.split('<script id="'+name+'"')[1].split('</script>')[0].replace(/^[^>]*>/, '');
const createModel = Function(section('model-source') + '\nreturn createModel')();
const catalog = [
  { id: 'small', width: 16, height: 32 },
  { id: 'budget', width: 4096, height: 2048 },
  { id: 'huge', width: 4096, height: 4096 }
];
const starter = [{ asset: 'small', x: 500, y: 225 }];
const setup = cb => createModel(catalog, starter, cb);
test('initial state, stats and isolated edits', () => {
  let n = 0;
  const m = setup(() => ++n);
  assert.equal(n, 0);
  assert.deepEqual(m.stretches.map(s => s.id), ['001','002','003']);
  assert.deepEqual(m.stretches.map(s => s.items.length), [0,1,0]);
  const id = m.place(1,'small',2,3,0.5);
  assert.equal(n, 1);
  assert.deepEqual(m.stats(1), {count:2, bytes:2048, assets:['small']});
  m.move(id, 2, 4, 5);
  assert.deepEqual(m.stretches[2].items[0], {x:4, y:5, scale:0.5, id, asset:'small'});
  m.undo();
  assert.equal(n, 3);
  assert.equal(m.stats(2).count, 0);
  assert.equal(m.stats(1).count, 2);
  m.redo();
  m.move(id, 2, 10, 15, 1.75);
  assert.equal(m.stretches[2].items[0].scale, 1.75);
  m.remove(id);
  assert.equal(m.stats(2).count, 0);
  m.undo();
  assert.ok(m.canRedo);
  m.place(1, 'small', 0, 0);
  assert.ok(!m.canRedo);
});
test('a failed transfer is atomic, count and decoded texture budgets are independent', () => {
  const m = setup();
  const id = m.place(0,'budget',0,0);
  assert.equal(m.stats(0).bytes, m.limits.bytes);
  const state = m.serialize();
  assert.throws(() => m.move(id, 1, 0, 0), /budget/);
  assert.throws(() => m.place(2,'huge',20,20), /budget/);
  assert.equal(state, m.serialize());
  for (let i = 0; i < 32; i++) m.place(2,'small',0,0);
  assert.throws(() => m.place(2, 'small',0,0), /32/);
  assert.equal(m.stats(2).count, 32);
  assert.equal(m.stats(2).bytes, 2048);
  m.undo();
  assert.equal(m.stats(2).count, 31);
});
test('drawings are independent of the input arrays and survive save/restore', () => {
  const m = setup();
  const stroke = { color:'#AA22bb', points:[[1,2], [1000,450]] };
  m.annotate(1, stroke);
  stroke.points[0][0] = 66;
  assert.equal(m.stretches[1].strokes[0].points[0][0], 1);
  const state = m.serialize();
  m.clearInk(1);
  assert.equal(m.stretches[1].strokes.length, 0);
  m.restore(state);
  assert.equal(m.serialize(), state);
  assert.ok(!m.canUndo && !m.canRedo);
  const id = m.place(1,'small',0,0);
  assert.notEqual(id,m.stretches[1].items[0].id);
});
test('reject malformed imports, unknown assets, invalid placements and strokes', () => {
  const m = setup();
  const saved = m.serialize();
  const doc = JSON.parse(saved);
  doc.stretches[0].items = doc.stretches[1].items;
  for (const bad of ['nonsense', '{}', 'null', JSON.stringify(doc)]) assert.throws(() => m.restore(bad));
  assert.throws(() => m.place(0, 'bogus', 1, 2));
  assert.throws(() => m.place(0, 'small', 1, 2, 4));
  assert.throws(() => m.place(0, 'small', Infinity, 2));
  assert.throws(() => m.annotate(1, {color:'#ffee22',points:[['3',NaN]]}));
  assert.throws(() => m.annotate(1, {color:'bogus',points:[[1,1]]}));
  assert.equal(saved, m.serialize());
});
test('window loads the visible range and just one neighbor at either end', () => {
  const m = setup();
  assert.deepEqual(m.window(0, 1000),{visible:[0],loaded:[0,1]});
  assert.deepEqual(m.window(1000, 2000),{visible:[1],loaded:[0,1,2]});
  assert.deepEqual(m.window(1999, 2100),{visible:[1,2],loaded:[0,1,2]});
  assert.deepEqual(m.window(3000, 4000),{visible:[],loaded:[]});
  const doc = JSON.parse(m.serialize());
  doc.stretches = Array.from({length:10000}, (_, i) => ({id:String(i+1), items:[], strokes:[]}));
  m.restore(JSON.stringify(doc));
  assert.deepEqual(m.window(8000900,8001900), {visible:[8000,8001],loaded:[7999,8000,8001,8002]});
});

test('bundled starter and independent catalog', () => {
  const catalog = JSON.parse(section('catalog')), starter = JSON.parse(section('starter'));
  const m = createModel(catalog, starter);
  assert.equal(new Set(catalog.map(a=>a.id)).size, catalog.length);
  assert.equal(catalog.length,14);
  for(const asset of catalog) {
    assert.match(asset.id,/^[a-z]+(?:-[a-z]+)*$/);
    assert.match(asset.src,/^data:image\/webp;base64,/);
    assert.match(asset.thumb,/^data:image\/webp;base64,/);
  }
  assert.deepEqual(m.stretches.map(s=>s.items.length),[0,14,0]);
  assert(m.stats(1).bytes < m.limits.bytes);
  const before=m.stats(1).bytes;
  m.place(1,'wild-poppies',500,320);
  assert.equal(m.stats(1).bytes,before);
});
