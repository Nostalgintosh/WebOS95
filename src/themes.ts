import type { Appearance, IconSet, ThemeProfile } from "./types";

export const AS_EXTENSION = /^(chrome|moz)-extension:$/.test(location.protocol);
export const WINDOWS_LOGO = "Windows_Logo_(1992-2001).svg";

const svg = (source: string): string => "data:image/svg+xml;utf8," + encodeURIComponent(source);
const COTO_ECOSYSTEM_ICON = "assets/coto/icon.png";

const sharedIcons = {
  terminal: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect x="2" y="3" width="28" height="26" fill="#c0c0c0" stroke="#000" stroke-width="1.5"/><rect x="4" y="7" width="24" height="20" fill="#000080"/><text x="6" y="18" font-family="monospace" font-size="9" fill="#fff">&gt;_</text></svg>`),
  bash: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect x="2" y="3" width="28" height="26" fill="#c0c0c0" stroke="#000" stroke-width="1.5"/><rect x="4" y="7" width="24" height="20" fill="#0c0c0c"/><text x="6" y="18" font-family="monospace" font-size="9" fill="#78dc52">$_</text></svg>`),
  zsh: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect x="2" y="3" width="28" height="26" fill="#c0c0c0" stroke="#000" stroke-width="1.5"/><rect x="4" y="7" width="24" height="20" fill="#151515"/><text x="6" y="18" font-family="monospace" font-size="9" fill="#ff7ad9">%_</text></svg>`),
  cotosh: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><defs><linearGradient id="cs" x1="4" y1="4" x2="28" y2="28"><stop stop-color="#8068ef"/><stop offset="1" stop-color="#2b214d"/></linearGradient></defs><rect x="2" y="3" width="28" height="26" rx="3" fill="#c0c0c0" stroke="#000" stroke-width="1.5"/><rect x="4" y="7" width="24" height="20" rx="1" fill="url(#cs)"/><text x="6" y="19" font-family="monospace" font-size="9" font-weight="bold" fill="#fff">CS›</text><circle cx="25" cy="9" r="2" fill="#82e6bc"/></svg>`),
  npp: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M5 2h19l4 4v24H5z" fill="#fff" stroke="#000"/><path d="M24 2v5h5" fill="#c0c0c0" stroke="#000"/><rect x="7" y="5" width="15" height="4" fill="#249c3d"/><path d="M8 13h12M8 17h9M8 21h12" stroke="#555"/><rect x="18" y="19" width="12" height="12" fill="#249c3d" stroke="#000"/><path d="M24 21v8M20 25h8" stroke="#fff" stroke-width="2"/></svg>`),
  shutdown: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="17" r="11" fill="#c0c0c0" stroke="#000" stroke-width="1.5"/><path d="M16 5v12" stroke="#c00" stroke-width="4"/></svg>`),
  warn: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M16 2l14 27H2z" fill="#ffd700" stroke="#000" stroke-width="1.5"/><text x="13" y="26" font-family="serif" font-size="17" font-weight="bold">!</text></svg>`),
  coto: COTO_ECOSYSTEM_ICON,
} as const;

const win95Icons: IconSet = {
  ...sharedIcons,
  folder: "assets/folder.ico",
  folderOpen: "assets/folder-open.ico",
  link: "assets/link.ico",
  notepad: "assets/notepad.ico",
  settings: "assets/settings.ico",
  computer: "assets/computer.ico",
  help: "assets/help.ico",
  find: "assets/find.ico",
  run: "assets/run.ico",
  win: "assets/flag.ico",
  recycle: "assets/recycle.ico",
  up: "assets/up.ico",
};

/* OS/Coto — one flat icon language: no bevels, no gradients, four colours.
   Everything is an inline SVG so the style needs no extra artwork on disk. */
const cotoIcons: IconSet = {
  folder: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M3 6h9l3 3h14v6H3z" fill="#1f5fa9"/><path d="M3 12h26v14H3z" fill="#4a89c9"/></svg>`),
  folderOpen: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M3 6h9l3 3h14v6H3z" fill="#1f5fa9"/><path d="M6 13h24l-4 13H2z" fill="#7fb4e2"/></svg>`),
  link: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#2ba39a"/><path d="M4 16h24M16 4c5 6 5 18 0 24M16 4c-5 6-5 18 0 24" stroke="#fff" stroke-width="1.5" fill="none"/></svg>`),
  terminal: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="24" fill="#12395f"/><text x="6" y="20" font-family="monospace" font-size="10" fill="#eaf1f7">&gt;_</text></svg>`),
  bash: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="24" fill="#1b2733"/><text x="6" y="20" font-family="monospace" font-size="10" fill="#5fcf7a">$_</text></svg>`),
  zsh: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="24" fill="#1b2733"/><text x="6" y="20" font-family="monospace" font-size="10" fill="#39c2b8">%_</text></svg>`),
  cotosh: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="24" fill="#2f2a52"/><text x="5" y="20" font-family="monospace" font-size="10" fill="#fff">CS›</text></svg>`),
  notepad: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M6 3h14l6 6v20H6z" fill="#fff" stroke="#1b2733" stroke-width="1.5"/><path d="M20 3v6h6" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><path d="M10 15h12M10 19h12M10 23h8" stroke="#5a6c7d" stroke-width="1.5"/></svg>`),
  npp: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M5 3h13l6 6v14H5z" fill="#fff" stroke="#1b2733" stroke-width="1.5"/><path d="M18 3v6h6" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><path d="M9 14h10M9 18h7" stroke="#5a6c7d" stroke-width="1.5"/><rect x="17" y="17" width="13" height="13" fill="#2ba39a"/><path d="M23.5 20v7M20 23.5h7" stroke="#fff" stroke-width="2"/></svg>`),
  settings: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="3" y="6" width="26" height="20" fill="#eef1f4" stroke="#1b2733" stroke-width="1.5"/><path d="M7 13h18M7 20h18" stroke="#8496a6" stroke-width="1.5"/><rect x="9" y="10" width="6" height="6" fill="#1f5fa9"/><rect x="18" y="17" width="6" height="6" fill="#2ba39a"/></svg>`),
  /* the single root tree, the one idea the whole layout is built on */
  computer: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M16 11v6M4 17h24M4 17v4M16 17v4M28 17v4" stroke="#1b2733" stroke-width="1.5" fill="none"/><rect x="11" y="3" width="10" height="8" fill="#1f5fa9"/><rect x="1" y="21" width="6" height="6" fill="#4a89c9"/><rect x="13" y="21" width="6" height="6" fill="#4a89c9"/><rect x="25" y="21" width="6" height="6" fill="#4a89c9"/></svg>`),
  help: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#1f5fa9"/><text x="12" y="23" font-family="Helvetica,Arial,sans-serif" font-size="16" font-weight="bold" fill="#fff">?</text></svg>`),
  find: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="14" cy="14" r="8.5" fill="#fff" stroke="#1b2733" stroke-width="2"/><path d="m20 20 8 8" stroke="#1f5fa9" stroke-width="3.5" stroke-linecap="square"/></svg>`),
  run: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="3" y="6" width="26" height="20" fill="#eef1f4" stroke="#1b2733" stroke-width="1.5"/><path d="M3 11h26" stroke="#1b2733" stroke-width="1.5"/><path d="m13 15 7 4.5-7 4.5z" fill="#2ba39a"/></svg>`),
  shutdown: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M9 10a10 10 0 1 0 14 0" stroke="#c0392b" stroke-width="3.5" fill="none"/><path d="M16 3v12" stroke="#c0392b" stroke-width="3.5"/></svg>`),
  /* the OS/Coto mark: a slash through a single square */
  win: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" fill="#12395f"/><path d="M21 5 11 27" stroke="#f3f6f9" stroke-width="3.2"/><rect x="5" y="5" width="6" height="6" fill="#2ba39a"/><rect x="21" y="21" width="6" height="6" fill="#e0a030"/></svg>`),
  recycle: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M7 9h18l-2 20H9z" fill="#8496a6" stroke="#1b2733" stroke-width="1.5"/><path d="M4 7h24M12 4h8v3h-8z" fill="#5a6c7d" stroke="#1b2733" stroke-width="1.5"/><path d="M13 14v10M19 14v10" stroke="#1b2733" stroke-width="1.5"/></svg>`),
  warn: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M16 3 30 29H2z" fill="#e0a030"/><path d="M16 12v9" stroke="#1b2733" stroke-width="3"/><rect x="14.5" y="23" width="3" height="3" fill="#1b2733"/></svg>`),
  up: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="3" y="4" width="26" height="24" fill="#eef1f4" stroke="#1b2733" stroke-width="1.5"/><path d="m16 8 8 9h-5v8h-6v-8H8z" fill="#1f5fa9"/></svg>`),
  coto: COTO_ECOSYSTEM_ICON,
};

const macos9Icons: IconSet = {
  ...sharedIcons,
  folder: "assets/mac/folder.png",
  folderOpen: "assets/mac/folder-open.png",
  link: "assets/mac/internet.png",
  notepad: "assets/mac/notepad.png",
  settings: "assets/mac/settings.png",
  computer: "assets/mac/computer.png",
  help: "assets/mac/help.png",
  find: "assets/mac/find.png",
  run: "assets/mac/run.png",
  win: "assets/mac/system.png",
  recycle: "assets/mac/trash.png",
  up: "assets/up.ico",
};

export const THEMES: Record<Appearance, ThemeProfile> = {
  win95: {
    id: "win95",
    name: "Windows 95",
    shortName: "MiniOS 95",
    blurb: "Windows desktop and taskbar",
    launcherLabel: "Start",
    launcherTitle: "Click here to begin",
    computerName: "My Computer",
    pathStyle: "win",
    shutdownMessage: "It’s now safe to turn off your computer.",
    objects: { folder: "Folder", link: "Internet Shortcut" },
    icons: win95Icons,
    wallpapers: [
      { name: "Classic Flag", src: WINDOWS_LOGO, mode: "fit", size: 45, color: "#008080" },
      { name: "Windows 95", src: "Wallpaper/WindowsbyMicrosoft.webp", mode: "stretch", size: 100, color: "#3f70a5" },
      { name: "Vaporwave 95", src: "Wallpaper/aesthetic-background-ktolv5jc30xsjwm8.jpg", mode: "stretch", size: 100, color: "#25133b" },
      { name: "Green Hills", src: "Wallpaper/a7a20e9a4c0c5ed6af6cbaf3c268d701.jpg", mode: "stretch", size: 100, color: "#3a6ea5" },
    ],
    menu: { applications: "Programs", favorites: "Favorites", computer: "My Computer", settings: "Settings", shutdown: "Shut Down…" },
  },
  macos9: {
    id: "macos9",
    name: "Mac OS 9",
    shortName: "MiniOS 9",
    blurb: "Platinum windows and menu bar",
    launcherLabel: "Menu",
    launcherTitle: "Apple menu",
    computerName: "Macintosh HD",
    pathStyle: "mac",
    shutdownMessage: "Your Macintosh is now ready to shut down.",
    objects: { folder: "Folder", link: "Internet Location" },
    icons: macos9Icons,
    wallpapers: [
      { name: "Mac OS 9 Blue", src: "assets/mac/mac-os-9-wallpaper.svg", mode: "tile", size: 100, color: "#5f89b4" },
      { name: "Clouds", src: "Wallpaper/Clouds_(Windows_95).png", mode: "stretch", size: 100, color: "#789bc1" },
    ],
    menu: { applications: "Applications", favorites: "Favorites", computer: "Macintosh HD", settings: "Control Panels", shutdown: "Shut Down…" },
  },
  oscoto: {
    id: "oscoto",
    name: "OS/Coto",
    shortName: "MiniOS/Coto",
    blurb: "Status panels, menu bar, launch dock",
    launcherLabel: "Launch",
    launcherTitle: "OS/Coto launcher",
    computerName: "System Root",
    pathStyle: "coto",
    shutdownMessage: "OS/Coto has stopped. You can turn off the computer.",
    /* the Workplace Shell habit: everything on screen is an object, not a file */
    objects: { folder: "Folder object", link: "Data object" },
    icons: cotoIcons,
    wallpapers: [
      /* the pale dotted work surface the OS/Coto chrome is drawn for */
      { name: "Work Surface", src: "assets/coto/oscoto-dots.svg", mode: "tile", size: 100, color: "#ededed" },
      { name: "Unified Tree", src: "assets/coto/oscoto-tree.svg", mode: "fit", size: 62, color: "#1d2a35" },
      { name: "Coto Grid", src: "assets/coto/oscoto-grid.svg", mode: "tile", size: 100, color: "#16212b" },
    ],
    menu: { applications: "Software", favorites: "Favorites", computer: "System Root", settings: "Config", shutdown: "Shut Down…" },
  },
};

export function themeFor(appearance: Appearance | undefined): ThemeProfile {
  return appearance && THEMES[appearance] ? THEMES[appearance] : THEMES.win95;
}

export function applyThemeIdentity(theme: ThemeProfile): void {
  document.documentElement.dataset.os = theme.id;
  document.title = `${theme.shortName} — A nicer place to start`;
}
