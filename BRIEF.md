<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./licenses/brief-logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./licenses/brief-logo.svg">
    <img alt="BRIEF — Baseline Rights, Intent, and Explanation File" src="./licenses/brief-logo.svg" width="320">
  </picture>
</p>

> **SOURCE CODE DISCLOSURE NOTICE:**  
> You **CAN** use, modify, and integrate this code into private or commercial projects **without showing your source code**, as long as you keep the original copyright and license notices.

> **TRADEMARK & COPYRIGHT CAVEAT:**  
> You are legally **NOT** allowed to use any **Microsoft / Windows** trademarks or copyrighted assets (including the Windows logo, Windows 95 icons, or wallpapers) without Microsoft's explicit permission. Those assets are **not** covered by the `MIT` or `Apache-2.0` tracks—remove or replace them before redistributing.

# BRIEF — Baseline Rights, Intent, & Explanation File
**Project:** WebOS95  
**Source Revision:** [`4b763ff680d8`](https://github.com/Nostalgintosh/WebOS95/tree/4b763ff680d839569b999c4f95120905edcdab5a)  
**Version (MiniOS Classic browser extension):** [`1.3.0`](https://github.com/Nostalgintosh/WebOS95/blob/4b763ff680d839569b999c4f95120905edcdab5a/manifest.json#L5)  
**Version (MiniOS Classic npm package):** [`1.3.0`](https://github.com/Nostalgintosh/WebOS95/blob/4b763ff680d839569b999c4f95120905edcdab5a/package.json#L3)  
**Copyright:** Copyright (c) 2026 Nostalgintosh  
**Available License Tracks:** `MIT` | `Apache-2.0`  
**SPDX Expression:** `MIT OR Apache-2.0`  
**Governing Legal Text:** [Repository notice](https://github.com/Nostalgintosh/WebOS95/blob/4b763ff680d839569b999c4f95120905edcdab5a/LICENSE) | [MIT](https://github.com/Nostalgintosh/WebOS95/blob/4b763ff680d839569b999c4f95120905edcdab5a/licenses/MIT.txt) | [Apache-2.0](https://github.com/Nostalgintosh/WebOS95/blob/4b763ff680d839569b999c4f95120905edcdab5a/licenses/APACHE-2.0.txt)  
**Third-Party Notices:** [Navigator sprite provenance](https://github.com/Nostalgintosh/WebOS95/blob/4b763ff680d839569b999c4f95120905edcdab5a/assets/navigator/NOTICE.md) | [OpenClippy notice](https://github.com/Nostalgintosh/WebOS95/blob/4b763ff680d839569b999c4f95120905edcdab5a/assets/navigator/LICENSE.txt) | [MacOS9-icons MIT notice](https://github.com/Nostalgintosh/WebOS95/blob/4b763ff680d839569b999c4f95120905edcdab5a/assets/mac/LICENSE)

---

## 1. Purpose of This File
This repository's original source code is dual-licensed under permissive licenses (`MIT` and `Apache-2.0`). Before integrating this code into commercial, internal, or distributed software, adopting teams are expected to review the obligations of the specific license track they intend to use **and** respect the third-party trademark/copyright exclusions listed in Section 6.

> **Legal Notice:** This `BRIEF.md` file is a plain-English compliance summary and does not replace or modify the legal text of the underlying OSI-approved licenses. It is non-binding. In the event of a conflict, the official license text in `/licenses/` governs.

---

## 2. Proprietary & Public Use Breakdown

Both available tracks are **permissive**—there is no copyleft or source-code disclosure requirement for the project's original code:

### 🔒 Can Be Made Proprietary (Permissive Tracks: `MIT`, `Apache-2.0`)
- You **can** use, modify, and integrate this code into closed-source, private, or commercial products.
- You **do not** have to release or share your own source code.
- **Your obligation:** Keep the original copyright and license notices (and document modified files + preserve `NOTICE` if using Apache 2.0), and **do not** reuse third-party Microsoft/Windows trademarks or copyrighted artwork without explicit permission from their owners.

---

## 3. License Track Comparison Matrix

| Obligation / Right | MIT (`MIT`) | Apache 2.0 (`Apache-2.0`) |
| :--- | :--- | :--- |
| **Commercial Use** | Permitted *(original code only)* | Permitted *(original code only)* |
| **Closed-Source Distribution** | Permitted *(original code only)* | Permitted *(original code only)* |
| **Explicit Patent Grant** | No (Implied at best) | **Yes** (Includes patent retaliation) |
| **State Changes Required** | No | **Yes** (Document modified files) |
| **Attribution / Notice** | Retain copyright & license | Retain copyright, license, & `NOTICE` |
| **Third-Party Trademarks / Artwork** | **Not granted** | **Not granted** |
| **Liability / Warranty** | None (As-Is) | None (As-Is) |

---

## 4. Track-Specific Breakdown ("The Fine Print")

### Track A: MIT License
* **Best for:** Teams wanting minimal friction and maximum flexibility.
* **What you must actually do:** Include the original copyright notice and the full MIT permission notice in all copies or substantial portions of the software.
* **What you do NOT get:** An explicit patent grant, trademark rights, or any rights to third-party copyrighted assets (such as Microsoft/Windows logos, icons, or wallpapers).

### Track B: Apache License 2.0
* **Best for:** Enterprise teams requiring explicit patent protection.
* **What you must actually do:**
  1. Preserve the `LICENSE` and any `NOTICE` text file in distributions.
  2. Add prominent notices to any files you modify, stating that you changed them.
* **Watch out for:** The patent termination clause—if you sue any entity alleging this project infringes a patent, your patent licenses under Apache 2.0 for this project terminate as of the date that lawsuit is filed.
* **What you do NOT get:** Trademark rights (Section 6) or any rights to third-party copyrighted assets; Microsoft/Windows trademarks and copyrights are strictly excluded.

---

## 5. Internal Adoption Declaration

Adopting teams may copy this block into their own records to document which track they chose. It is a record-keeping aid, not a contract with the copyright holder.

```text
Project adopted:        WebOS95
Source / version:       ____________________________ (commit or release)
License track chosen:   [ ] MIT   [ ] Apache-2.0
Intended use:           [ ] Internal only
                        [ ] Distributed, closed-source
                        [ ] Distributed, open-source
Notices retained:       [ ] Copyright and license text kept with all copies
Modified files marked:  [ ] Yes   [ ] Not applicable (MIT, or unmodified)
Third-party assets:     [ ] Removed/replaced Microsoft/Windows trademarks & artwork (or obtained explicit permission)
Reviewed by / date:     ____________________________
```

---

## 6. Project-Specific Notes

* **What the tracks cover:** The extension's own code and files: `src/`, `web95.js`, `index.html`, `themes.css`, `manifest.json`, the build configuration, `assets/coto/`, `assets/mac/mac-os-9-wallpaper.svg`, and the extension icon in `icons/app/` (original artwork, drawn by `icons/app/make_icon.py`).
* **Not covered by these tracks (explicit permission required):**
  * **Windows trademarks & copyrights:** You are legally **not** allowed to use any Microsoft or Windows trademarks or copyrighted assets without Microsoft's explicit permission.
  * `Windows_Logo_(1992-2001).svg` is the Windows logo, a Microsoft trademark. It is used only by the "Classic Flag" wallpaper preset.
  * `assets/*.ico` are Windows 95 icons, copyrighted by Microsoft.
  * `Wallpaper/` holds Windows wallpapers (Microsoft), two images of unknown origin, and `Wallpaper.htm`, a saved Reddit web page. None of it is licensed here.
  * `assets/mac/*.png` come from the `MacOS9-icons` collection (MIT, Bearz314/Warmwolf; see `assets/mac/LICENSE` and `assets/mac/README.md`). The underlying Mac OS 9 artwork is Apple's.
* **Third-party code:** None bundled. The build uses TypeScript and esbuild as development tools only.
