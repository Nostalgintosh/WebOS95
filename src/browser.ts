import { AS_EXTENSION } from "./themes";

export type Access="tabs"|"bookmarks"|"sessions";
export const labels:Record<Access,string>={tabs:"Windows & Tabs",bookmarks:"Browser Bookmarks",sessions:"Recently Closed"};
export async function granted(name:Access){
  return AS_EXTENSION && await chrome.permissions.contains({permissions:[name]}).catch(()=>false);
}
export async function allow(name:Access){
  if(!AS_EXTENSION) throw Error("Open MiniOS as an extension to use browser features.");
  if(!await chrome.permissions.request({permissions:[name]})) throw Error(labels[name]+" access was declined.");
}
export async function liveTabs(){
  if(!await granted("tabs")) throw Error("Enable Windows & Tabs in Settings or Control Panels.");
  return (await chrome.tabs.query({windowType:"normal"})).filter(t=>!t.incognito);
}
export async function activate(id:number){
  const tab=(await liveTabs()).find(t=>t.id===id);
  if(!tab) throw Error("Tab unavailable. Refresh the list.");
  await chrome.tabs.update(id,{active:true});
  await chrome.windows.update(tab.windowId,{focused:true});
}
export async function resumeTab(){
  await allow("tabs");
  const here=await chrome.tabs.getCurrent();
  const prev=(await liveTabs()).filter(t=>t.id!==here?.id && t.windowId===here?.windowId && t.lastAccessed)
    .sort((a,b)=>b.lastAccessed-a.lastAccessed)[0];
  if(!prev) throw Error("No previous tab available in this window.");
  await activate(prev.id);
}
export async function reopenTab(){
  await allow("sessions");
  const id=(await chrome.sessions.getRecentlyClosed()).find(s=>s.tab?.sessionId)?.tab.sessionId;
  if(!id) throw Error("No recently closed tab available.");
  await chrome.sessions.restore(id);
}
export function watchBrowser(refresh:()=>void){
  if(!AS_EXTENSION) return ()=>{};
  let timer=0;
  const schedule=()=>{clearTimeout(timer);timer=window.setTimeout(refresh,120);};
  const permissions=[chrome.permissions.onAdded,chrome.permissions.onRemoved];
  let events=[];
  function bind(){
    events.forEach(e=>e.removeListener(schedule));
    events=[chrome.tabs.onCreated,chrome.tabs.onRemoved,chrome.tabs.onActivated,chrome.tabs.onUpdated,
      chrome.tabs.onMoved,chrome.tabs.onAttached,chrome.bookmarks?.onCreated,chrome.bookmarks?.onChanged,
      chrome.bookmarks?.onMoved,chrome.bookmarks?.onRemoved,chrome.bookmarks?.onChildrenReordered].filter(Boolean);
    events.forEach(e=>e.addListener(schedule));
    schedule();
  }
  bind();
  permissions.forEach(e=>e.addListener(bind));
  window.addEventListener("focus",schedule);
  return ()=>{
    clearTimeout(timer);
    window.removeEventListener("focus",schedule);
    permissions.forEach(e=>e.removeListener(bind));
    events.forEach(e=>e.removeListener(schedule));
  };
}
