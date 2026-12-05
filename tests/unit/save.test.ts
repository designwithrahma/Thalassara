import { describe, it, expect } from "vitest";
import { validateSave, defaults } from "../../src/scene/save";
import { SYMBOLS } from "../../src/scene/content";
const fixture = () => ({
  version: 2,
  relics: [],
  symbols: [],
  corals: [],
  settings: defaults(),
});
describe("versioned expedition save", () => {
  it("rejects malformed and unknown versions", () => {
    for (const raw of [null, {}, "bad", { version: 1 }, []])
      expect(validateSave(raw)).toBeNull();
  });
  it("filters and deduplicates IDs", () => {
    const s = validateSave({
      ...fixture(),
      relics: ["pearl", "pearl", "fake"],
      symbols: ["eye", "eye", "fake"],
      corals: [0, 0, -1, 1, Infinity, 999, "2"],
    })!;
    expect(s.relics).toEqual(["pearl"]);
    expect(s.symbols).toEqual(["eye"]);
    expect(s.corals).toEqual([0, 1]);
  });
  it("cannot unlock the vault or treasure without five seals", () => {
    const s = validateSave({ ...fixture(), vault: true, treasure: true })!;
    expect(s.vault).toBe(false);
    expect(s.treasure).toBe(false);
  });
  it("restores earned vault even if interrupted before cinematic", () => {
    expect(
      validateSave({ ...fixture(), symbols: SYMBOLS.map((s) => s.id) })?.vault,
    ).toBe(true);
  });
  it("restores earned pearl regardless of interrupted cinematic", () => {
    expect(
      validateSave({
        ...fixture(),
        corals: Array.from({ length: 12 }, (_, i) => i),
      })?.pearl,
    ).toBe(true);
  });
  it("repeated coral IDs cannot unlock pearl", () => {
    expect(
      validateSave({ ...fixture(), corals: Array(12).fill(0) })?.pearl,
    ).toBe(false);
  });
  it("rejects non-finite unsafe camera poses", () => {
    for (const p of [
      [NaN, 3, 0],
      [0, -9, 0],
      [999, 3, 0],
      [0, 90, 0],
    ])
      expect(
        validateSave({ ...fixture(), pose: { position: p, target: [0, 0, 0] } })
          ?.pose,
      ).toBeNull();
  });
  it("clamps audio and rejects invalid settings", () => {
    const s = validateSave({
      ...fixture(),
      settings: {
        quality: "impossible",
        volume: 20,
        effects: -1,
        ambient: NaN,
        sensitivity: Infinity,
      },
    })!.settings;
    expect(s.quality).toBe("auto");
    expect(s.volume).toBe(1);
    expect(s.effects).toBe(0);
    expect(s.ambient).toBe(0.7);
    expect(s.sensitivity).toBe(1);
  });
  it("bounds location metadata", () => {
    expect(
      validateSave({
        ...fixture(),
        locations: [{}, "Central Plaza", "Central Plaza", "x".repeat(100)],
      })?.locations,
    ).toEqual(["Central Plaza"]);
  });
});
