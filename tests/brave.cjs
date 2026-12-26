// Optional smoke test. Provide playwright-core externally. Never reuse a profile.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
(async()=>{
  const ctx=await chromium.launchPersistentContext("",{
    executablePath:process.env.BRAVE_PATH || "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    headless:false,viewport:{width:1260,height:810},
    args:["--headless=new","--mute-audio","--no-first-run","--no-default-browser-check",
      "--disable-extensions-except="+root,"--load-extension="+root]
  });
  try{
    ctx.setDefaultTimeout(6000);
    const errors=[];
    async function tab(){
      const page=await ctx.newPage();
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto("chrome://newtab/");
      await page.waitForSelector("#icons .icon");
      return page;
    }
    const first=await tab(),p=await tab();
    const saved=()=>p.evaluate(async()=> (await chrome.storage.local.get("minios.state.v2"))["minios.state.v2"]);
    async function waitForState(predicate){
      for(let n=0;n<60;n++){
        if(predicate(await saved()))return;
        await p.waitForTimeout(80);
      }
      throw Error("Timed out waiting for storage. "+await first.locator(".storage-notice").allTextContents());
    }
    await first.click("#today-note");
    await first.fill("textarea.note","from tab one");
    await waitForState(state=>state.notes.welcome==="from tab one");
    await p.uncheck("#today-start");
    await waitForState(state=>!state.showToday);
    assert.equal((await saved()).notes.welcome,"from tab one");
    await p.click("#today-note");
    await p.fill("textarea.note","from tab two");
    await p.locator(".storage-notice").waitFor();
    assert(Object.values((await saved()).notes).includes("from tab one"));
    await p.click(".storage-notice");
    await p.fill("textarea.note","before reload");
    await p.reload();
    await p.waitForSelector("#icons .icon");
    assert.equal((await saved()).notes.welcome,"before reload");
    console.log("Cross-tab settings, conflicting note recovery and immediate reload passed");
    const key=k=>p.keyboard.press(k);
    const close=()=>p.locator("#desktop .win:not(.blur) [title=Close]").click();
    await p.focus("#start");await key("Enter");await key("ArrowDown");await key("ArrowRight");
    assert.equal(await p.evaluate(()=>document.activeElement.closest(".submenu")!==null),true);
    await key("End");await key("Home");await key("Enter");
    await p.waitForSelector(".cmd");
    async function command(text){await p.keyboard.type(text);await key("Enter");}
    await command("shell coto");
    await p.keyboard.type("li");await key("Home");await key("End");await key("ArrowRight");
    assert.equal(await p.locator(".cmd").textContent(),"list");
    await key("Control+c");
    for(const os of ["win95","macos9","oscoto"]){
      await command("theme "+os);
      await p.waitForSelector('html[data-os="'+os+'"]');
      await p.locator("#desktop .win:not(.blur) [title=Maximize]").click();
      await p.setViewportSize({width:630,height:450});
      await p.locator("#desktop .win:not(.blur) [title=Maximize]").click();
      await p.waitForTimeout(250);
      const box=await p.locator("#desktop .win:not(.blur)").boundingBox();
      assert(box.x>=0 && box.y>=0 && box.x+box.width<=631 && box.y+box.height<=451,JSON.stringify(box));
      await p.setViewportSize({width:1260,height:810});
      await p.locator(".cmd").focus();
    }
    console.log("Keyboard launcher, End/Right completion and restore sizing in all themes passed");
    await close();
    await p.locator('#icons [aria-label="Mini Navigator"]').dblclick();
    const click=name=>p.locator(".mini-nav").getByRole("button",{name,exact:true}).click();
    await click("Ask Clippy for a browsing tip");
    await p.click('[aria-label="Workspace 2"]');
    assert(!await p.locator(".mn-tip").isVisible());
    await p.locator('#icons [aria-label="Mini Navigator"]').dblclick();
    assert(await p.locator(".mini-nav").isVisible());
    assert(!await p.locator(".mn-tip").isVisible());
    let lookups=0;
    await p.route("https://archive.org/wayback/**",route=>{
      lookups++;
      return route.fulfill({json:{archived_snapshots:{closest:{available:true,status:"200",
        timestamp:"20000125153750",url:"https://web.archive.org/web/20000125153750/http://www.mozilla.org/"}}}});
    });
    await p.route("https://web.archive.org/**",route=>route.fulfill({body:"Preview"}));
    await p.getByLabel("Location",{exact:true}).fill("www.mozilla.org");
    const date=p.locator(".mn-time input");
    await date.fill("1999-12-31T23:59:40");await click("Find capture");
    await p.locator(".mn-page iframe").waitFor();
    await click("Home");await click("◀ Back");
    assert.match(await p.innerText(".mn-report"),/1999-12-31 23:59:40 UTC.*2000-01-25 15:37:50 UTC/);
    assert.equal(lookups,1);
    await date.fill("1997-01-01T00:00:00");
    assert(await p.getByText("Open in Brave ↗").isEnabled());
    assert.match(await p.innerText(".mn-report"),/Selected 1997-01-01 00:00:00 UTC/);
    await p.evaluate(()=>{window.open=url=>{window.testTarget=url;};});
    await click("Open in Brave ↗");
    assert.match(await p.evaluate(()=>window.testTarget),/web\/19970101000000\/https:\/\/www.mozilla.org\//);
    assert.equal(lookups,1);
    await p.route("https://archive.org/wayback/**",route=>route.fulfill({json:{archived_snapshots:{}}}));
    await click("Find capture");
    await p.getByText("No snapshot found",{exact:true}).waitFor();
    await p.unroute("https://archive.org/wayback/**");
    await ctx.setOffline(true);
    await click("Reload");
    await p.getByText("Offline",{exact:true}).waitFor();
    assert.match(await p.locator(".mn-library a").getAttribute("href"),/19970101000000/);
    await ctx.setOffline(false);
    assert.deepEqual(errors,[]);
    console.log("Workspace visibility and archived Back without another lookup passed");
  }finally{await ctx.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
