import { transact } from "./persistence";
// Keep the original tab ID only for the few seconds a window can be starting.
// Never infer eligibility from the number of tabs when a page loads.
const opening = new Map();
function remember(windowId, first) {
  if (opening.has(windowId)) return;
  const ticket = { time: Date.now(), first };
  opening.set(windowId, ticket);
  setTimeout(() => opening.delete(windowId), 6000);
}

chrome.windows.onCreated.addListener(win => {
  if (win.type !== "normal" || win.incognito) return;
  remember(win.id, null);
  const ticket = opening.get(win.id);
  ticket.ready = chrome.tabs.query({windowId: win.id}).then(tabs => {
    if (tabs.length) ticket.first ??= tabs[0].id;
  }).catch(() => {});
});
chrome.tabs.onCreated.addListener(tab => {
  const ticket = opening.get(tab.windowId);
  if (ticket && !tab.index) ticket.first ??= tab.id;
});
chrome.windows.onRemoved.addListener(id => opening.delete(id));

// On cold launch Brave can create the first window before waking the worker.
let startup;
function captureLaunch() {
  startup = chrome.tabs.query({windowType:"normal",active:true}).then(tabs => {
    // Restored sessions can launch on an active tab other than index zero.
    for (const tab of tabs) {
      if (tab.incognito) continue;
      remember(tab.windowId, tab.id);
      const ticket = opening.get(tab.windowId);
      if (ticket.first !== -1) ticket.first = tab.id;
    }
  }).catch(() => {});
}
chrome.runtime.onStartup.addListener(captureLaunch);
// Loading unpacked at process launch can deliver onInstalled instead.
chrome.runtime.onInstalled.addListener(details => {
  if (!details || details.reason === "install") captureLaunch();
});
chrome.runtime.onMessage.addListener((request, sender, reply) => {
  if (request?.type === "desktop" && sender.url === chrome.runtime.getURL("index.html")) {
    transact(request, reply);
    return true;
  }
  if (request !== "opening" || !sender.tab) return;
  const tab = sender.tab;
  Promise.all([startup,opening.get(tab.windowId)?.ready]).then(() => {
    const ticket = opening.get(tab.windowId);
    const eligible = !!ticket && ticket.first === tab.id && tab.active &&
      Date.now() - ticket.time < 6000;
    if (eligible) ticket.first = -1;
    reply(eligible);
  });
  return true;
});
