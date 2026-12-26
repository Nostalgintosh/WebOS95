import { el } from "./dom";

/* ============================================================
   OS/Coto desktop chrome
   The status strip, the menu bar with its nine workspaces, and the launch
   dock. It is mounted once and shown only while data-os="oscoto"; the other
   two styles keep the Windows 95 taskbar that lives in index.html.
   Everything here reports something the desktop actually knows: uptime,
   loaded shell modules, the machine's own memory and cores, the link state,
   which apps are running, and the keyboard's lock keys.
   ============================================================ */

const svg = (source: string): string => "data:image/svg+xml;utf8," + encodeURIComponent(source);

/* Panel pictograms in the flat OS/Coto icon language: four colours, no bevels. */
const PANEL_ICONS = {
  main: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="20" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><rect x="5" y="7" width="22" height="14" fill="#12395f"/><path d="M9 21h14" stroke="#4a89c9" stroke-width="1.5"/><rect x="11" y="25" width="10" height="4" fill="#8496a6"/></svg>`),
  drivers: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="8" y="6" width="16" height="20" fill="#1b2733"/><rect x="11" y="9" width="10" height="14" fill="#2f4152"/><path d="M4 10h4M4 16h4M4 22h4M24 10h4M24 16h4M24 22h4" stroke="#8496a6" stroke-width="2"/><rect x="13" y="11" width="6" height="3" fill="#2ba39a"/></svg>`),
  systems: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="7" y="3" width="18" height="26" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><rect x="10" y="6" width="12" height="4" fill="#1f5fa9"/><rect x="10" y="12" width="12" height="4" fill="#8496a6"/><rect x="10" y="18" width="12" height="4" fill="#8496a6"/><rect x="10" y="24" width="4" height="2" fill="#2ba39a"/></svg>`),
  network: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="3" width="14" height="10" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><rect x="4" y="5" width="10" height="6" fill="#12395f"/><rect x="16" y="19" width="14" height="10" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><rect x="18" y="21" width="10" height="6" fill="#12395f"/><path d="M9 13v5h14v1" stroke="#2ba39a" stroke-width="2" fill="none"/></svg>`)
};

const SPEAKER_ON = svg(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="#1b2733"/><path d="M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14" stroke="#1b2733" stroke-width="2" fill="none"/></svg>`);
const SPEAKER_OFF = svg(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="#8496a6"/><path d="m16 9 6 6M22 9l-6 6" stroke="#c0392b" stroke-width="2"/></svg>`);

export type CotoAppId = "files" | "web" | "notes" | "terminal" | "editor" | "control";
export type CotoMenuName = "system" | "file" | "edit" | "view" | "go" | "windows" | "help";
export type CotoMenuEntry = "-" | { label: string; action?: () => void; disabled?: boolean };

/** The slice of a window object the chrome needs; the window manager owns the rest. */
export interface CotoShellWindow {
  kind: string;
  title: string;
  min: boolean;
  max: boolean;
  node: HTMLElement;
  cotoWorkspace?: number;
  onMinimize?():void;
  restore(): void;
  minimize(): void;
}

export interface CotoShellHooks {
  windows(): CotoShellWindow[];
  activeWindow(): CotoShellWindow | null;
  focus(window: CotoShellWindow): void;
  appIcon(app: CotoAppId): string;
  launch(app: CotoAppId): void;
  menuEntries(name: CotoMenuName): CotoMenuEntry[];
  showMenu(x: number, y: number, entries: CotoMenuEntry[]): void;
  hideMenus(): void;
  openLauncher(): void;
  moduleCount(): number;
  shellBadge(): { short: string; title: string };
  cycleShell(): void;
  soundEnabled(): boolean;
  toggleSound(): void;
  click(): void;
  relayout(): void;
  startedAt: number;
  release: { version: string; build: string };
}

export interface CotoClock {
  time: string;
  date: string;
  label: string;
}

export interface CotoShell {
  setActive(on: boolean): void;
  setClock(clock: CotoClock): void;
  adopt(window: CotoShellWindow): void;
  sync(): void;
  refresh(): void;
}

const APPS: Array<{ id: CotoAppId; label: string; kind: string | null; title: string }> = [
  { id:"files",    label:"File Manager",  kind:"explorer", title:"Browse the system root" },
  { id:"web",      label:"Mini Navigator", kind:"navigator", title:"Browse live sites or Wayback captures" },
  { id:"notes",    label:"Notes",         kind:"notepad",  title:"Open the scratch pad" },
  { id:"terminal", label:"Terminal",      kind:"terminal", title:"Open a terminal" },
  { id:"editor",   label:"Text Editor",   kind:"npp",      title:"Open MiniEditor" },
  { id:"control",  label:"Control Panel", kind:"settings", title:"Open settings" }
];

const MENUS: Array<{ name: CotoMenuName; label: string }> = [
  { name:"system",  label:"OS/Coto" },
  { name:"file",    label:"File" },
  { name:"edit",    label:"Edit" },
  { name:"view",    label:"View" },
  { name:"go",      label:"Go" },
  { name:"windows", label:"Windows" },
  { name:"help",    label:"Help" }
];

const WORKSPACES = 9;
const LOCK_KEYS = [
  { key:"CapsLock",   label:"CAPS" },
  { key:"NumLock",    label:"NUM" },
  { key:"ScrollLock", label:"SCRL" }
] as const;

const two = (n: number): string => String(n).padStart(2, "0");

function panelRow(left: string, right: string): { row: HTMLElement; key: HTMLElement; value: HTMLElement } {
  const row = el("div", "coto-row");
  const key = el("span", "coto-row-k", left);
  const value = el("span", "coto-row-v", right);
  row.append(key, value);
  return { row, key, value };
}

export function createCotoShell(hooks: CotoShellHooks): CotoShell {
  const root = document.documentElement;
  let active = false;
  let workspace = 1;
  let openMenu: CotoMenuName | null = null;
  let topSize = 0, dockSize = 0;

  /* ---- status strip ------------------------------------------------ */
  const chrome = el("div", "coto-chrome");
  chrome.id = "coto-chrome";
  const panels = el("div", "coto-panels");

  const panel = (name: string, icon: string, keyWidth: string, rows: Array<[string, string]>) => {
    const box = el("section", "coto-panel");
    box.style.setProperty("--coto-k", keyWidth);
    box.append(el("div", "coto-panel-name", name));
    const body = el("div", "coto-panel-body");
    const art = el("img", "coto-panel-icon"); art.src = icon; art.alt = "";
    const list = el("div", "coto-panel-rows");
    const cells = rows.map(([left, right]) => {
      const built = panelRow(left, right);
      list.appendChild(built.row);
      return built;
    });
    const led = el("i", "coto-led is-on");
    body.append(art, list, led);
    box.appendChild(body);
    panels.appendChild(box);
    return { cells, led };
  };

  const mainPanel = panel("MAIN", PANEL_ICONS.main, "7ch", [
    ["OS/Coto", hooks.release.version],
    ["Build", hooks.release.build],
    ["Uptime", "00:00:00"]
  ]);
  const driversPanel = panel("DRIVERS", PANEL_ICONS.drivers, "3ch", [
    ["0", "Loaded"],
    ["0", "Conflicts"]
  ]);
  const systemsPanel = panel("SYSTEMS", PANEL_ICONS.systems, "7ch", [
    ["Memory", "—"],
    ["CPU", "—"]
  ]);
  const networkPanel = panel("NETWORK", PANEL_ICONS.network, "7ch", [
    ["TCP/IP", "1.0"],
    ["Link:", "—"]
  ]);

  const clockPanel = el("section", "coto-panel coto-panel--clock");
  const clockTime = el("div", "coto-clock-time");
  const clockDigits = el("span", "coto-clock-digits", "--:--");
  const clockSuffix = el("span", "coto-clock-suffix");
  clockTime.append(clockDigits, clockSuffix);
  const clockDate = el("div", "coto-clock-date", "---");
  clockPanel.append(clockTime, clockDate);
  panels.appendChild(clockPanel);

  /* ---- menu bar ---------------------------------------------------- */
  const menubar = el("div", "coto-menubar");
  const menuStrip = el("div", "coto-menus");
  menuStrip.setAttribute("role", "menubar");
  MENUS.forEach(entry => {
    const button = el("button", "coto-menu" + (entry.name === "system" ? " coto-menu--brand" : ""), entry.label);
    button.type = "button";
    button.setAttribute("role", "menuitem");
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      event.stopPropagation();
      const wasOpen = openMenu === entry.name;
      hooks.hideMenus();
      openMenu = null;
      if(wasOpen) return;
      hooks.click();
      openMenu = entry.name;
      if(entry.name === "system"){ hooks.openLauncher(); return; }
      const box = button.getBoundingClientRect();
      hooks.showMenu(box.left, box.bottom + 2, entry.name === "windows" ? windowEntries() : hooks.menuEntries(entry.name));
    });
    menuStrip.appendChild(button);
  });

  const spaces = el("div", "coto-spaces");
  spaces.setAttribute("role", "group");
  spaces.setAttribute("aria-label", "Workspaces");
  const spaceButtons: HTMLButtonElement[] = [];
  for(let n = 1; n <= WORKSPACES; n++){
    const button = el("button", "coto-space", String(n));
    button.type = "button";
    button.title = `Workspace ${n}`;
    button.setAttribute("aria-label", `Workspace ${n}`);
    button.onclick = () => setWorkspace(n);
    spaceButtons.push(button);
    spaces.appendChild(button);
  }
  menubar.append(menuStrip, spaces);
  chrome.append(panels, menubar);

  /* ---- dock -------------------------------------------------------- */
  const dock = el("div", "coto-dock");
  dock.id = "coto-dock";
  const dockApps = el("div", "coto-dock-apps");
  const appTiles = APPS.map(app => {
    const tile = el("button", "coto-app");
    tile.type = "button";
    tile.title = app.title;
    const art = el("img"); art.src = hooks.appIcon(app.id); art.alt = "";
    const led = el("i", "coto-led");
    tile.append(art, el("span", "coto-app-label", app.label), led);
    tile.onclick = () => launch(app.id, app.kind);
    dockApps.appendChild(tile);
    return { app, art, led };
  });

  const status = el("div", "coto-dock-status");
  const statusTasks = el("div", "coto-status-line", "No active tasks");
  const statusState = el("div", "coto-status-line", "System Ready");
  status.append(statusTasks, statusState);

  const shellBadge = el("button", "coto-shellbadge", "PS");
  shellBadge.type = "button";
  shellBadge.onclick = () => hooks.cycleShell();

  const indicators = el("div", "coto-indicators");
  const lockLeds = LOCK_KEYS.map(lock => {
    const wrap = el("span", "coto-ind");
    const led = el("i", "coto-led");
    wrap.append(led, el("span", null, lock.label));
    indicators.appendChild(wrap);
    return { lock, led };
  });

  const volume = el("button", "coto-volume");
  volume.type = "button";
  const volumeArt = el("img"); volumeArt.alt = "";
  volume.appendChild(volumeArt);
  volume.onclick = () => { hooks.toggleSound(); refresh(); };

  dock.append(dockApps, el("div", "coto-dock-sep"), status, shellBadge, indicators, volume);

  document.body.append(chrome, dock);

  /* ---- workspaces -------------------------------------------------- */
  const workspaceOf = (w: CotoShellWindow) => w.cotoWorkspace || 1;

  function applyWorkspace(){
    hooks.windows().forEach(w => {
      if(w.node.classList.toggle("coto-off", active && workspaceOf(w) !== workspace)) w.onMinimize?.();
    });
  }

  function setWorkspace(n: number){
    if(n === workspace) return;
    workspace = n;
    hooks.click();
    hooks.hideMenus();
    applyWorkspace();
    const here = hooks.windows().filter(w => workspaceOf(w) === workspace && !w.min);
    hooks.focus(here.sort((a,b)=>+b.node.style.zIndex - +a.node.style.zIndex)[0] || null);
    sync();
  }

  function windowEntries(): CotoMenuEntry[] {
    const here = hooks.windows().filter(w => workspaceOf(w) === workspace);
    const entries: CotoMenuEntry[] = [];
    if(!here.length) entries.push({ label:"(no open windows)", disabled:true });
    here.forEach(w => entries.push({
      label: w.title + (w.min ? "  ·  minimized" : ""),
      action: () => { if(w.min) w.restore(); else hooks.focus(w); }
    }));
    entries.push("-");
    entries.push({ label:"Minimize all", disabled:!here.some(w => !w.min), action:()=>here.forEach(w => { if(!w.min) w.minimize(); }) });
    entries.push({ label:"Restore all", disabled:!here.some(w => w.min), action:()=>here.forEach(w => { if(w.min) w.restore(); }) });
    return entries;
  }

  /* A dock click behaves like a dock: it brings the app back before it starts
     a second copy, so a minimized window is never stranded without a taskbar. */
  function launch(id: CotoAppId, kind: string | null){
    hooks.hideMenus();
    if(kind){
      const here = hooks.windows().filter(w => w.kind === kind && workspaceOf(w) === workspace);
      const hidden = here.filter(w => w.min).pop();
      if(hidden){ hidden.restore(); return; }
      const front = hooks.activeWindow();
      const other = here.filter(w => w !== front).pop();
      if(other){ hooks.focus(other); return; }
    }
    hooks.launch(id);
  }

  /* ---- live readouts ----------------------------------------------- */
  function uptime(){
    const seconds = Math.max(0, Math.floor((Date.now() - hooks.startedAt) / 1000));
    return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  }

  function linkText(){
    if(navigator.onLine === false) return "offline";
    const link = (navigator as any).connection;
    const downlink = link && typeof link.downlink === "number" ? link.downlink : 0;
    if(downlink > 0) return `${downlink >= 10 ? Math.round(downlink) : downlink} Mbps`;
    return "ready";
  }

  function refreshMachine(){
    const memory = (navigator as any).deviceMemory;
    const cores = navigator.hardwareConcurrency;
    systemsPanel.cells[0].value.textContent = memory ? `${memory} GB` : "n/a";
    systemsPanel.cells[1].value.textContent = cores ? `${cores}-core` : "n/a";
    driversPanel.cells[0].key.textContent = String(hooks.moduleCount());
    driversPanel.cells[1].key.textContent = "0";
    networkPanel.cells[1].value.textContent = linkText();
    networkPanel.led.classList.toggle("is-on", navigator.onLine !== false);
    networkPanel.led.classList.toggle("is-warn", navigator.onLine === false);
  }

  /* CAPS / NUM / SCRL read the real keyboard; platforms without a lock key
     simply never report one, and the lamp stays dark. */
  function refreshLocks(event: KeyboardEvent | PointerEvent){
    if(typeof event.getModifierState !== "function") return;
    lockLeds.forEach(({ lock, led }) => {
      let on = false;
      try{ on = event.getModifierState(lock.key); }catch{ on = false; }
      led.classList.toggle("is-on", on);
    });
  }

  function sync(){
    const here = hooks.windows().filter(w => workspaceOf(w) === workspace);
    const open = here.filter(w => !w.min);
    /* A maximised window gets the screen: the strip folds down to the menu bar
       with its mark, the dock steps out, and the desk keeps the rest. */
    const full = open.some(w => w.max);
    chrome.classList.toggle("is-collapsed", full);
    dock.classList.toggle("is-hidden", full);
    measure();
    statusTasks.textContent = here.length
      ? `${here.length} active task${here.length === 1 ? "" : "s"}`
      : "No active tasks";
    const front = hooks.activeWindow();
    statusState.textContent = front && !front.min && workspaceOf(front) === workspace ? front.title : "System Ready";
    appTiles.forEach(tile => {
      const running = tile.app.kind
        ? here.some(w => w.kind === tile.app.kind)
        : navigator.onLine !== false;
      tile.led.classList.toggle("is-on", running);
      tile.art.src = hooks.appIcon(tile.app.id);
    });
    spaceButtons.forEach((button, index) => {
      const n = index + 1;
      const used = hooks.windows().some(w => workspaceOf(w) === n);
      button.classList.toggle("is-on", n === workspace);
      button.classList.toggle("is-used", used && n !== workspace);
      button.setAttribute("aria-pressed", String(n === workspace));
    });
    systemsPanel.led.classList.toggle("is-warn", open.length > 6);
    systemsPanel.led.classList.toggle("is-on", open.length <= 6);
  }

  function refresh(){
    const badge = hooks.shellBadge();
    shellBadge.textContent = badge.short;
    shellBadge.title = badge.title;
    volumeArt.src = hooks.soundEnabled() ? SPEAKER_ON : SPEAKER_OFF;
    volume.title = hooks.soundEnabled() ? "System sounds are on" : "System sounds are off";
    volume.setAttribute("aria-label", volume.title);
    refreshMachine();
    sync();
  }

  /* ---- sizing: the desktop starts below the strip and ends above the dock -- */
  function measure(){
    if(!active){
      root.style.removeProperty("--coto-top");
      root.style.removeProperty("--coto-dock");
      topSize = dockSize = 0;
      return;
    }
    const top = chrome.offsetHeight;
    const bottom = dock.offsetHeight ? dock.offsetHeight + 22 : 0;
    if(top === topSize && bottom === dockSize) return;
    topSize = top; dockSize = bottom;
    root.style.setProperty("--coto-top", top + "px");
    root.style.setProperty("--coto-dock", bottom + "px");
    hooks.relayout();
  }

  if(typeof ResizeObserver === "function"){
    const observer = new ResizeObserver(() => measure());
    observer.observe(chrome);
    observer.observe(dock);
  }
  window.addEventListener("resize", measure);

  /* One string write a second, and the browser throttles it to a crawl while
     the tab is in the background, so the reading is right the moment it shows. */
  const tick = () => {
    if(!active) return;
    mainPanel.cells[2].value.textContent = uptime();
  };
  window.setInterval(tick, 1000);
  document.addEventListener("visibilitychange", tick);

  window.addEventListener("online", refreshMachine);
  window.addEventListener("offline", refreshMachine);
  document.addEventListener("keydown", event => { refreshLocks(event); });
  document.addEventListener("keyup", event => { refreshLocks(event); });
  document.addEventListener("pointerdown", event => {
    openMenu = null;
    refreshLocks(event);
  });
  document.addEventListener("keydown", event => { if(event.key === "Escape") openMenu = null; });

  return {
    setActive(on: boolean){
      if(active === on){ if(on) measure(); return; }
      active = on;
      document.body.classList.toggle("coto-shell", on);
      applyWorkspace();
      measure();
      if(on){ refresh(); tick(); }
    },
    setClock(clock: CotoClock){
      const split = /^(.*?)\s*([AP]\.?M\.?)$/i.exec(clock.time);
      clockDigits.textContent = split ? split[1] : clock.time;
      clockSuffix.textContent = split ? split[2].toUpperCase() : "";
      clockDate.textContent = clock.date;
      clockPanel.title = clock.label;
      clockPanel.setAttribute("aria-label", clock.label);
    },
    adopt(win: CotoShellWindow){
      if(win.cotoWorkspace == null) win.cotoWorkspace = workspace;
      if(active) win.node.classList.toggle("coto-off", workspaceOf(win) !== workspace);
    },
    sync,
    refresh
  };
}
