// Story content, glyph art and points of interest for the drowned city of Thalassara

export type GlyphId = "wave" | "eye" | "spiral" | "sun" | "trident";

function spiralPath() {
  let d = "";
  for (let i = 0; i <= 90; i++) {
    const t = i / 90;
    const a = t * Math.PI * 5.2;
    const r = 4 + t * 40;
    const x = 50 + Math.cos(a) * r;
    const y = 50 + Math.sin(a) * r;
    d += (i === 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(1) + " ";
  }
  return d;
}

// Stroke-only glyphs drawn in a 100x100 box. Used both by the DOM (SVG) and by canvas textures (Path2D).
export const GLYPH_PATHS: Record<GlyphId, string> = {
  wave: "M8 34 Q21 14 34 34 T60 34 T86 34 M8 56 Q21 36 34 56 T60 56 T86 56 M8 78 Q21 58 34 78 T60 78 T86 78",
  eye: "M6 50 Q50 8 94 50 Q50 92 6 50 Z M36 50 A14 14 0 1 0 64 50 A14 14 0 1 0 36 50 M46 50 A4 4 0 1 0 54 50 A4 4 0 1 0 46 50",
  spiral: spiralPath(),
  sun: "M36 50 A14 14 0 1 0 64 50 A14 14 0 1 0 36 50 M50 8 V26 M50 74 V92 M8 50 H26 M74 50 H92 M20 20 L33 33 M67 67 L80 80 M80 20 L67 33 M33 67 L20 80",
  trident: "M50 94 V26 M26 10 V38 Q26 56 50 56 Q74 56 74 38 V10 M50 56 V6 M17 22 L26 8 L35 22 M41 20 L50 4 L59 20 M65 22 L74 8 L83 22",
};

export interface SymbolDef {
  id: GlyphId;
  name: string;
  place: string;
  hint: string;
  lore: string;
}

export const SYMBOLS: SymbolDef[] = [
  {
    id: "wave",
    name: "The Wave",
    place: "Temple of Tides",
    hint: "Behind the altar of the western temple, the sea once wrote its first word upon the stone.",
    lore: "The first seal: the sign of the Tide, which gives and takes in equal measure.",
  },
  {
    id: "eye",
    name: "The Eye",
    place: "The Colossus",
    hint: "The giant still watches. Look at what he stands upon, from the side he turned away.",
    lore: "The second seal: the Watcher. Nothing in Thalassara was ever done unseen.",
  },
  {
    id: "spiral",
    name: "The Spiral",
    place: "Courtyard of the Eastern Hall",
    hint: "Where pilgrims once washed their hands, a fallen stone remembers the shape of the deep.",
    lore: "The third seal: the Spiral, the road that leads inward and never ends.",
  },
  {
    id: "sun",
    name: "The Sun",
    place: "Apse of the Bell Church",
    hint: "Walk behind the northern church, where the sun last rose. The east wall remembers.",
    lore: "The fourth seal: the Sun the city gave up, so that its people might live.",
  },
  {
    id: "trident",
    name: "The Trident",
    place: "The Glimmering Grotto",
    hint: "In the lesser cave to the north-east, crystals light a king's sign upon the wall.",
    lore: "The fifth seal: the King's Trident, which commands every tide.",
  },
];

export interface RelicDef {
  id: string;
  name: string;
  place: string;
  lore: string;
  hint: string;
  secret?: boolean;
}

export const RELICS: RelicDef[] = [
  {
    id: "tablet",
    name: "The Oracle's Tablet",
    place: "Temple of Tides",
    lore:
      "The carved lines slowly rearrange as you read. Thalassara was never swallowed by a flood. It was lowered, deliberately, by priests who foresaw that the surface would burn. Five seals guard the Sunken Vault, where the city left its final gift for whoever would be curious enough to come.",
    hint: "An altar still glows in the western temple.",
  },
  {
    id: "astrolabe",
    name: "Astrolabe of Wandering Stars",
    place: "Eastern Hall",
    lore:
      "Brass rings, etched with constellations that match no sky above or below. The astronomers of Thalassara charted a sea of stars they could no longer see, and the last mark points north-west, to a cave where the water is perfectly still.",
    hint: "Brass glints in the courtyard of the eastern hall.",
  },
  {
    id: "chalice",
    name: "Chalice of Quiet Water",
    place: "The Bell Church",
    lore:
      "Nine centuries under the sea, and the chalice still holds a mouthful of fresh, sweet water. The choir's last hymn was a single word, repeated until the bells fell silent: 'Descend'. They sang it as an invitation, not a warning.",
    hint: "Beneath the broken roof of the northern church, something shines.",
  },
  {
    id: "crown",
    name: "Crown of the Drowned King",
    place: "The Colossus",
    lore:
      "It fell from the giant's head when he toppled, and no one has dared to lift it since. The inscription inside reads: 'I ruled the sea by listening to it.' The Drowned King's greatest secret was that he never gave a single order.",
    hint: "The giant's fallen head lies in the plaza. Something lies beside it.",
  },
  {
    id: "mask",
    name: "Mask of the Tide-Priest",
    place: "The Fallen Sentinel",
    lore:
      "A golden face with calm, closed eyes. Tide-priests wore it during the Night of Lowering, so that the people would see only serenity as the sky closed above them. Behind the left eye, scratched small: 'We were afraid. We went anyway.'",
    hint: "Two stone legs stand alone between the plaza and the eastern reef.",
  },
  {
    id: "amphora",
    name: "Amphora of Glowing Brine",
    place: "The Old Avenue",
    lore:
      "Sealed with wax and sea-glass. The brine inside gives off a faint blue light, the same bioluminescent bloom that now lives in the reefs. It seems the city's last gardeners scattered it on purpose.",
    hint: "A jar rests where the old avenue meets the plaza.",
  },
  {
    id: "orb",
    name: "Lantern of the Deep",
    place: "The Glimmering Grotto",
    lore:
      "A sphere of living light, humming a note too low to hear. When the Tide-priests sealed the vault, they left this lantern burning so that every traveller would know: the way forward is never completely dark.",
    hint: "Deep within the north-eastern cave, a light has never gone out.",
  },
  {
    id: "pearl",
    name: "Heart-Pearl of the Reef",
    place: "The Southwest Reef",
    lore:
      "It opens only when the reef is awake. The pearl is warm, and pulses in time with your own heartbeat. Thalassara's gardeners believed that a reef is a single creature, and that this pearl is where it keeps its memory of the city.",
    hint: "Wake the reef. Touch its corals until the sea itself takes notice.",
    secret: true,
  },
];

export const TREASURE = {
  title: "The Treasure of Thalassara",
  text:
    "Gold the sea has polished for nine hundred years. Gems still warm with their own light. And a final inscription on the chest: 'The real treasure was the descent.' You have uncovered the secrets of the drowned city.",
};

export interface PoiDef {
  id: string;
  name: string;
  caption: string;
}

export const WHISPERS = [
  "The water holds its breath. Something glimmers in the ruins.",
  "Touch the coral. The reef remembers how to glow.",
  "Relics hum when you are near. Click one to hear its story.",
  "Five symbols sleep in stone. Move close, and they shimmer.",
  "A sealed vault waits in the north-western cave.",
];

export const CORAL_PALETTE = [
  "#ff4f9a",
  "#ff7a3d",
  "#b45cff",
  "#2ee6c8",
  "#ff5a5a",
  "#6bff9e",
  "#4db8ff",
  "#ffd24d",
];
