const {test}=require("node:test");
const assert=require("node:assert/strict");
const {webcrypto}=require("node:crypto");
const {runInNewContext}=require("node:vm");
const fs=require("node:fs");
function desktop(){
  const data={};
  const local={
    async get(){return structuredClone(data);},
    async set(changes){Object.assign(data,structuredClone(changes));},
    async remove(k){delete data[k];}
  };
  const event={addListener(){}};
  const url="chrome-extension://test/index.html";
  let receive;
  const chrome={
    runtime:{getURL:()=>url,onStartup:event,onInstalled:event,onMessage:{addListener(fn){receive=fn;}}},
    windows:{onCreated:event,onRemoved:event},tabs:{onCreated:event},storage:{local}
  };
  runInNewContext(fs.readFileSync(require.resolve("../startup.js"),"utf8"),{chrome,crypto:webcrypto});
  const send=message=>new Promise(resolve=>receive(structuredClone({type:"desktop",...message}),{url},resolve));
  const load=async id=>(await send({action:"load",defaults:{
    fs:{id,type:"folder",name:"root",children:[]},notes:{welcome:"original"},
    npp:{text:"sample"},coto:{source:"one",captures:[]},showToday:true,appearance:"win95"
  }})).state;
  const save=(base,edit,generation=0)=>send({action:"save",generation,base,edit});
  return {load,save,send};
}
test("concurrent initialization and interleaved saves preserve separate edits",async()=>{
  const {load,save}=desktop();
  const [a,b]=await Promise.all([load("a"),load("b")]);
  assert.equal(a.fs.id,b.fs.id);
  const first=structuredClone(a),second=structuredClone(b);
  first.notes.welcome="saved";
  first.fs.children.push({id:"docs",type:"folder",name:"Docs",children:[]});
  second.fs.children.push({id:"web",type:"folder",name:"Web",children:[]});
  second.showToday=false;
  await Promise.all([save(a,first),save(b,second)]);
  const current=await load("c");
  assert.equal(current.notes.welcome,"saved");
  assert.equal(current.showToday,false);
  assert.equal(current.fs.children.map(item=>item.id).join(","),"docs,web");
  await save(first,{...first,appearance:"macos9"});
  assert.equal((await load("d")).showToday,false);
});
test("conflicting note, Coto source and editor text remain recoverable",async()=>{
  const {load,save}=desktop();
  const base=await load("a");
  const edit=value=>({...base,notes:{welcome:"note "+value},npp:{text:"editor "+value},coto:{...base.coto,source:"source "+value}});
  await save(base,edit("A"));
  const reply=await save(base,edit("B"));
  assert.deepEqual(Object.values(reply.recovered).sort(),["editor A","note A","source A"]);
  const state=await load("b");
  assert.equal(state.notes.welcome,"note B");
  assert.equal(Object.keys(state.notes).length,4);
});
test("invalid trees and writes from before a reset cannot replace the desktop",async()=>{
  const {load,save,send}=desktop();
  const base=await load("a");
  const invalid=structuredClone(base);
  invalid.fs.children.push(structuredClone(base.fs));
  assert.match((await save(base,invalid)).error,/duplicate/);
  assert.equal((await load("b")).fs.children.length,0);
  await send({action:"clear"});
  const fresh=await load("fresh");
  assert.match((await save(base,{...base,showToday:false})).error,/reset/);
  assert.equal((await load("c")).showToday,true);
  await save(fresh,{...fresh,showToday:false},1);
  assert.equal((await load("d")).showToday,false);
});
