import * as THREE from "three";
import { GLYPH_PATHS, GlyphId } from "./content";
import { mulberry32 } from "./noise";

function tileNoise(x: number, y: number, p: number, seed: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const h = (a: number, b: number) => {
    a = ((a % p) + p) % p;
    b = ((b % p) + p) % p;
    let n = Math.imul(a + seed * 57, 374761393) + Math.imul(b, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const a = h(ix, iy);
  const b = h(ix + 1, iy);
  const c = h(ix, iy + 1);
  const d = h(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Seamless grayscale detail map (grain + cracks) sampled triplanar in world space */
export function makeDetailTexture(size = 256): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let n = 0;
      let amp = 0.5;
      let tot = 0;
      for (let o = 0; o < 5; o++) {
        const p = 4 << o;
        n += amp * tileNoise(u * p, v * p, p, o + 3);
        tot += amp;
        amp *= 0.55;
      }
      n /= tot;
      // ridged cracks
      const r1 = 1 - Math.abs(2 * tileNoise(u * 6, v * 6, 6, 21) - 1);
      const r2 = 1 - Math.abs(2 * tileNoise(u * 14, v * 14, 14, 33) - 1);
      const crack = Math.max(0, r1 - 0.9) * 6 + Math.max(0, r2 - 0.93) * 8;
      let val = 0.42 + n * 0.8 - Math.min(0.3, crack * 0.6);
      val = Math.max(0, Math.min(1, val));
      const i = (y * size + x) * 4;
      const g = Math.round(val * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = g;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  return t;
}

export function makeSoftSprite(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,0.7)");
  g.addColorStop(0.5, "rgba(255,255,255,0.18)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeBubbleSprite(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 14, 32, 32, 30);
  g.addColorStop(0, "rgba(180,240,255,0.04)");
  g.addColorStop(0.8, "rgba(200,245,255,0.35)");
  g.addColorStop(1, "rgba(220,250,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = "rgba(235,252,255,0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(32, 32, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.ellipse(23, 22, 6, 3.5, -0.7, 0, Math.PI * 2);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Glowing carved glyph in a ring. White on transparent, tinted by material colour. */
export function makeGlyphTexture(glyph: GlyphId): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#fff";
  ctx.shadowColor = "#fff";
  ctx.shadowBlur = 14;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 128, 106, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(36, 36);
  ctx.scale(1.84, 1.84);
  ctx.lineWidth = 4.5;
  const p = new Path2D(GLYPH_PATHS[glyph]);
  ctx.stroke(p);
  ctx.stroke(p);
  ctx.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Faded mosaic for the central plaza floor */
export function makeMosaicTexture(): THREE.Texture {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const rnd = mulberry32(77);
  ctx.clearRect(0, 0, S, S);
  const cx = S / 2;
  const rings = [
    { r: 500, w: 26, col: "#8a7a5a" },
    { r: 462, w: 8, col: "#3a6a78" },
    { r: 420, w: 40, col: "#2f6678" },
    { r: 370, w: 10, col: "#b79c63" },
    { r: 300, w: 60, col: "#6d6850" },
    { r: 230, w: 12, col: "#b79c63" },
    { r: 170, w: 40, col: "#2c5d70" },
  ];
  // base disc
  ctx.fillStyle = "#4b5a58";
  ctx.beginPath();
  ctx.arc(cx, cx, 504, 0, Math.PI * 2);
  ctx.fill();
  for (const r of rings) {
    ctx.strokeStyle = r.col;
    ctx.lineWidth = r.w;
    ctx.beginPath();
    ctx.arc(cx, cx, r.r - r.w / 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // tesserae ticks
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    ctx.strokeStyle = i % 2 ? "#c7b27a" : "#2d6174";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 310, cx + Math.sin(a) * 310);
    ctx.lineTo(cx + Math.cos(a) * 350, cx + Math.sin(a) * 350);
    ctx.stroke();
  }
  // star
  ctx.fillStyle = "#c7b27a";
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 150, cx + Math.sin(a) * 150);
    ctx.lineTo(cx + Math.cos(a + 0.2) * 55, cx + Math.sin(a + 0.2) * 55);
    ctx.lineTo(cx + Math.cos(a - 0.2) * 55, cx + Math.sin(a - 0.2) * 55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#2c5d70";
  ctx.beginPath();
  ctx.arc(cx, cx, 44, 0, Math.PI * 2);
  ctx.fill();
  // erosion: punch holes & speckle
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 520;
    const s = 6 + rnd() * 34;
    ctx.globalAlpha = 0.5 + rnd() * 0.5;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cx + Math.sin(a) * r, s, 0, Math.PI * 2);
    ctx.fill();
  }
  // fade the edge
  const g = ctx.createRadialGradient(cx, cx, 440, cx, cx, 512);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,1)");
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = "source-over";
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export interface VaultDoorTex {
  map: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
  redraw: (found: Set<GlyphId>) => void;
}

const DOOR_ORDER: GlyphId[] = ["wave", "eye", "spiral", "sun", "trident"];
const DOOR_COLORS: Record<GlyphId, string> = {
  wave: "#4de6ff",
  eye: "#ffd36b",
  spiral: "#7dffb3",
  sun: "#ffb04a",
  trident: "#b79bff",
};

/** The sealed vault door face: five sockets that light up as symbols are discovered */
export function makeVaultDoorTexture(): VaultDoorTex {
  const S = 512;
  const mk = () => {
    const c = document.createElement("canvas");
    c.width = c.height = S;
    return c;
  };
  const cMap = mk();
  const cEm = mk();
  const map = new THREE.CanvasTexture(cMap);
  const emissive = new THREE.CanvasTexture(cEm);
  map.colorSpace = emissive.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const redraw = (found: Set<GlyphId>) => {
    const a = cMap.getContext("2d")!;
    const b = cEm.getContext("2d")!;
    a.clearRect(0, 0, S, S);
    b.fillStyle = "#000";
    b.fillRect(0, 0, S, S);
    a.fillStyle = "#3b4a4c";
    a.fillRect(0, 0, S, S);
    // radial grooves
    a.strokeStyle = "rgba(10,20,24,0.65)";
    a.lineWidth = 3;
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2;
      a.beginPath();
      a.moveTo(256 + Math.cos(ang) * 60, 256 + Math.sin(ang) * 60);
      a.lineTo(256 + Math.cos(ang) * 250, 256 + Math.sin(ang) * 250);
      a.stroke();
    }
    for (const r of [248, 226, 90, 70]) {
      a.lineWidth = r > 200 ? 8 : 5;
      a.strokeStyle = "#1c2a2e";
      a.beginPath();
      a.arc(256, 256, r, 0, Math.PI * 2);
      a.stroke();
    }
    // central unlit star
    b.lineCap = a.lineCap = "round";
    b.lineJoin = a.lineJoin = "round";
    let litCount = 0;
    DOOR_ORDER.forEach((g, i) => {
      const ang = -Math.PI / 2 + (i / 5) * Math.PI * 2;
      const x = 256 + Math.cos(ang) * 130;
      const y = 256 + Math.sin(ang) * 130;
      const lit = found.has(g);
      if (lit) litCount++;
      const p = new Path2D(GLYPH_PATHS[g]);
      for (const ctx of [a, b]) {
        ctx.save();
        ctx.translate(x - 35, y - 35);
        ctx.scale(0.7, 0.7);
        if (ctx === b) {
          if (lit) {
            ctx.strokeStyle = DOOR_COLORS[g];
            ctx.shadowColor = DOOR_COLORS[g];
            ctx.shadowBlur = 16;
            ctx.lineWidth = 7;
            ctx.stroke(p);
            ctx.stroke(p);
          }
        } else {
          ctx.strokeStyle = lit ? "#0b1416" : "#0f191c";
          ctx.lineWidth = 7;
          ctx.stroke(p);
        }
        ctx.restore();
      }
      // socket ring
      a.strokeStyle = "#162226";
      a.lineWidth = 8;
      a.beginPath();
      a.arc(x, y, 48, 0, Math.PI * 2);
      a.stroke();
      if (lit) {
        b.strokeStyle = DOOR_COLORS[g];
        b.shadowColor = DOOR_COLORS[g];
        b.shadowBlur = 14;
        b.lineWidth = 4;
        b.beginPath();
        b.arc(x, y, 48, 0, Math.PI * 2);
        b.stroke();
        b.shadowBlur = 0;
      }
    });
    // centre sigil glows when all are lit
    if (litCount === 5) {
      b.strokeStyle = "#fff6c8";
      b.shadowColor = "#ffd36b";
      b.shadowBlur = 24;
      b.lineWidth = 6;
      b.beginPath();
      b.arc(256, 256, 48, 0, Math.PI * 2);
      b.stroke();
      b.beginPath();
      b.arc(256, 256, 20, 0, Math.PI * 2);
      b.stroke();
      b.shadowBlur = 0;
    }
    map.needsUpdate = true;
    emissive.needsUpdate = true;
  };
  redraw(new Set());
  return { map, emissive, redraw };
}
