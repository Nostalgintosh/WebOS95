import { navigatorHelp } from "./navigatorHelp";
import { el } from "./dom";
import type { FolderNode } from "./types";
import { webAddress,archiveAddress,utcStamp,isoTime,waybackLink,closestCapture,gallery } from "./wayback";

type Visit={url:string;stamp?:string};
type Page=Visit|{folder:FolderNode}|{shelf:"History"|"Favorites"};
const storageKey="minios.navigator.v1";
type Library={History:Visit[];Favorites:Visit[]};
const empty=():Library=>({History:[],Favorites:[]});
export function clearNavigator(){try{localStorage.removeItem(storageKey);}catch{}}
function library():Library{
  try{
    const data=JSON.parse(localStorage.getItem(storageKey)||"null");
    if(Array.isArray(data?.History)&&Array.isArray(data?.Favorites)) return data;
  }catch{}
  return empty();
}
const same=(a:Visit,b:Visit)=>a.url===b.url && a.stamp===b.stamp;
const when=(stamp:string)=>isoTime(stamp).replace("T"," ")+" UTC";
function button(label:string,action:()=>void){
  const b=el("button",null,label);
  b.type="button"; b.onclick=action; return b;
}

export function mountNavigator(body:HTMLElement,root:()=>FolderNode,folderIcon:string){
  const nav=el("div","mini-nav");
  const toolbar=el("div","mn-tools");
  const globe=el("img","mn-globe"); globe.src="assets/navigator.svg"; globe.alt="Mini Navigator";
  const back=button("◀ Back",()=>step(-1)),forward=button("Forward ▶",()=>step(1));
  const reload=button("Reload",()=>render(true));
  const home=button("Home",()=>push({folder:root()}));
  const star=button("☆ Save",toggleFavorite);
  star.title="Toggle local favorite for the current page";
  const outside=button("Open in Brave ↗",()=>{
    try{
      const href=destination || webAddress(locationBox.value);
      window.open(href,"_blank","noopener,noreferrer");
    }catch(e){message(e.message);}
  });
  toolbar.append(back,forward,reload,home,star,
    button("Favorites",()=>push({shelf:"Favorites"})),
    button("History",()=>push({shelf:"History"})),globe);
  const address=el("form","mn-row");
  const locationBox=el("input"); locationBox.type="text"; locationBox.autocomplete="off";
  locationBox.spellcheck=false;locationBox.placeholder="Enter a public web address";
  locationBox.setAttribute("aria-label","Location");
  const live=button("Go live",()=>visit(locationBox.value));
  address.append(el("b",null,"Location"),locationBox,live,outside);
  address.onsubmit=e=>{e.preventDefault();visit(locationBox.value);};
  function changeAddress(){
    const page=stack[index];
    if("url" in page && page.stamp){
      cancel();help.dismiss();destination="";outside.disabled=true;star.disabled=true;
      pane.replaceChildren();message("No new request sent.");
      try{
        const stamp=utcStamp(date.value);
        destination=waybackLink(locationBox.value,stamp);
        outside.disabled=false;
        report.textContent="Selected "+when(stamp)+" · Open in Brave goes directly to Wayback. Choose Find capture to verify.";
      }catch(error){report.textContent=error.message;}
      return;
    }

    destination="";star.disabled=true;outside.disabled=!locationBox.value.trim();
  };
  locationBox.oninput=changeAddress;
  const timebar=el("div","mn-row mn-time");
  const date=el("input"); date.type="datetime-local"; date.step="1";
  date.value="1997-01-01T00:00:00";date.setAttribute("aria-label","Archive date and time UTC");
  date.oninput=()=>{if("stamp" in stack[index])changeAddress();};
  timebar.append(el("b",null,"Wayback · UTC"),date,button("Find capture",()=>visit(locationBox.value,date.value)),
    el("small",null,"Sends this public address and time to Internet Archive."));
  const report=el("div","mn-report"); report.setAttribute("role","status");
  const pane=el("div","mn-page in");
  const status=el("div","mn-status");
  const note=el("span"),privacy=el("span",null,"Local history");
  status.append(note,privacy);
  const help=navigatorHelp(status,()=>{
    const page=stack[index];
    return "url" in page && !!page.stamp;
  });
  nav.append(toolbar,address,timebar,report,pane,status);body.append(nav);

  // Retain a verified result for Back/Forward only. Returning to an
  // archive entry never sends another availability query or embeds a URL
  // taken from local storage.
  const results=new WeakMap<Visit,{actual:string;href:string}>();
  let stack:Page[]=[{folder:root()}],index=0,destination="",revision=0;
  let controller:AbortController, timer:number,previewTimer:number;
  function cancel(){
    revision++;controller?.abort();clearTimeout(timer);clearTimeout(previewTimer);
    globe.classList.remove("busy");
  }
  function message(text:string){note.textContent=text;}
  function save(data:Library){
    try{localStorage.setItem(storageKey,JSON.stringify(data));return true;}
    catch{privacy.textContent="Storage unavailable";return false;}
  }
  function favoriteLabel(){
    const page=stack[index];star.disabled=!("url" in page);
    star.textContent=!star.disabled && library().Favorites.some(f=>same(f,page as Visit))?"★ Saved":"☆ Save";
  }
  function toggleFavorite(){
    const page=stack[index];if(!("url" in page)) return;
    const data=library(),found=data.Favorites.some(f=>same(f,page));
    data.Favorites=found?data.Favorites.filter(f=>!same(f,page)):[page,...data.Favorites];
    if(save(data)) favoriteLabel();
  }
  function step(delta:number){
    if(!stack[index+delta])return;
    index+=delta;void render(false);
  }
  function push(page:Page){
    stack=stack.slice(0,index+1);index=stack.push(page)-1;
    if("url" in page){
      const data=library();
      data.History=[page,...data.History.filter(h=>!same(h,page))].slice(0,100);
      save(data);
    }
    void render(true);
  }
  function visit(raw:string,selected?:string){
    try{
      push(selected===undefined?{url:webAddress(raw)}:{url:archiveAddress(raw),stamp:utcStamp(selected)});
    }catch(e){message(e.message);}
  }
  function preview(href:string,id:number){
    const frame=el("iframe");
    message("Loading isolated preview… If blocked, use Open in Brave.");
    frame.title="Isolated website preview"; frame.setAttribute("sandbox","");
    frame.referrerPolicy="no-referrer";
    globe.classList.add("busy");
    const finish=()=>{
      if(revision!==id) return;
      globe.classList.remove("busy");
      message("Isolated preview · If blank or blocked, use Open in Brave.");
    };
    frame.onload=finish;frame.onerror=finish;
    previewTimer=window.setTimeout(finish,10000);
    frame.src=href;pane.replaceChildren(frame);
  }
  function showFolder(folder:FolderNode){
    const banner=el("div","mn-banner");
    const logo=globe.cloneNode() as HTMLImageElement;
    banner.append(logo,el("strong",null,"Mini Navigator"),el("span",null,"HOME"));
    const content=el("div","mn-content");
    const folders=el("section");
    folders.append(el("h3",null,folder===root()?"My MiniOS folders":folder.name));
    const grid=el("div","mn-grid");
    for(const n of folder.children){
      const b=button(n.name,()=>n.type==="folder"?push({folder:n}):visit(n.url));
      const icon=el("img");icon.src=n.type==="folder"?folderIcon:"assets/navigator.svg";icon.alt="";
      b.prepend(icon);grid.append(b);
    }
    if(!folder.children.length)grid.append("Empty folder");
    folders.append(grid);
    if(folder===root()){
      const first=button("Explore the WWW Virtual Library",()=>visit("https://www.vlib.org/"));
      first.title="Live · Web directory";
      folders.append(el("h3","mn-feature","On the Web"),first);
    }
    const museum=el("section","mn-museum");
    museum.append(el("h3",null,"Browser time machine"),el("p",null,"Choose a saved Wayback date. This desktop simulates a browser. The captures come from Internet Archive."));
    for(const [name,url,stamp] of gallery){
      const entry=button(name,()=>visit(url,isoTime(stamp)));
      entry.prepend(el("b",null,stamp.slice(0,4)));
      const direct=el("a",null,"Brave ↗");
      direct.href=waybackLink(url,stamp);direct.title="Open "+when(stamp)+" in Wayback";
      direct.target="_blank";direct.rel="noopener noreferrer";
      const row=el("div","mn-era");row.append(entry,direct);museum.append(row);
    }
    content.append(folders,museum);pane.append(banner,content);
  }
  async function render(request:boolean){
    cancel();const id=revision;help.dismiss();
    const page=stack[index];
    back.disabled=index===0;forward.disabled=index===stack.length-1;
    destination="";locationBox.value="";outside.disabled=true;favoriteLabel();
    report.textContent="";pane.replaceChildren();pane.scrollTop=0;
    message("Ready");
    if("folder" in page){showFolder(page.folder);return;}
    if("shelf" in page){
      const shelf=el("section","mn-library");pane.append(shelf);
      shelf.append(el("h3",null,page.shelf+" · This browser only"));
      const rows=library()[page.shelf];
      if(!rows.length) shelf.append("Nothing saved yet.");
      for(const row of rows){
        const line=el("div");
        line.append(button((row.stamp?"Wayback · "+when(row.stamp):"Live")+" — "+row.url,
          ()=>visit(row.url,row.stamp?isoTime(row.stamp):undefined)),
          button("Remove",()=>{
            const data=library();data[page.shelf]=data[page.shelf].filter(f=>!same(f,row));
            if(save(data)) void render(false);
          }));
        shelf.append(line);
      }
      return;
    }
    locationBox.value=page.url;outside.disabled=false;
    if(!page.stamp){
      destination=page.url;report.textContent="Live · "+new URL(page.url).host;
      preview(destination,id);return;
    }
    date.value=isoTime(page.stamp);
    destination=waybackLink(page.url,page.stamp);
    const requested="Requested "+when(page.stamp);
    const fallback=(reason:string)=>{
      report.textContent=requested+"  ·  "+reason;
      const box=el("section","mn-library");
      box.append(el("h3",null,reason),el("p",null,"Open the requested date in Brave to check the Wayback calendar or try a nearby capture."));
      const link=el("a",null,destination);link.href=destination;link.target="_blank";link.rel="noopener noreferrer";
      box.append(link);pane.replaceChildren(box);
      message("No live page substituted.");
    };
    function display(capture:{actual:string;href:string}){
      destination=capture.href;
      report.textContent=requested+"  ·  Actual capture "+when(capture.actual);
    }
    if(!request){
      const previous=results.get(page);
      if(!previous){fallback("Select Find capture to look up this date again");return;}
      display(previous);
      const panel=el("section","mn-library");
      panel.append(button("Preview this capture",()=>preview(previous.href,id)));
      pane.append(panel);message("Saved result · Choose Preview to reconnect to Wayback.");
      return;
    }
    results.delete(page);
    report.textContent=requested+"  ·  Looking up nearest capture…";
    globe.classList.add("busy");controller=new AbortController();
    const current=controller;
    timer=window.setTimeout(()=>current.abort(),10000);
    try{
      const capture=await closestCapture(page.url,page.stamp,current.signal);
      if(id!==revision)return;
      if(!capture){fallback("No snapshot found");return;}
      results.set(page,capture);display(capture);
      preview(destination,id);
    }catch(error){
      const timedOut=current.signal.aborted || error.message==="Lookup timed out";
      if(id===revision)fallback(!navigator.onLine?"Offline":timedOut?"Lookup timed out":"Archive lookup unavailable");
    }finally{
      if(id===revision){clearTimeout(timer);if(!pane.querySelector("iframe"))globe.classList.remove("busy");}
    }
  }
  void render(false);
  function changed(event:StorageEvent){
    if(event.key!==storageKey)return;
    if("shelf" in stack[index] && !locationBox.value)void render(false);
    else favoriteLabel();
  }
  window.addEventListener("storage",changed);
  return {dismiss:help.dismiss,close(){
    window.removeEventListener("storage",changed);cancel();help.close();
  }};
}
