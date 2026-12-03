# MiniOS Classic

[![BRIEF: Proprietary-Safe](https://img.shields.io/badge/BRIEF-Proprietary--Safe%20%28No%20Source%20Disclosure%29-2EA44F?style=flat-square)](./BRIEF.md)

MiniOS Classic is a lightweight, local-first new-tab desktop with two switchable personalities:

- **MiniOS 95** — Windows 95 chrome, taskbar, icons, and wallpaper presets.
- **MiniOS 9** — Mac OS 9 Platinum chrome, menu bar, icons, and wallpaper presets.

Both styles use the same folders, bookmarks, notes, editor document, terminal, and settings. Switching the appearance never creates a second copy of the user's data.

## Technology

- TypeScript compiled to one local JavaScript bundle
- Native DOM and browser APIs; no UI framework or runtime dependency
- CSS theme profiles selected with `data-os="win95"` or `data-os="macos9"`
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

`npm run build` type-checks the project and bundles `src/main.ts` into `web95.js`. Reload the unpacked extension after rebuilding.

## Architecture

| Path | Purpose |
|---|---|
| `src/types.ts` | Shared state, filesystem, icon, and theme types |
| `src/themes.ts` | Windows 95 and Mac OS 9 profiles, labels, icons, and presets |
| `src/storage.ts` | Asynchronous extension storage and legacy migration |
| `src/dom.ts` | Typed native-DOM helpers |
| `src/main.ts` | Window manager, apps, terminal, settings, and boot flow |
| `themes.css` | Shared component additions and Mac OS 9 Platinum overrides |
| `index.html` | Static shell and Windows 95 baseline styles |
| `web95.js` | Generated browser bundle; do not edit by hand |

## Switching desktops

Open **Settings / Control Panels → Desktop style**, or use the terminal:

```text
theme win95
theme macos9
```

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
