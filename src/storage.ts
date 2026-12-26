import type { MiniOSState } from "./types";

const STORAGE_KEY = "minios.state.v2";
const SEEN_KEY = "minios.onboarding.seen.v2";
const LEGACY_KEY = "web95.state.v1";

interface ExtensionStorageArea {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

function extensionStorage(): ExtensionStorageArea | null {
  const candidate = (globalThis as typeof globalThis & {
    chrome?: { storage?: { local?: ExtensionStorageArea } };
  }).chrome?.storage?.local;
  return candidate ?? null;
}

function readLegacyState(): Partial<MiniOSState> | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    return raw ? JSON.parse(raw) as Partial<MiniOSState> : null;
  } catch {
    return null;
  }
}

export function normalizeState(stored: Partial<MiniOSState> | null, defaults: MiniOSState): MiniOSState {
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
    npp: { ...defaults.npp, ...(stored.npp ?? {}) },
    iconPos: stored.iconPos ?? {},
    coto: {
      ...defaults.coto,
      ...(stored.coto ?? {}),
      accent: cotoAccent === "coral" || cotoAccent === "mint" || cotoAccent === "orbit" ? cotoAccent : defaults.coto.accent,
      captures: Array.isArray(stored.coto?.captures) ? stored.coto.captures : defaults.coto.captures,
    },
  };
}

export interface StateStore {
  load(): Promise<MiniOSState>;
  save(state: MiniOSState): Promise<void>;
  clear(): Promise<void>;
  hasSeenOnboarding(): Promise<boolean>;
  markOnboardingSeen(): Promise<void>;
}

export function createStateStore(createDefaults: () => MiniOSState): StateStore {
  const storage = extensionStorage();

  let generation=0;
  let baseline:MiniOSState;
  async function send(action:string,fields={}){
    const response=await chrome.runtime.sendMessage({type:"desktop",action,...fields});
    if(!response || response.error) throw Error(response?.error || "Storage unavailable");
    return response;
  }

  return {
    async load() {
      const defaults=createDefaults(),legacy=readLegacyState();
      if(!storage) return normalizeState(legacy,defaults);
      const result=await send("load",{defaults,legacy});
      generation=result.generation;
      baseline=structuredClone(result.state);
      if(result.migrated) localStorage.removeItem(LEGACY_KEY);
      return result.state;
    },

    async save(state) {
      if(!storage){localStorage.setItem(LEGACY_KEY,JSON.stringify(state));return;}
      const edit=structuredClone(state);
      const {recovered}=await send("save",{generation,base:baseline,edit});
      baseline=edit;
      Object.assign(state.notes,recovered);
      Object.assign(baseline.notes,recovered);
      if(Object.keys(recovered).length) window.dispatchEvent(new Event("minios-recovered"));
    },

    async clear() {
      if (storage) await send("clear");
      try {
        localStorage.removeItem(LEGACY_KEY);
        localStorage.removeItem(`${LEGACY_KEY}.seen`);
      } catch {
        // Storage can be unavailable for loose files in hardened browser modes.
      }
    },

    async hasSeenOnboarding() {
      if (storage) {
        const result = await storage.get(SEEN_KEY);
        return result[SEEN_KEY] === true;
      }
      try {
        return localStorage.getItem(`${LEGACY_KEY}.seen`) === "1";
      } catch {
        return true;
      }
    },

    async markOnboardingSeen() {
      if (storage) {
        await storage.set({ [SEEN_KEY]: true });
        return;
      }
      try {
        localStorage.setItem(`${LEGACY_KEY}.seen`, "1");
      } catch {
        // The application remains usable without the onboarding marker.
      }
    },
  };
}
