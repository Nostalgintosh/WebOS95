const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function worker(tabs = []) {
  const listeners = {};
  const event = key => ({ addListener: fn => { listeners[key] = fn; } });
  const chrome = {
    windows: { onCreated: event("created"), onRemoved: event("removed") },
    tabs: {
      onCreated: event("tab"),
      query: async q => tabs.filter(t => q.active ? t.active : t.windowId === q.windowId)
    },
    runtime: { onStartup: event("start"), onInstalled: event("install"), onMessage: event("message") }
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../startup.js"),"utf8"), {
    chrome, setTimeout: fn => { listeners.expire = fn; }
  });
  listeners.claim = (id, windowId = 1) => new Promise(resolve =>
    listeners.message("opening", {tab:{id,windowId,active:true}}, resolve));
  return listeners;
}

test("two windows can each claim once, even with simultaneous requests", async () => {
  const w = worker();
  for (const id of [1,2]) {
    w.created({id,type:"normal"});
    w.tab({id:id*10,windowId:id});
    w.tab({id:id*10+1,windowId:id});
    assert.equal(await w.claim(id*10+1,id),false);
    assert.deepEqual(await Promise.all([w.claim(id*10,id),w.claim(id*10,id)]),[true,false]);
  }
});

test("an external first tab cannot pass the intro to a later tab", async () => {
  const w = worker([{id:20,windowId:1,active:true}]);
  w.start();
  assert.equal(await w.claim(21),false);
  w.expire();
  assert.equal(await w.claim(20),false);
});

test("cold restore honors the active launch tab and ignores private windows", async () => {
  const w = worker([{id:1,windowId:1,active:false},{id:2,windowId:1,active:true},
    {id:3,windowId:2,active:true,incognito:true}]);
  w.install();
  assert.equal(await w.claim(1),false);
  assert.equal(await w.claim(2),true);
  assert.equal(await w.claim(3,2),false);
  w.removed(1);
  assert.equal(await w.claim(2),false);
});

test("install updates and a later tab racing the first query never start an intro",async()=>{
  const w=worker([{id:20,windowId:1,active:true}]);
  w.install({reason:"update"});
  assert.equal(await w.claim(20),false);
  w.created({id:1,type:"normal"});
  w.tab({id:21,windowId:1,index:1});
  assert.equal(await w.claim(21),false);
});
