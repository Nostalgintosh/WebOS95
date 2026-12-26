# MiniOS Classic

![MiniOS Classic Windows 95 Edition with the Back to the Classics tagline and pixel art landscape icon over a green hillside](docs/images/MiniOS-Win95.png)

[![BRIEF: Proprietary-Safe](https://img.shields.io/badge/BRIEF-Proprietary--Safe%20%28No%20Source%20Disclosure%29-2EA44F?style=flat-square)](./BRIEF.md)

MiniOS Classic is a lightweight, local-first new-tab desktop with three switchable personalities:

- **MiniOS 95** — Windows 95 chrome, taskbar, icons, and wallpaper presets.
- **MiniOS 9** — Mac OS 9 Platinum chrome, menu bar, icons, and wallpaper presets.
- **MiniOS/Coto** — OS/Coto: the flat workplace shell of OS/2 with the decoration removed, and a single root in place of drive letters.

Every style uses the same folders, bookmarks, notes, editor document, terminal, and settings. Switching the appearance never creates a second copy of the user's data.

## Technology

- TypeScript compiled to one local JavaScript bundle
- Native DOM and browser APIs; no UI framework or runtime dependency
- CSS theme profiles selected with `data-os="win95"`, `data-os="macos9"`, or `data-os="oscoto"`
- `chrome.storage.local` in extension mode, with migration from the original `localStorage` state
- `localStorage` fallback when opening `index.html` as a loose file

## Development

Install Node.js, then run:

```powershell
npm install
npm run build
```

Useful commands:

```powershell
npm run typecheck
npm run build:watch
```

`npm run build` type-checks the project and bundles `src/main.ts` into `web95.js` and `src/startup.js` into `startup.js`. Reload the unpacked extension after rebuilding.

## Architecture

| Path | Purpose |
|---|---|
| `src/types.ts` | Shared state, filesystem, icon, and theme types |
| `src/themes.ts` | Windows 95, Mac OS 9, and OS/Coto profiles, labels, icons, and presets |
| `src/cotoshell.ts` | The OS/Coto chrome: status strip, menu bar, workspaces, and dock |
| `src/coto.ts` | The MiniOS hosted Coto syntax/runtime subset and bundled examples |
| `src/storage.ts`, `src/merge.ts`, `src/persistence.ts` | Desktop storage, legacy migration, serialized saves and conflict recovery |
| `src/dom.ts` | Typed native-DOM helpers |
| `src/main.ts` | Window manager, apps, terminal, settings, and boot flow |
| `themes.css` | Shared component additions, Mac OS 9 Platinum and OS/Coto flat overrides |
| `index.html` | Static shell and Windows 95 baseline styles |
| `web95.js` | Generated browser bundle; do not edit by hand |

## Switching desktops

Open **Settings / Control Panels → Desktop style**, or use the terminal:

```text
theme win95
theme macos9
theme oscoto
```

## New tabs and browser integration

The default Windows 95 desktop uses Classic Teal and MS-DOS Prompt. Existing settings are retained. Open **Settings** or **Control Panels** to change the wallpaper, intro, default shell, or optional browser access. On Mac OS 9 the Apple menu opens Control Panels and Applications. The upper-right menu switches windows.

- **Windows & Tabs** uses optional `tabs` access. Double-click a row in My Computer or Macintosh HD to switch, or use `tabs` and `switch <ID>` in Coto Shell. Today can resume the most recently accessed other tab in this window.
- **Browser Bookmarks** reads the live browser tree with the optional `bookmarks` permission. Import uses the same permission and creates a separate local copy. Live browsing never modifies the tree.
- **Recently Closed** uses optional `sessions` access to reopen the last closed tab. You can revoke each permission in the same settings panel.
- **Find** filters local bookmarks and permitted browser results. Press Search Web to send the query to the selected engine.

The service worker in `startup.js` keeps a short-lived opening tab ID in memory. Only that tab can start the intro. Click or press a key to skip. Audio depends on immediate playback availability. Restart MiniOS closes MiniOS windows and previews the intro silently. Today’s close box dismisses it for this desktop. Show at startup sets the preference for future tabs.

## Mini Navigator

Double-click **Mini Navigator** or use Start, the Apple menu, or the OS/Coto dock. The Home page lists local MiniOS folders. **Go live** loads a public HTTP(S) page in a script-disabled, sandboxed frame. Back and Forward track the addresses launched from Navigator. The extension cannot inspect clicks inside a third-party frame. Use **Open in Brave** for sites that decline embedding, require JavaScript, or need their own navigation.

Choose a UTC date and time and press **Find capture** to look up the nearest capture using the [Internet Archive availability API](https://archive.org/help/wayback_api.php). The report distinguishes the requested date from the returned capture. A timeout or an empty result leaves a dated Wayback link. The browser gallery offers dated links to NCSA Mosaic, Netscape, Internet Explorer and Mozilla. The chrome is a simulation. The archive controls availability and the fidelity of each replay.

- Only explicit archive actions send the selected public web address and UTC time to Wayback. No archive scans of bookmarks, history, or open tabs run in the background. Avoid entering confidential addresses. Local checks use [IANA root labels](https://data.iana.org/TLD/tlds-alpha-by-domain.txt) and exclude private names, IP literals, credentials, custom ports and archive queries. They cannot detect a public-looking domain that resolves differently on a private network.
- Navigator stores favorites and up to 100 recent destinations separately in local browser storage. Remove individual entries on the corresponding shelf. The existing MiniOS JSON export covers the desktop data only.
- Click Clippy for a short help tip and one wave. Reduced motion suppresses the wave. **Hide Clippy** persists until **Tips → Show Clippy**. **Play voice** reads only the built-in tip using a local English voice. Use **Stop** to interrupt it. No voice plays automatically. See the [sprite attribution](assets/navigator/NOTICE.md) and [upstream notice](assets/navigator/LICENSE.txt).

## Shell profiles

Run `shell dos`, `shell powershell`, `shell bash`, `shell zsh`, or `shell coto`. These profiles work with MiniOS objects. They do not execute native commands. Use `dir` in DOS or `Get-ChildItem` in PowerShell.

Coto Shell (CS) adapts the local mdgs prompt and editor. Try `list |> filter type eq folder |> count`, `guide`, `check`, or `run`. Right Arrow at the end accepts a local suggestion. Enter submits only the current buffer. Up and Down recall session history. Ctrl+C cancels and Ctrl+L clears output.

The status row shows a browser-side tier hint, the object pipeline, Cmd activity, Ctx, the last command duration and session time. Unknown totals and context show `--`. Tier hints are descriptive. There is no native mdgs execution, host filesystem access, Hermes telemetry, or model inference.

## Saving and testing

Each new tab loads the saved desktop. Open desktops keep their working copies until reload. The extension worker serializes writes and merges changes against each tab’s last saved copy. If two tabs edit the same document, look under **Notepad → File → Recovered copies** in the tab that saved last or a fresh tab. These copies are included in exported notes. An older tab cannot undo a reset. Copy out pending work before reloading if a storage warning appears.

Use the arrow keys, Home, End, Enter and Escape in launcher and application menus. In Mini Navigator, Back shows a previously verified capture time without contacting the archive again. Choose **Preview this capture** to reconnect.

Run `node --test tests/*.test.cjs` after building for worker, storage and archive regressions. With `playwright-core` available, `node tests/brave.cjs` runs an optional muted, headless smoke test in a disposable profile. Set `BRAVE_PATH` outside the standard macOS installation. The smoke test uses simulated archive responses.

## OS/Coto

OS/Coto is the third style: OS/2 Warp's instincts with the decoration stripped out — square windows, one hairline
border, solid fills, and a single root. Its shape follows the OS/Coto directory model:

```text
/
├── System/     immutable OS core, replaced whole on update
├── Software/   self-contained application bundles
├── Users/      isolated profiles, per-app data sandboxes
├── Drives/     named hardware mounts, never a drive letter
└── Config/     plain-text global settings
```

No registry, no `C:\`, no `/etc` or `/var`, and no application scattered across `/usr/bin`, `/lib`, and `/share`.
The style follows the same rule in the interface: folder windows address paths as `/Daily`, and items are named as
Workplace Shell objects.

Instead of a taskbar it runs a workstation shell, built by `src/cotoshell.ts`:

- A **status strip** of panels — MAIN, DRIVERS, SYSTEMS, NETWORK — over a large clock. Every reading is live: uptime
  since the desktop came up, the terminal's loaded command modules, the machine's own memory and cores, and the
  link state and speed the browser reports.
- A **menu bar** carrying the OS/Coto mark, which opens the launcher, then File, Edit, View, Go, Windows, and Help.
- **Nine workspaces** at the right of that bar. Each window belongs to the workspace it opened on; a number with a
  mark under it is holding windows, and the Windows menu lists whatever is on the current one.
- A **launch dock** across the foot of the screen: File Manager, Web Browser, Notes, Terminal, Text Editor, and
  Control Panel, each with a lamp that lights while the app is running. A dock click restores that app before it
  opens a second copy. Beside it are the active-task readout, the shell badge, the CAPS / NUM / SCRL lamps, and the
  system-sound switch.
- Maximise a window and the strip folds down to the mark and the menu bar, and the dock steps out of the way.

Type `layout` in any terminal for the tree, or `layout objects`, `layout vm`, `layout runtime`, `layout fs`, and
`layout all` for the design notes tracing each idea back to OS/2 Warp 4. Those notes describe the OS/Coto concept;
the desktop itself only borrows its look.

## Coto Ecosystem

MiniEditor and Coto Shell now teach and execute the current browser-safe part of
Coto v0. The primary example uses the new Markdown-first data contract:

```coto
# Struct: MiniOS_Session
- string system = "MiniOS/Coto"
- bool ready = FIRE
---
func int main() {
    display(MiniOS_Session.system .. " ready: " .. MiniOS_Session.ready .. "\\n");
    return 0;
}
```

The integrated subset understands Markdown headings and typed fields, the
`---` execution handoff, qualified field reads and assignments, and the
Spanglish-Latin aliases `entero`, `texto`, `vacuo`, `functio`,
`retornar`, `imprimir`, `IDENTIFICACION`, `DATUM`, and
`PROCEDIMIENTO`. Load the examples with `coto sample hello`, `coto sample data`,
or `coto sample spanglish`; use `check` before `run`.

This remains a local browser-hosted learning subsystem. The reference compiler's
float/`simmer` path and checked x86_64 ELF kernel image are separate native
subsets. A UEFI loader and boot are still unverified, and `makefirst`,
source-level `COPY`, and `.vmcoto` containment remain roadmap concepts.

See [INSTALL.md](INSTALL.md) for extension installation and backup details.

## Copyright & Trademark Disclaimer

MiniOS Classic is an independent fan project. It is not affiliated with, endorsed by, or sponsored by Microsoft Corporation, Apple Inc., or Google LLC.

- **Trademarks:** Microsoft, Windows, and Windows 95 are trademarks of Microsoft Corporation. Apple, Macintosh, and Mac OS are trademarks of Apple Inc. Chrome is a trademark of Google LLC. All other trademarks belong to their respective owners. They are used here only to describe the look the project recreates.
- **Copyrighted artwork:** The Windows logo, Windows 95 icons and wallpapers, and the Mac OS 9 artwork in this repository are the property of their respective copyright holders. They are included for nostalgic, non-commercial purposes, are **not** covered by this project's licenses, and **you are legally not allowed to use any Windows/Microsoft trademarks or copyrighted assets without Microsoft's explicit permission** (nor Apple's without Apple's permission). See [BRIEF.md](./BRIEF.md) section 6 for the full list.
- **Removal requests:** If you own any of this material and want it removed, please [open an issue](../../issues) and it will be taken down.

## License

<p>
  <a href="./BRIEF.md">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./licenses/brief-logo-dark.svg">
      <source media="(prefers-color-scheme: light)" srcset="./licenses/brief-logo.svg">
      <img alt="BRIEF — Baseline Rights, Intent, and Explanation File" src="./licenses/brief-logo.svg" width="260">
    </picture>
  </a>
</p>

> **SOURCE CODE DISCLOSURE NOTICE:**  
> You **CAN** use, modify, and integrate this code into private or commercial projects **without showing your source code**, as long as you keep the original copyright and license notices.

> **TRADEMARK & COPYRIGHT CAVEAT:**  
> You are legally **NOT** allowed to use any **Microsoft / Windows** trademarks or copyrighted assets (including the Windows logo, Windows 95 icons, or wallpapers) without Microsoft's explicit permission. Remove or replace third-party assets before redistributing.

This project's original code is dual-licensed under **[MIT / Apache-2.0]** (choose the permissive track that fits your use case).

**Before you use this code:**
- **Commercial & internal use:** Permitted under all tracks *(original code only)*.
- **Closed-source distribution:** Permitted under **MIT** and **Apache 2.0** (no source code disclosure required).
- **Attribution & notices:** You must retain the original copyright and license notices (and document modified files under Apache 2.0).
- **Warranty:** Provided "as-is" with no liability.
- **Not covered:** Microsoft/Windows trademarks and copyrights (the Windows logo used by the "Classic Flag" wallpaper, the Windows 95 icons, and `Wallpaper/`) and the Mac OS 9 artwork in `assets/mac/` belong to their respective owners and are **not** licensed here—you may not legally use them without their owners' explicit permission (see [BRIEF.md](./BRIEF.md) section 6).

👉 **[Read BRIEF.md](./BRIEF.md)** for the full plain-English compliance breakdown and track comparison before integrating this project.  
⚖️ **Official Legal Texts:** [MIT](./licenses/MIT.txt) | [Apache 2.0](./licenses/APACHE-2.0.txt)
