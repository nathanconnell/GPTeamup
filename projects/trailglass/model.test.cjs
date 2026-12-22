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
  { id: 'budget', width: 4096, height: 2048 }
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
  assert.deepEqual(m.stats(1), {count:1, placements:2, bytes:2048, assets:['small']});
  m.move(id, 2, 4, 5);
  assert.deepEqual(m.stretches[2].items[0], {x:4, y:5, scale:0.5, layer:.48, layerId:'trail', offset:0, id, asset:'small'});
  m.undo();
  assert.equal(n, 3);
  assert.equal(m.stats(2).count, 0);
  assert.equal(m.stats(1).count, 1);
  assert.equal(m.stats(1).placements, 2);
  m.redo();
  m.move(id, 2, 10, 15, 1.75);
  assert.equal(m.stretches[2].items[0].scale, 1.75);
  m.remove(id);
  assert.equal(m.stats(2).count, 1);
  assert.equal(m.stats(2).placements, 0);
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
  assert.throws(() => m.assign(0, 'small'), /budget/);
  assert.equal(state, m.serialize());
  for (let i = 0; i < 256; i++) m.place(2,'small',0,0);
  assert.throws(() => m.place(2, 'small',0,0), /256/);
  assert.equal(m.stats(2).count, 1);
  assert.equal(m.stats(2).placements, 256);
  assert.equal(m.stats(2).bytes, 2048);
  m.undo();
  assert.equal(m.stats(2).placements, 255);
});
test('the unique asset cap allows another instance but rejects a new texture', () => {
  const names = Array.from({length:33},(_,i)=>({id:'tree-'+i,width:8,height:32}));
  const m = createModel(names, []);
  for (const a of names.slice(0,32)) m.place(0,a.id,100,20);
  m.place(0,names[0].id,200,20);
  assert.equal(m.stats(0).count,32);
  assert.equal(m.stats(0).placements,33);
  assert.throws(()=>m.place(0,names.at(-1).id,300,20),/32 distinct assets/);
  assert.equal(m.stats(0).placements,33);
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
  assert.throws(() => m.place(0, 'small', -1, 2));
  assert.throws(() => m.place(0, 'small', 5001, 2));
  assert.throws(() => m.annotate(1, {color:'#ffee22',points:[[100001,4]]}));
  assert.throws(() => m.annotate(1, {color:'#ffee22',points:[['3',NaN]]}));
  assert.throws(() => m.annotate(1, {color:'bogus',points:[[1,1]]}));
  assert.equal(saved, m.serialize());
});
test('owners can intermingle for one screen inside a five-screen stretch', () => {
  const m=setup();
  assert.deepEqual(m.layout,{width:5000,overlap:1000,stride:4000,center:2500});
  assert.equal(m.owner(-1200),0);
  assert.equal(m.owner(3999,1),0);
  assert.equal(m.owner(4000,1),1);
  assert.equal(m.owner(4000,0),0);
  assert.equal(m.owner(4499),0);
  assert.equal(m.owner(4500),1);
  assert.equal(m.owner(4999,0),0);
  assert.equal(m.owner(5000,0),1);
  assert.equal(m.owner(9000,1),2);
  assert.equal(m.owner(14000),2);
  assert.equal(m.owner(4020,2),0);
});
test('window loads both owners in an overlap and one neighbor at either end', () => {
  const m = setup();
  assert.deepEqual(m.window(0, 1000),{visible:[0],loaded:[0,1]});
  assert.deepEqual(m.window(3000, 4000),{visible:[0],loaded:[0,1]});
  assert.deepEqual(m.window(4000, 5000),{visible:[0,1],loaded:[0,1,2]});
  assert.deepEqual(m.window(5000, 6000),{visible:[1],loaded:[0,1,2]});
  assert.deepEqual(m.window(7500, 8500),{visible:[1,2],loaded:[0,1,2]});
  assert.deepEqual(m.window(9000, 10000),{visible:[2],loaded:[1,2]});
  assert.deepEqual(m.window(13000, 14000),{visible:[],loaded:[]});
  assert.deepEqual(m.window(-100, 0),{visible:[],loaded:[]});
  const doc = JSON.parse(m.serialize());
  doc.stretches = Array.from({length:10000}, (_, i) => ({id:String(i+1), box:[], items:[], strokes:[]}));
  m.restore(JSON.stringify(doc));
  assert.deepEqual(m.window(32004000,32005000), {visible:[8000,8001],loaded:[7999,8000,8001,8002]});
});
test('four golden aspens share a single texture across an overlap', () => {
  const art = JSON.parse(section('catalog'));
  const a = art.find(a=>a.id==='golden-aspen');
  const m = createModel(art, []);
  for(let i=0;i<4;i++) m.place(0,a.id,4100+150*i,210,1+i/4);
  const stats={count:1,placements:4,assets:[a.id],bytes:a.width*a.height*4};
  assert.deepEqual(m.stats(0),stats);
  m.place(1,a.id,700,180);
  assert.deepEqual(m.residentStats([0,1,0]),{...stats,placements:5});
  assert.deepEqual(m.residentStats([]),{count:0,placements:0,assets:[],bytes:0});
  assert.deepEqual(m.residentStats(m.window(4000,5000).loaded),{...stats,placements:5});
});
test('v1 migration preserves the center view of props, scenery and annotations', () => {
  const art=JSON.parse(section('catalog')), starter=JSON.parse(section('starter'));
  const m=createModel(art,starter), copy=createModel(art,[]);
  const doc={format:'trailglass',version:1,stretches:[{
    id:'002',items:starter.map((o,i)=>({...o,id:'item-'+(i+1)})),
    strokes:[{color:'#00bbcc',points:[[-500,2],[0,10],[1500,225]]}]
  }]};
  copy.restore(JSON.stringify(doc));
  const migrated=copy.stretches[0];
  assert.deepEqual(migrated.items,m.stretches[1].items);
  for(const [i,o] of migrated.items.entries()){
    const a=art.find(a=>a.id===o.asset);
    const factor=a.kind==='scenery'?1:1.98/(1.5+a.depth);
    assert(Math.abs((o.x-2500)*factor+500-starter[i].x)<1e-9);
  }
  assert.deepEqual(migrated.strokes[0].points,[[1500,2],[2000,10],[3500,225]]);
  const state=copy.serialize();
  assert.equal(JSON.parse(state).version,3);
  copy.restore(state);
  assert.equal(copy.serialize(),state);
  doc.stretches[0].items[0].x=1501;
  assert.throws(()=>copy.restore(JSON.stringify(doc)));
  doc.stretches[0].items[0].x=500;
  doc.stretches[0].strokes[0].points[0][0]=-501;
  assert.throws(()=>copy.restore(JSON.stringify(doc)));
  assert.equal(copy.serialize(),state);
  assert.equal(copy.place(0,'golden-aspen',5000,200),'item-'+(starter.length+1));
});

test('bundled starter and independent catalog', () => {
  const catalog = JSON.parse(section('catalog')), starter = JSON.parse(section('starter'));
  const m = createModel(catalog, starter);
  assert.equal(new Set(catalog.map(a=>a.id)).size, catalog.length);
  assert(catalog.length >= 14);
  for(const asset of catalog) {
    assert.match(asset.id,/^[A-Za-z0-9_-]{1,96}$/);
    assert.match(asset.src,/^data:image\/webp;base64,/);
    assert.match(asset.thumb,/^data:image\/webp;base64,/);
  }
  assert.deepEqual(m.stretches.map(s=>s.items.length),[0,starter.length,0]);
  assert(m.stats(1).bytes < m.limits.bytes);
  const before=m.stats(1).bytes;
  m.place(1,'wild-poppies',500,320);
  assert.equal(m.stats(1).bytes,before);
});

test('v2 preserves strokes and placements, deriving each stretch box from its own items', () => {
  const art = JSON.parse(section('catalog'));
  const m = createModel(art, []);
  const stroke = {color:'#f71717', points:[[1,100],[5,98],[9,101],[1,100]]};
  const tree = {asset:'golden-aspen',x:4950,y:200,scale:1.5};
  const doc = {format:'trailglass',version:2,stretches:[
    {id:'001',items:[],strokes:[]},
    {id:'002',items:[{...tree,id:'item-3'},{...tree,id:'item-7',x:4770}],strokes:[stroke,stroke]},
    {id:'003',items:[{id:'item-22',asset:'wild-poppies',x:10,y:105,scale:.5}],strokes:[stroke]}
  ]};
  m.restore(JSON.stringify(doc));
  assert.deepEqual(m.stretches.map(s=>s.box),[[],['golden-aspen'],['wild-poppies']]);
  const ids = new Set();
  for (const [i,s] of m.stretches.entries()) {
    assert.deepEqual(s.items.map(({layer,layerId,offset,...o})=>o),doc.stretches[i].items);
    for (const o of s.items) {
      assert.equal(o.layer,art.find(a=>a.id===o.asset).depth);
      assert.equal(o.layerId,s.layers.find(p=>p.depth===o.layer).id);
      assert.equal(o.offset,0);
    }
    assert.deepEqual(s.strokes.map(({points,color})=>({points,color})),doc.stretches[i].strokes);
    for(const d of s.strokes) {
      assert.equal(d.layer,.48);
      assert.equal(d.type,'note');
      assert(!ids.has(d.id));
      ids.add(d.id);
    }
  }
  const v3 = m.serialize();
  m.restore(v3);
  assert.equal(m.serialize(),v3);
  assert.equal(m.place(0,tree.asset,300,5),'item-23');
  assert(!ids.has(m.annotate(0,stroke)));
});

test('asset boxes persist independently of placements, share resident memory and undo atomically', () => {
  let changes=0;
  const m=setup(()=>changes++);
  assert.deepEqual(m.stretches.map(s=>s.box),[[],['small'],[]]);
  m.assign(0,'small');
  m.assign(0,'small');
  assert.equal(changes,1);
  assert.deepEqual(m.stats(0),{count:1,assets:['small'],placements:0,bytes:2048});
  assert.deepEqual(m.residentStats([0,1,2,1]),{count:1,assets:['small'],placements:1,bytes:2048});
  assert.throws(()=>m.unassign(1,'small'),/placements/);
  assert.throws(()=>m.assign(0,'bogus'),/missing/);
  assert.throws(()=>m.stretches[0].box.push('budget'));
  m.stats(0).assets.push('budget');
  assert.deepEqual(m.stretches[0].box,['small']);
  const initial=m.serialize();
  m.move('item-1',2,15,5);
  assert.deepEqual(m.stretches.map(s=>s.box),[['small'],['small'],['small']]);
  assert.deepEqual(m.stretches.map(s=>s.items.length),[0,0,1]);
  m.undo();
  assert.equal(m.serialize(),initial);
  m.redo();
  m.unassign(1,'small');
  assert.deepEqual(m.stretches[1].box,[]);
  m.undo();
  assert.deepEqual(m.stretches[1].box,['small']);
  m.redo();
  m.remove('item-1');
  const saved=m.serialize();
  m.restore(saved);
  assert.deepEqual(m.stretches.map(s=>s.box),[['small'],[],['small']]);
  assert.equal(m.residentStats([0,1,2]).placements,0);
  m.unassign(0,'small');
  m.assign(0,'budget');
  assert.throws(()=>m.assign(0,'small'),/budget/);
  assert.equal(m.stats(0).bytes,m.limits.bytes);
});

test('runtime registration validates and snapshots metadata without loading a stretch', () => {
  const m=setup();
  const custom={id:'silver_Oak-3',width:300,height:600,depth:1.42};
  assert(!m.available(custom.id));
  assert.equal(m.register(custom),custom.id);
  assert(m.available(custom.id));
  assert(!m.canUndo);
  assert.deepEqual(m.stretches.map(s=>s.box),[[],['small'],[]]);
  assert.throws(()=>m.register(custom),/already/);
  assert.throws(()=>m.register({...custom,id:'small'}),/already/);
  for (const id of ['','../../test','x.y','привет','name with spaces','x'.repeat(97),null]) {
    assert.throws(()=>m.register({...custom,id}),/ID/);
  }
  for(const patch of [{width:0},{height:-1},{height:.1},{height:8193},{width:Infinity},
    {width:'40'},{depth:0},{depth:201},{depth:NaN},{width:4096,height:4096}]) {
    assert.throws(()=>m.register({...custom,...patch,id:'bad'}));
    assert(!m.available('bad'));
  }
  const copy=setup();
  copy.register(custom);
  custom.width=5;
  custom.depth=8;
  m.place(0,custom.id,4,5);
  assert.equal(m.stretches[0].items[0].layer,1.42);
  assert.equal(m.stats(0).bytes,300*600*4);
  copy.restore(m.serialize());
  assert.equal(copy.serialize(),m.serialize());
  assert.throws(()=>setup().restore(m.serialize()),/missing/);
  for(let j=0;j<1000;j++)m.register({id:'extra-'+j,width:2,height:2});
  for(let j=0;j<32;j++)m.assign(2,'extra-'+j);
  assert.throws(()=>m.assign(2,'extra-33'),/32 distinct/);
  assert.equal(m.stats(2).placements,0);
  assert.equal(m.stats(2).bytes,32*2*2*4);
});

test('changing and transferring layers preserves scale, anchor and layer offset', () => {
  const m=setup();
  const id=m.place(0,'small',10,1,.5,160,-999);
  assert.deepEqual(m.stretches[0].items[0],{id,asset:'small',x:10,y:1,scale:.5,layer:160,offset:-999});
  m.move(id,0,10,1,undefined,.04);
  assert.equal(m.stretches[0].items[0].layer,.04);
  m.undo();
  assert.equal(m.stretches[0].items[0].layer,160);
  m.redo();
  m.move(id,0,10,1,undefined,undefined,10000);
  m.move(id,2,4120,15,1.7);
  assert.deepEqual(m.stretches[2].items[0],{id,asset:'small',x:4120,y:15,scale:1.7,layer:.04,offset:10000});
  const state=m.serialize();
  for(const bad of [null,NaN,'1',0,.039,200.001,Infinity]){
    assert.throws(()=>m.move(id,2,3,3,1,bad),/layer/);
    assert.throws(()=>m.place(0,'small',1,1,1,bad),/layer/);
    assert.throws(()=>m.annotate(0,{points:[[1,1]],color:'#001122',layer:bad}),/layer/);
  }
  for(const bad of [null,NaN,'9',-10001,10001,Infinity]) {
    assert.throws(()=>m.move(id,2,3,3,1,1,bad),/offset/);
    assert.throws(()=>m.place(0,'small',1,1,1,200,bad),/offset/);
  }
  assert.equal(m.serialize(),state);
  m.restore(state);
  assert.equal(m.serialize(),state);
});

test('notes and asset requests carry separate layers, stable IDs, bounds and camera context', () => {
  const m=setup();
  const note={color:'#f47211',points:[[-100000,-10000],[100000,10000]]};
  const first=m.annotate(0,note);
  const second=m.annotate(0,{...note,layer:160});
  const req={type:'asset',prompt:'Create a white water lily',layer:160,points:[[-45,2],[6001,-2],[0,1050]],
    color:'#f0aaaa',view:{cam:4450,cy:110,zoom:1.5,eye:[.2,1,-.65]}};
  const id=m.annotate(0,req);
  const saved=m.serialize();
  const expected={id,stretchId:'001',...req,bounds:{x:-45,y:-2,width:6046,height:1052}};
  assert.deepEqual(JSON.parse(saved).assetRequests,[expected]);
  req.view.eye[0]=9;
  req.points[0][0]=0;
  assert.equal(m.serialize(),saved);
  m.restore(saved);
  assert.equal(m.serialize(),saved);
  m.clearInk(0,160);
  assert.deepEqual(m.stretches[0].strokes.map(o=>o.id),[first,id]);
  m.clearInk(0);
  assert.deepEqual(m.stretches[0].strokes.map(o=>o.id),[id]);
  m.removeStroke(0,id);
  assert.deepEqual(JSON.parse(m.serialize()).assetRequests,[]);
  m.undo();
  assert.deepEqual(m.stretches[0].strokes.map(o=>o.id),[id]);
  const another=m.annotate(0,note);
  assert(![first,second,id].includes(another));
  const before=m.serialize();
  for(const patch of [{type:'other'},{prompt:''},{prompt:' '},{prompt:null},{prompt:'x'.repeat(2049)},
    {view:{}},{view:{...req.view,eye:[0,'50',2]}},{view:{...req.view,zoom:0}},
    {points:[[-100001,0]]},{points:[[0,10001]]}]){
    assert.throws(()=>m.annotate(1,{...req,...patch}));
  }
  assert.equal(m.serialize(),before);
});

test('fulfilling an asset request is a single undoable transaction including its texture budget', () => {
  const m=setup();
  const note={color:'#00ffaa',points:[[0,0]]};
  const id=m.annotate(0,{...note,layer:1.8,type:'asset',prompt:'Paint a tree'});
  const other=m.annotate(0,note);
  const before=m.serialize();
  assert.throws(()=>m.fulfill(0,other,'small',5,5),/request/);
  assert.throws(()=>m.fulfill(1,id,'small',5,5),/request/);
  assert.throws(()=>m.fulfill(0,id,'missing',5,5),/missing/);
  assert.equal(m.serialize(),before);
  m.assign(0,'budget');
  const full=m.serialize();
  assert.throws(()=>m.fulfill(0,id,'small',5,5),/budget/);
  assert.equal(m.serialize(),full);
  m.undo();
  const item=m.fulfill(0,id,'small',31,40,1.3,undefined,10);
  assert.deepEqual(m.stretches[0].box,['small']);
  assert.deepEqual(m.stretches[0].items,[{id:item,asset:'small',x:31,y:40,scale:1.3,layer:1.8,offset:10}]);
  assert.deepEqual(m.stretches[0].strokes.map(o=>o.id),[other]);
  const after=m.serialize();
  assert.deepEqual(JSON.parse(after).assetRequests,[]);
  m.undo();
  assert.equal(m.serialize(),before);
  m.redo();
  assert.equal(m.serialize(),after);
});

test('invalid v3 restores preserve the current project and history', () => {
  const m=setup();
  m.annotate(0,{color:'#5577aa',points:[[0,20]]});
  const state=m.serialize();
  for(const edit of [
    s=>{delete s[1].box;},s=>{s[1].box=[];},s=>s[1].box.push('small'),
    s=>s[1].box.push('budget'),s=>s[0].box.push('missing'),
    s=>{s[1].items[0].layer=300;},s=>{s[1].items[0].offset=Infinity;},
    s=>{s[1].strokes=s[0].strokes;},s=>{delete s[0].strokes[0].id;}
  ]){
    const doc=JSON.parse(state);
    edit(doc.stretches);
    assert.throws(()=>m.restore(JSON.stringify(doc)));
    assert.equal(m.serialize(),state);
    assert(m.canUndo);
  }
});

test('exported marks retire across all stretches in one undoable edit', () => {
  const m=setup(), note={points:[[0,1],[15,4]],color:'#ff444f'};
  m.annotate(0,note);
  m.annotate(1,{...note,layer:1.11});
  m.annotate(2,{...note,color:'#ffffff',layer:.12});
  const id=m.annotate(1,{...note,type:'asset',prompt:'Add a mossy rock',layer:.71});
  const snapshot=m.stretches, file=m.serialize();
  assert.equal(JSON.parse(file).stretches.flatMap(s=>s.strokes).length,4);
  assert.equal(m.finishHandoff(snapshot),4);
  const clean=m.serialize();
  assert.equal(m.stretches.flatMap(s=>s.strokes).length,1);
  assert.equal(m.stretches[1].strokes[0].exported,true);
  assert.equal(m.finishHandoff(snapshot),0);
  m.undo();
  assert.equal(m.serialize(),file);
  m.redo();
  assert.equal(m.serialize(),clean);
  m.restore(clean);
  assert.equal(m.finishHandoff(m.stretches),0);
  assert.equal(m.canUndo,false);
  m.fulfill(1,id,'small',200,100);
  assert.equal(m.stretches[1].items.at(-1).layer,.71);
  assert.equal(m.stretches[1].strokes.length,0);
});

test('a late export retains intervening edits and cannot clear another level with reused IDs', () => {
  const m=setup(), note={points:[[75,3],[49,15]],color:'#ffffff'};
  m.annotate(1,note);
  const snapshot=m.stretches;
  const fresh=m.annotate(1,note);
  const item=m.place(1,'small',145,24);
  assert.equal(m.finishHandoff(snapshot),1);
  assert.deepEqual(m.stretches[1].strokes.map(s=>s.id),[fresh]);
  assert.equal(m.stretches[1].items.at(-1).id,item);
  const after=m.stretches, draft=m.serialize();
  m.restore(draft);
  assert.equal(m.finishHandoff(after),0);
  assert.equal(m.serialize(),draft);
});

test('raised details have stereo relief without a separate scroll speed, box slot or placement', () => {
  const src=page.slice(page.indexOf('function projectAssetPart('),page.indexOf('function layerLabel('));
  const project=Function('clamp',src+'\nreturn projectAssetPart')((v,lo,hi)=>Math.max(lo,Math.min(hi,v)));
  const body={rect:[0,0,1,1],uv:[0,0,.8,1]};
  const step={rect:[.4,.25,.2,.6],uv:[.8,0,.2,1],raise:.03};
  const m=createModel([{id:'tree',width:256,height:512,parts:[body,step]}],[]);
  const id=m.place(0,'tree',600,200,1,.93), tree=m.stretches[0].items[0];
  assert.equal(m.stats(0).count,1);
  assert.equal(m.stats(0).placements,1);
  assert.equal(m.stats(0).bytes,256*512*4);
  for(const x of [0,250,500,800]){
    const b={x,y:10,w:100,h:400};
    const trunk=project(tree,b,body,[0,0,0],0);
    const detail=project(tree,b,step,[0,0,0],0);
    assert.deepEqual(trunk.b,b);
    assert.deepEqual(detail.b,{x:x+40,y:110,w:20,h:240});
    assert(Math.abs(detail.depth-.90)<1e-8);
    const left=project(tree,b,step,[-.032,0,0],0);
    const right=project(tree,b,step,[.032,0,0],0);
    assert(left.b.x>detail.b.x && right.b.x<detail.b.x);
  }
  m.move(id,1,400,230,2,.48);
  const moved=m.stretches[1].items[0];
  assert.equal(moved.id,id);
  assert.equal(moved.layer,.48);
  assert.equal(project(moved,{x:10,y:30,w:200,h:800},step,[0,0,0],0).depth,.42);
  assert.equal(m.residentStats([0,1]).count,1);
  m.remove(id);
  assert.equal(m.residentStats([0,1]).placements,0);
});

test('presets are sorted far to near, editable per stretch and inherited by blank stretches', () => {
  const m=setup();
  const sorted=list=>list.every((p,i)=>!i||list[i-1].depth>p.depth);
  assert(sorted(m.defaultLayers));
  assert(Object.isFrozen(m.defaultLayers)&&m.defaultLayers.every(Object.isFrozen));
  assert.equal(m.defaultLayers[0].id,'sky');
  assert.equal(m.defaultLayers.at(-1).id,'near-edge');
  m.editLayer(2,'trail',' Boardwalk ',.055);
  const id=m.addLayer(2,'Distant fog',190.25);
  const presets=m.stretches[2].layers;
  assert.deepEqual(presets.at(-1),{name:'Boardwalk',depth:.055,id:'trail'});
  assert.deepEqual(presets[0],{name:'Distant fog',depth:190.25,id});
  assert(sorted(presets));
  for(const i of [0,1])assert.deepEqual(m.stretches[i].layers,m.defaultLayers);
  m.place(2,'small',110,245);
  m.annotate(2,{points:[[110,245]],color:'#123456'});
  const before=m.serialize(), next=m.appendStretch();
  assert.equal(next,3);
  assert.deepEqual(m.stretches[next],{id:'004',items:[],strokes:[],box:[],layers:presets});
  const after=m.serialize();
  m.undo();
  assert.equal(m.serialize(),before);
  m.redo();
  assert.equal(m.serialize(),after);
  m.editLayer(3,id,'Closer fog',.35);
  m.editLayer(2,'trail','Sandy trail',.51);
  assert.equal(m.stretches[2].layers[0].name,'Distant fog');
  assert.equal(m.stretches[3].layers.at(-1).name,'Boardwalk');
  const file=m.serialize();
  m.restore(file);
  assert.equal(m.serialize(),file);
  assert.notEqual(m.addLayer(3,'Mist',.37),id);
  for(let n=1;n<=25;n++)m.addLayer(3,'Cliffs '+n,n+5);
  assert(sorted(m.stretches[3].layers));
  assert.equal(m.stretches[3].layers.length,m.defaultLayers.length+27);
});

test('named distance edits move linked instances atomically without redefining free depths', () => {
  let count=0;
  const m=setup(()=>count++);
  const free=m.place(1,'small',200,210,1,.48);
  const linked=m.place(1,'small',300,220,1.5,.48,7,'trail');
  const before=m.serialize(), initialChanges=count;
  const remap=(o,z)=>({offset:o.offset+z,y:o.y-3});
  m.editLayer(1,'trail','Ground',.6123,remap);
  const after=m.serialize();
  assert.equal(count,initialChanges+1);
  const [a,b,c]=m.stretches[1].items;
  assert.equal(a.layer,.6123);
  assert.equal(a.layerId,'trail');
  assert.equal(a.offset,.6123);
  assert.equal(a.y,222);
  assert.equal(b.id,free);
  assert.equal(b.layer,.48);
  assert.equal(b.layerId,undefined);
  assert.equal(c.id,linked);
  assert.equal(c.scale,1.5);
  assert.equal(c.layer,.6123);
  assert.equal(c.y,217);
  assert.equal(c.offset,7+.6123);
  m.undo(); assert.equal(m.serialize(),before);
  m.redo(); assert.equal(m.serialize(),after);
  m.editLayer(1,'trail','Clearing',.6123,()=>assert.fail('renaming must not remap'));
  m.place(1,'small',100,100);
  assert.equal(m.stretches[1].items.at(-1).layer,.6123);
  assert.equal(m.stretches[1].items.at(-1).layerId,'trail');
  m.move(linked,1,c.x,c.y,c.scale,c.layer,c.offset,null);
  assert.equal(m.stretches[1].items[2].layerId,undefined);
  const file=m.serialize();
  m.restore(file);
  m.editLayer(1,'trail','Dry trail',.45);
  assert.deepEqual(m.stretches[1].items.map(o=>o.layer),[.45,.48,.6123,.45]);
});

test('free distances survive legacy migration, transfer and save without rounding or accidental links', () => {
  const m=setup(), doc=JSON.parse(m.serialize());
  for(const s of doc.stretches)delete s.layers;
  const a=doc.stretches[1].items[0];
  delete a.layerId;
  const z=.4800234;
  doc.stretches[1].items.push({...a,id:'other',layer:z});
  m.restore(JSON.stringify(doc));
  assert.equal(m.stretches[1].items[0].layerId,'trail');
  assert.equal(m.stretches[1].items[1].layerId,undefined);
  const extra=m.addLayer(1,'Private',z);
  const file=m.serialize();m.restore(file);
  m.editLayer(1,extra,'Private',19);
  assert.equal(m.stretches[1].items[1].layer,z);
  m.move(a.id,2,170,150);
  assert.equal(m.stretches[2].items[0].layerId,'trail');
  m.editLayer(0,'trail','Valley floor',.44);
  m.move(a.id,0,4400,150);
  assert.equal(m.stretches[0].items[0].layerId,undefined);
  assert.equal(m.stretches[0].items[0].layer,.48);
  m.move(a.id,0,4400,150,1,.44,0,'trail');
  assert.equal(m.stretches[0].items[0].layerId,'trail');
  m.move(a.id,0,4400,150,1,.44001);
  assert.equal(m.stretches[0].items[0].layerId,undefined);
  assert.equal(m.stretches[0].items[0].layer,.44001);
});

test('bad layer data and failed batch remapping leave the level and history untouched', () => {
  const m=setup();
  m.place(1,'small',450,222);
  const state=m.serialize();
  for(const name of ['',' ',' SKY ','sky','Long'.repeat(11),null,15,'top\nbottom']){
    assert.throws(()=>m.addLayer(1,name,99));
  }
  for(const depth of [NaN,Infinity,null,'1',0,.0399,200.0001,.48]){
    assert.throws(()=>m.addLayer(1,'Unique',depth));
  }
  assert.throws(()=>m.editLayer(1,'missing','Unique',99));
  assert.throws(()=>m.editLayer(1,'sky','Sky',.48));
  assert.throws(()=>m.editLayer(1,'trail','Ground',.75,o=>({y:o.y,offset:o.x===450?Infinity:1})));
  assert.throws(()=>m.move('item-1',1,33,33,1,.46,0,'trail'));
  assert.throws(()=>m.place(1,'small',44,44,1,.48,0,'missing'));
  for(const bad of [
    s=>{s.layers=null;},s=>s.layers.push(null),s=>{s.layers[0].name='';},
    s=>{s.layers[0].name='TRAIL';},s=>{s.layers[0].id='trail';},
    s=>{s.layers[0].depth=.48;},s=>{s.layers[0].depth=201;},
    s=>{s.items[0].layerId='sky';},s=>{s.items[0].layerId='unknown';}
  ]){
    const doc=JSON.parse(state);
    bad(doc.stretches[1]);
    assert.throws(()=>m.restore(JSON.stringify(doc)));
    assert.equal(m.serialize(),state);
  }
  m.undo();
  assert.equal(m.stretches[1].items.length,1);
  assert.equal(m.canUndo,false);
});
