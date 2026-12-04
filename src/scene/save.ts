import { RELICS, SYMBOLS } from "./content";
export const SAVE_KEY = "thalassara.expedition.v2";
export type Quality = "auto" | "low" | "medium" | "high" | "ultra";
export interface Settings {
  quality: Quality;
  muted: boolean;
  volume: number;
  ambient: number;
  effects: number;
  reducedMotion: boolean;
  sensitivity: number;
}
export interface SaveData {
  version: 2;
  relics: string[];
  symbols: string[];
  corals: number[];
  pearl: boolean;
  vault: boolean;
  treasure: boolean;
  locations: string[];
  pose: { position: number[]; target: number[] } | null;
  settings: Settings;
}
export const defaults = (): Settings => ({
  quality: "auto",
  muted: false,
  volume: 0.7,
  ambient: 0.7,
  effects: 0.8,
  reducedMotion:
    typeof matchMedia !== "undefined" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches,
  sensitivity: 1,
});
const unique = (v: unknown, valid: (x: unknown) => boolean): unknown[] =>
  Array.isArray(v) ? [...new Set(v.filter(valid))] : [];
const vec = (v: unknown): v is number[] =>
  Array.isArray(v) &&
  v.length === 3 &&
  v.every(
    (n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 180,
  );
const unit = (v: unknown, d: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d;
export function validateSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== 2) return null;
  const symbols = unique(r.symbols, (x) =>
    SYMBOLS.some((s) => s.id === x),
  ) as string[];
  const corals = unique(
    r.corals,
    (x) => Number.isInteger(x) && Number(x) >= 0 && Number(x) < 208,
  ) as number[];
  const relics = unique(r.relics, (x) =>
    RELICS.some((s) => s.id === x),
  ) as string[];
  const pearl = corals.length >= 12 || relics.includes("pearl");
  const vault = symbols.length === 5;
  const s = (
    r.settings && typeof r.settings === "object" ? r.settings : {}
  ) as Partial<Settings>;
  const d = defaults();
  const pose = r.pose as SaveData["pose"];
  return {
    version: 2,
    relics,
    symbols,
    corals,
    pearl,
    vault,
    treasure: vault && r.treasure === true,
    locations: unique(
      r.locations,
      (x) => typeof x === "string" && x.length < 80,
    ).slice(0, 20) as string[],
    pose:
      pose &&
      vec(pose.position) &&
      vec(pose.target) &&
      pose.position[1] >= 0.9 &&
      pose.position[1] <= 70
        ? pose
        : null,
    settings: {
      quality: ["auto", "low", "medium", "high", "ultra"].includes(
        s.quality ?? "",
      )
        ? s.quality!
        : "auto",
      muted: s.muted === true,
      volume: unit(s.volume, d.volume),
      ambient: unit(s.ambient, d.ambient),
      effects: unit(s.effects, d.effects),
      reducedMotion:
        typeof s.reducedMotion === "boolean"
          ? s.reducedMotion
          : d.reducedMotion,
      sensitivity:
        typeof s.sensitivity === "number" &&
        s.sensitivity >= 0.3 &&
        s.sensitivity <= 2
          ? s.sensitivity
          : 1,
    },
  };
}
export function loadSave(): SaveData | null {
  try {
    return validateSave(JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null"));
  } catch {
    return null;
  }
}
export function writeSave(save: SaveData): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* storage may be unavailable */
  }
}
