const {test}=require("node:test");
const assert=require("node:assert/strict");
const {buildSync}=require("esbuild");
const {runInNewContext}=require("node:vm");
const source=buildSync({entryPoints:[require.resolve("../src/wayback.ts")],bundle:true,format:"cjs",write:false}).outputFiles[0].text;
const api=(fetch)=>{
  const module={exports:{}};
  runInNewContext(source,{module,URL,URLSearchParams,fetch});
  return module.exports;
};
const {archiveAddress,utcStamp,waybackLink,gallery}=api();
test("archive targets are public web names without credentials or query strings",()=>{
  for(const url of ["localhost","http://localhost:8000","http://192.168.1.1/","https://[::1]/",
    "http://0x7f000001","app.lan","s.home.arpa","internal.company.com","portal.local","host.invalid",
    "http://user:password@www.mozilla.org","chrome://newtab","file:///tmp","https://mozilla.org/?private=value"])
    assert.throws(()=>archiveAddress(url),url);
  assert.equal(archiveAddress("www.mozilla.org#fragment"),"https://www.mozilla.org/");
});
test("timestamps use UTC seconds and all curated replay links are HTTPS",()=>{
  assert.equal(utcStamp("1999-12-31T23:59:40"),"19991231235940");
  assert.equal(utcStamp("2000-02-29T12:34"),"20000229123400");
  assert.throws(()=>utcStamp("1999-02-29T23:59:40"));
  assert.throws(()=>utcStamp(""));
  for(const [,url,ts] of gallery) assert.equal(waybackLink(url,ts),"https://web.archive.org/web/"+ts+"/"+url);
});
test("closest capture is distinct from the requested date",async()=>{
  const {closestCapture}=api(async (address,opts)=>{
    assert.equal(new URL(address).searchParams.get("timestamp"),"19991231235940");
    assert.equal(opts.credentials,"omit");
    assert.equal(opts.referrerPolicy,"no-referrer");
    return {ok:true,json:async()=>({archived_snapshots:{closest:{available:true,status:"200",
      timestamp:"20000125153750",url:"http://web.archive.org/web/20000125153750/http://www.mozilla.org:80/?"}}})};
  });
  const result=await closestCapture("www.mozilla.org","19991231235940");
  assert.equal(result.actual,"20000125153750");
  assert.equal(result.href,"https://web.archive.org/web/20000125153750/http://www.mozilla.org/");
});
test("no result, service errors and invalid replies stay distinct",async()=>{
  const request=body=>api(async()=>({ok:true,json:async()=>body})).closestCapture("www.mozilla.org","19991231235940");
  assert.equal(await request({archived_snapshots:{}}),null);
  await assert.rejects(request({archived_snapshots:{},error:{code:"timeout"}}),/timed out/);
  await assert.rejects(request({}),/Unexpected/);
  await assert.rejects(request({archived_snapshots:{closest:{available:true,status:"200",timestamp:"20000125153750",url:"https://www.mozilla.org/"}}}),/Unexpected/);
});

test("invalid timestamp requests fail before sending an address",async()=>{
  let sent=false;
  const archive=api(()=>{sent=true;});
  for(const stamp of ["","19990229000000","20000101006100","29991231235959"]){
    assert.throws(()=>archive.waybackLink("mozilla.org",stamp));
    await assert.rejects(archive.closestCapture("mozilla.org",stamp));
  }
  assert.equal(sent,false);
});
