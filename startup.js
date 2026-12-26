(() => {
  // src/merge.ts
  function merge(base, edit, current) {
    if (base === edit) return current;
    if (!edit || !base || typeof edit !== "object" || typeof base !== "object") return edit;
    if (!current || typeof current !== "object") return current;
    if (Array.isArray(edit)) {
      if (!Array.isArray(base) || !Array.isArray(current)) return edit;
      const map = (rows2) => new Map(rows2.map((row) => [row.id, row]));
      const before = map(base), after = map(edit), live = map(current);
      const kept = base.filter((row) => after.has(row.id));
      const reordered = edit.filter((row) => before.has(row.id)).some((row, i) => row.id !== kept[i]?.id);
      const order = reordered ? [...after.keys(), ...live.keys()] : [...live.keys(), ...after.keys()];
      const rows = [];
      for (const id of new Set(order)) {
        if (!before.has(id)) rows.push(after.get(id) ?? live.get(id));
        else if (after.has(id) && live.has(id)) rows.push(merge(before.get(id), after.get(id), live.get(id)));
      }
      return rows;
    }
    if (base.id && base.id !== edit.id) return edit;
    if (base.id && base.id !== current.id) return current;
    const result = { ...current };
    for (const key2 of Object.keys(base)) if (!Object.hasOwn(edit, key2)) delete result[key2];
    for (const key2 of Object.keys(edit)) {
      if (!Object.hasOwn(base, key2)) Object.defineProperty(result, key2, { value: edit[key2], enumerable: true, writable: true, configurable: true });
      else if (Object.hasOwn(current, key2)) result[key2] = merge(base[key2], edit[key2], current[key2]);
    }
    return result;
  }
  function mergeState(base, edit, current) {
    const result = merge(base, edit, current);
    validateTree(result.fs);
    const recovered = {};
    function protect(name, before, after, latest) {
      if (before === after || latest === before || latest === after || !latest) return;
      const key2 = "Recovered " + name + " " + (/* @__PURE__ */ new Date()).toISOString() + " " + crypto.randomUUID().slice(0, 8);
      recovered[key2] = latest;
      result.notes[key2] = latest;
    }
    for (const key2 of Object.keys(edit.notes)) protect(key2, base.notes[key2], edit.notes[key2], current.notes[key2]);
    protect("MiniEditor", base.npp.text, edit.npp.text, current.npp.text);
    protect("Coto", base.coto.source, edit.coto.source, current.coto.source);
    return { result, recovered };
  }
  function validateTree(root) {
    const ids = /* @__PURE__ */ new Set();
    function inspect(node, level) {
      if (level > 128 || !node || typeof node.name !== "string" || typeof node.id !== "string" || !node.id || ids.has(node.id) || Object.hasOwn(Object.prototype, node.id))
        throw Error("Invalid or duplicate folder or bookmark. Check the backup or conflicting moves.");
      ids.add(node.id);
      if (node.type === "folder" && Array.isArray(node.children)) {
        for (const child of node.children) inspect(child, level + 1);
      } else if (node.type !== "link" || typeof node.url !== "string") throw Error("Invalid folder or bookmark.");
    }
    if (root?.type !== "folder") throw Error("The root must be a folder.");
    inspect(root, 0);
  }

  // src/storage.ts
  function normalizeState(stored, defaults) {
    if (!stored) return defaults;
    const cotoAccent = stored.coto?.accent;
    return {
      ...defaults,
      ...stored,
      version: 2,
      appearance: stored.appearance === "macos9" || stored.appearance === "oscoto" ? stored.appearance : "win95",
      shell: stored.shell === "powershell" || stored.shell === "dos" || stored.shell === "bash" || stored.shell === "zsh" || stored.shell === "coto" ? stored.shell : defaults.shell,
      timeZone: typeof stored.timeZone === "string" ? stored.timeZone : defaults.timeZone,
      timeFormat: stored.timeFormat === "12" || stored.timeFormat === "24" ? stored.timeFormat : defaults.timeFormat,
      soundEnabled: stored.soundEnabled !== false,
      soundVolume: Number.isFinite(stored.soundVolume) ? Math.max(0, Math.min(100, Number(stored.soundVolume))) : defaults.soundVolume,
      fs: stored.fs ?? defaults.fs,
      notes: stored.notes ?? defaults.notes,
      npp: { ...defaults.npp, ...stored.npp ?? {} },
      iconPos: stored.iconPos ?? {},
      coto: {
        ...defaults.coto,
        ...stored.coto ?? {},
        accent: cotoAccent === "coral" || cotoAccent === "mint" || cotoAccent === "orbit" ? cotoAccent : defaults.coto.accent,
        captures: Array.isArray(stored.coto?.captures) ? stored.coto.captures : defaults.coto.captures
      }
    };
  }

  // src/persistence.ts
  var key = "minios.state.v2";
  var epoch = "minios.reset";
  var pending = Promise.resolve();
  async function run(message) {
    const area = chrome.storage.local;
    const data = await area.get([key, epoch]);
    const generation = Number(data[epoch]) || 0;
    if (message.action === "clear") {
      await area.set({ [epoch]: generation + 1, [key]: null });
      await area.remove("minios.onboarding.seen.v2");
      return {};
    }
    if (message.action === "load") {
      const state = normalizeState(data[key] || message.legacy, message.defaults);
      if (!data[key]) await area.set({ [key]: state });
      return { state, generation, migrated: !data[key] && !!message.legacy };
    }
    if (message.generation !== generation || !data[key]) throw Error("Desktop was reset in another tab. Copy your edits before reloading.");
    const { result, recovered } = mergeState(message.base, message.edit, normalizeState(data[key], message.base));
    await area.set({ [key]: result });
    return { recovered };
  }
  function transact(message, reply) {
    pending = pending.then(() => run(message)).then(reply, (error) => reply({ error: error.message })).catch(() => {
    });
  }

  // src/startup.js
  var opening = /* @__PURE__ */ new Map();
  function remember(windowId, first) {
    if (opening.has(windowId)) return;
    const ticket = { time: Date.now(), first };
    opening.set(windowId, ticket);
    setTimeout(() => opening.delete(windowId), 6e3);
  }
  chrome.windows.onCreated.addListener((win) => {
    if (win.type !== "normal" || win.incognito) return;
    remember(win.id, null);
    const ticket = opening.get(win.id);
    ticket.ready = chrome.tabs.query({ windowId: win.id }).then((tabs) => {
      if (tabs.length) ticket.first ??= tabs[0].id;
    }).catch(() => {
    });
  });
  chrome.tabs.onCreated.addListener((tab) => {
    const ticket = opening.get(tab.windowId);
    if (ticket && !tab.index) ticket.first ??= tab.id;
  });
  chrome.windows.onRemoved.addListener((id) => opening.delete(id));
  var startup;
  function captureLaunch() {
    startup = chrome.tabs.query({ windowType: "normal", active: true }).then((tabs) => {
      for (const tab of tabs) {
        if (tab.incognito) continue;
        remember(tab.windowId, tab.id);
        const ticket = opening.get(tab.windowId);
        if (ticket.first !== -1) ticket.first = tab.id;
      }
    }).catch(() => {
    });
  }
  chrome.runtime.onStartup.addListener(captureLaunch);
  chrome.runtime.onInstalled.addListener((details) => {
    if (!details || details.reason === "install") captureLaunch();
  });
  chrome.runtime.onMessage.addListener((request, sender, reply) => {
    if (request?.type === "desktop" && sender.url === chrome.runtime.getURL("index.html")) {
      transact(request, reply);
      return true;
    }
    if (request !== "opening" || !sender.tab) return;
    const tab = sender.tab;
    Promise.all([startup, opening.get(tab.windowId)?.ready]).then(() => {
      const ticket = opening.get(tab.windowId);
      const eligible = !!ticket && ticket.first === tab.id && tab.active && Date.now() - ticket.time < 6e3;
      if (eligible) ticket.first = -1;
      reply(eligible);
    });
    return true;
  });
})();
