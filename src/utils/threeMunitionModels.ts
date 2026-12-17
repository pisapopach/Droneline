import * as THREE from 'three';
import type { RussianAircraftId } from '../data/airfields';
import type { AirDefenseId, MunitionId } from '../data/munitions';
import { getPbrTextureSet } from './threeTextures';

let _cachedAniso = 4;
export function setMunitionTextureAnisotropy(aniso: number) {
  _cachedAniso = Math.max(1, Math.min(8, aniso));
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function makeColorTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = _cachedAniso;
  tex.needsUpdate = true;
  return tex;
}

function makeDataTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  // Keep linear data maps in NoColorSpace
  tex.anisotropy = _cachedAniso;
  tex.needsUpdate = true;
  return tex;
}

const droneSkinCache = new Map<string, { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }>();
function getDroneSkinTextures(
  key: string,
  baseHex: string,
  altHex: string,
  seamRgba = 'rgba(10, 12, 16, 0.55)',
  rivetRgba = 'rgba(22, 26, 32, 0.7)',
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const cached = droneSkinCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, 256, 256);

  let s = 31337 + key.length * 197;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Subtle composite / matte painted sheet variation
  for (let py = 0; py < 256; py += 32) {
    for (let px = 0; px < 256; px += 32) {
      if (rand() > 0.48) {
        ctx.fillStyle = altHex;
        ctx.globalAlpha = 0.28 + rand() * 0.25;
        ctx.fillRect(px, py, 32, 32);
      }
    }
  }
  ctx.globalAlpha = 1;

  // Fine tactical matte surface grain & weathering
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 4, 1.5);
  }

  // Engraved panel seams + matching bump grooves
  ctx.strokeStyle = seamRgba;
  ctx.lineWidth = 1.3;
  bctx.strokeStyle = '#363636';
  bctx.lineWidth = 1.6;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i, 256);
    bctx.stroke();

    if (i % 64 === 0) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(0, i);
      bctx.lineTo(256, i);
      bctx.stroke();
    }
  }

  // Technological access hatches with corner fasteners
  for (const [hx, hy, hw, hh] of [
    [38, 72, 22, 16],
    [136, 136, 26, 18],
    [198, 74, 20, 14],
  ]) {
    ctx.fillStyle = altHex;
    ctx.fillRect(hx, hy, hw, hh);
    ctx.strokeStyle = seamRgba;
    ctx.strokeRect(hx, hy, hw, hh);
    bctx.strokeStyle = '#2d2d2d';
    bctx.strokeRect(hx, hy, hw, hh);
    bctx.fillStyle = '#dcdcdc';
    for (const [rx, ry] of [
      [hx + 2, hy + 2],
      [hx + hw - 3, hy + 2],
      [hx + 2, hy + hh - 3],
      [hx + hw - 3, hy + hh - 3],
    ]) {
      bctx.fillRect(rx, ry, 1.5, 1.5);
    }
  }

  // Flush rivet rows along panel lines
  ctx.fillStyle = rivetRgba;
  bctx.fillStyle = '#cfcfcf';
  for (let x = 6; x < 256; x += 12) {
    for (const ry of [29, 61, 125, 189]) {
      ctx.fillRect(x, ry, 1.5, 1.5);
      bctx.fillRect(x, ry, 1.5, 1.5);
    }
  }

  const map = makeColorTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const bumpMap = makeDataTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  const entry = { map, bumpMap };
  droneSkinCache.set(key, entry);
  return entry;
}

// Procedural stencil + olive weathering texture for 9M723 Iskander-M
let iskanderBodyTex: THREE.CanvasTexture | null = null;
function getIskanderBodyTexture(): THREE.CanvasTexture {
  if (iskanderBodyTex) return iskanderBodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#4e593f';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle grime & panel variation
  for (let i = 0; i < 600; i++) {
    const shade = (i * 37) % 2 === 0 ? 'rgba(30, 36, 24, 0.16)' : 'rgba(110, 124, 92, 0.12)';
    ctx.fillStyle = shade;
    ctx.fillRect((i * 73) % 512, (i * 41) % 256, 8 + (i % 14), 2 + (i % 4));
  }

  // Circumferential structural seam lines & rivet rows
  ctx.strokeStyle = 'rgba(18, 22, 15, 0.58)';
  ctx.lineWidth = 2;
  for (const sx of [68, 175, 290, 395, 452]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }

  // Inspection panel doors
  ctx.strokeStyle = 'rgba(22, 26, 18, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(210, 96, 66, 38);
  ctx.strokeRect(320, 114, 58, 32);

  // Crisp stencil markings on both visible flanks of cylinder UV
  ctx.save();
  ctx.fillStyle = 'rgba(235, 240, 230, 0.92)';
  ctx.textAlign = 'center';
  for (const cy of [70, 188]) {
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText('9M723', 132, cy - 8);
    ctx.font = '800 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('ISKANDER-M', 132, cy + 16);
  }
  ctx.restore();

  iskanderBodyTex = makeColorTexture(c);
  iskanderBodyTex.wrapS = THREE.ClampToEdgeWrapping;
  iskanderBodyTex.wrapT = THREE.RepeatWrapping;
  return iskanderBodyTex;
}

// Procedural blue-slate & steel-white digital pixel camo for Su-57 (matching Су-57.jpg)
let su57CamoTex: THREE.CanvasTexture | null = null;
function getSu57CamoTexture(): THREE.CanvasTexture {
  if (su57CamoTex) return su57CamoTex;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c5d0dc';
  ctx.fillRect(0, 0, 256, 256);

  let s = 1337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const tones = ['#384c60', '#273747', '#546b82', '#d7e0ea'];
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 8) {
      if (rand() > 0.34) {
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(x, y, 8 + Math.floor(rand() * 3) * 8, 8 + Math.floor(rand() * 2) * 8);
      }
    }
  }
  ctx.strokeStyle = 'rgba(20, 30, 42, 0.34)';
  ctx.lineWidth = 1.1;
  for (let i = 24; i < 256; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  // Subtle access hatches & flush rivets
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.strokeRect(52, 72, 24, 14);
  ctx.strokeRect(148, 160, 28, 16);
  su57CamoTex = makeColorTexture(c);
  su57CamoTex.wrapS = THREE.RepeatWrapping;
  su57CamoTex.wrapT = THREE.RepeatWrapping;
  return su57CamoTex;
}

// Procedural sand-ochre / olive-green / charcoal splinter camo for Su-35S with panel seams
let su35CamoTex: THREE.CanvasTexture | null = null;
function getSu35CamoTexture(): THREE.CanvasTexture {
  if (su35CamoTex) return su35CamoTex;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#cdb278';
  ctx.fillRect(0, 0, 256, 256);

  let s = 7331;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const tones = ['#52724c', '#2a362f', '#b59457', '#6a875e'];
  for (let y = 0; y < 256; y += 12) {
    for (let x = 0; x < 256; x += 12) {
      if (rand() > 0.38) {
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(x, y, 12 + Math.floor(rand() * 3) * 10, 12 + Math.floor(rand() * 2) * 10);
      }
    }
  }
  ctx.strokeStyle = 'rgba(20, 26, 22, 0.34)';
  ctx.lineWidth = 1.1;
  for (let i = 28; i < 256; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  su35CamoTex = makeColorTexture(c);
  su35CamoTex.wrapS = THREE.RepeatWrapping;
  su35CamoTex.wrapT = THREE.RepeatWrapping;
  return su35CamoTex;
}

// Procedural aerospace panel-seam, rivet & tonal variation texture for metallic/painted airframes
const airframePanelTexCache = new Map<string, THREE.CanvasTexture>();
function getAirframePanelTexture(
  key: string,
  baseHex: string,
  altPanelHex: string,
  seamRgba = 'rgba(15, 23, 42, 0.28)',
): THREE.CanvasTexture {
  const cached = airframePanelTexCache.get(key);
  if (cached) return cached;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle individual sheet-metal panel tonal variation
  let s = 4242 + key.length * 131;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let py = 0; py < 256; py += 32) {
    for (let px = 0; px < 256; px += 32) {
      if (rand() > 0.56) {
        ctx.fillStyle = altPanelHex;
        ctx.globalAlpha = 0.22 + rand() * 0.24;
        ctx.fillRect(px, py, 32, 32);
      }
    }
  }
  ctx.globalAlpha = 1;

  // Aircraft panel seam grid
  ctx.strokeStyle = seamRgba;
  ctx.lineWidth = 1.1;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  // Maintenance hatches & fastener lines
  ctx.strokeStyle = seamRgba;
  ctx.strokeRect(42, 74, 20, 14);
  ctx.strokeRect(170, 138, 22, 16);
  ctx.fillStyle = seamRgba;
  for (let rx = 8; rx < 256; rx += 16) {
    ctx.fillRect(rx, 30, 1.5, 1.5);
    ctx.fillRect(rx, 94, 1.5, 1.5);
    ctx.fillRect(rx, 158, 1.5, 1.5);
    ctx.fillRect(rx, 222, 1.5, 1.5);
  }

  const tex = makeColorTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  airframePanelTexCache.set(key, tex);
  return tex;
}

// Linear aerospace panel-seam, inspection hatch & rivet bump map for aircraft & missiles
let aerospaceBumpTex: THREE.CanvasTexture | null = null;
function getAerospaceBumpMap(): THREE.CanvasTexture {
  if (aerospaceBumpTex) return aerospaceBumpTex;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#888888';
  ctx.fillRect(0, 0, 256, 256);

  // Recessed panel seam lines
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 1.4;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  // Raised inspection doors & countersunk rivet rows
  ctx.strokeStyle = '#303030';
  ctx.strokeRect(42, 74, 20, 14);
  ctx.strokeRect(170, 138, 22, 16);
  ctx.fillStyle = '#d4d4d4';
  for (let rx = 8; rx < 256; rx += 16) {
    for (const ry of [30, 94, 158, 222]) {
      ctx.fillRect(rx, ry, 1.8, 1.8);
    }
  }
  aerospaceBumpTex = makeDataTexture(c);
  aerospaceBumpTex.wrapS = THREE.RepeatWrapping;
  aerospaceBumpTex.wrapT = THREE.RepeatWrapping;
  return aerospaceBumpTex;
}

// Procedural two-tone olive & desert-sand camo for Mi-28NM (matching Ми-28нм.jpg)
let mi28CamoTex: THREE.CanvasTexture | null = null;
function getMi28CamoTexture(): THREE.CanvasTexture {
  if (mi28CamoTex) return mi28CamoTex;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#a89f72';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#535e3f';
  for (const [cx, cy, rx, ry, rot] of [
    [54, 48, 46, 26, 0.4],
    [188, 66, 52, 28, -0.35],
    [118, 162, 58, 32, 0.22],
    [32, 212, 42, 26, -0.5],
    [220, 206, 48, 28, 0.3],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  mi28CamoTex = makeColorTexture(c);
  mi28CamoTex.wrapS = THREE.RepeatWrapping;
  mi28CamoTex.wrapT = THREE.RepeatWrapping;
  return mi28CamoTex;
}

// Procedural satin-white hull + LUCH logo + UA flag stencil for R-360 Neptune
let neptuneBodyTex: THREE.CanvasTexture | null = null;
function getNeptuneBodyTexture(): THREE.CanvasTexture {
  if (neptuneBodyTex) return neptuneBodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle metallic panel seams & flush rivet lines
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
  ctx.lineWidth = 1.6;
  for (const sx of [90, 210, 345, 420]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }

  // Forward "LUCH" emblem + Ukrainian flag stencil on both visible flanks
  for (const cy of [70, 188]) {
    ctx.save();
    // Stylized LUCH emblem circle & arrow
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(385, cy, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(371, cy);
    ctx.lineTo(400, cy);
    ctx.moveTo(385, cy - 15);
    ctx.lineTo(385, cy + 15);
    ctx.stroke();

    ctx.fillStyle = '#1e3a8a';
    ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('LUCH', 325, cy - 2);
    ctx.fillStyle = '#334155';
    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.fillText('State Kyiv Design', 318, cy + 11);

    // Ukrainian flag decal mid-body
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(240, cy - 7, 18, 6);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(240, cy - 1, 18, 6);

    // 3 small inspection hatches aft
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
    ctx.lineWidth = 1.2;
    for (const hx of [135, 152, 169]) {
      ctx.strokeRect(hx, cy - 5, 11, 10);
    }
    ctx.restore();
  }

  neptuneBodyTex = makeColorTexture(c);
  neptuneBodyTex.wrapS = THREE.ClampToEdgeWrapping;
  neptuneBodyTex.wrapT = THREE.RepeatWrapping;
  return neptuneBodyTex;
}

// Procedural light-grey hull + "069" stencil & panel seams for Peklo
let pekloBodyTex: THREE.CanvasTexture | null = null;
function getPekloBodyTexture(): THREE.CanvasTexture {
  if (pekloBodyTex) return pekloBodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#68717c';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(20, 26, 34, 0.48)';
  ctx.lineWidth = 1.6;
  for (const sx of [75, 190, 320, 415]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }
  ctx.strokeRect(110, 88, 42, 24);
  ctx.strokeRect(240, 126, 38, 22);

  // Crisp "069" flank tactical numbers & rivet dots
  ctx.fillStyle = '#181c22';
  ctx.font = '800 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (const cy of [74, 192]) {
    ctx.fillText('069', 368, cy);
  }

  pekloBodyTex = makeColorTexture(c);
  pekloBodyTex.wrapS = THREE.ClampToEdgeWrapping;
  pekloBodyTex.wrapT = THREE.RepeatWrapping;
  return pekloBodyTex;
}

// Procedural white body + twin crisp royal-blue stripes for Sapsan (Hrim-2)
let sapsanBodyTex: THREE.CanvasTexture | null = null;
function getSapsanBodyTexture(): THREE.CanvasTexture {
  if (sapsanBodyTex) return sapsanBodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle longitudinal panel seams & rivet dots
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.lineWidth = 1.4;
  for (const sx of [95, 220, 355, 425]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }

  // Two signature royal-blue circumferential stripes (matching Grom-2 reference render)
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(102, 0, 22, 256);
  ctx.fillRect(322, 0, 18, 256);

  // Crisp stencil lettering on flanks
  ctx.fillStyle = '#1e293b';
  ctx.textAlign = 'center';
  for (const cy of [70, 188]) {
    ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SAPSAN', 386, cy + 4);
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText('SG-2', 235, cy + 3);
  }

  sapsanBodyTex = makeColorTexture(c);
  sapsanBodyTex.wrapS = THREE.ClampToEdgeWrapping;
  sapsanBodyTex.wrapT = THREE.RepeatWrapping;
  return sapsanBodyTex;
}

// Procedural smooth light-grey hull + forward canopy panel seam for AN-196 Lyutyi
let lyutyiBodyTex: THREE.CanvasTexture | null = null;
function getLyutyiBodyTexture(): THREE.CanvasTexture {
  if (lyutyiBodyTex) return lyutyiBodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#4e565e';
  ctx.fillRect(0, 0, 512, 256);

  // Darker rear engine cowling ring & forward payload hatch contour
  ctx.fillStyle = '#2d3339';
  ctx.fillRect(0, 0, 54, 256);
  ctx.strokeStyle = 'rgba(18, 22, 28, 0.62)';
  ctx.lineWidth = 1.8;
  for (const sx of [56, 175, 285, 395]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(62, 70, 78, 0.72)';
  ctx.fillRect(290, 96, 115, 64);
  ctx.strokeRect(290, 96, 115, 64);
  ctx.strokeRect(110, 54, 48, 32);

  lyutyiBodyTex = makeColorTexture(c);
  lyutyiBodyTex.wrapS = THREE.ClampToEdgeWrapping;
  lyutyiBodyTex.wrapT = THREE.RepeatWrapping;
  return lyutyiBodyTex;
}

// Procedural Su-24M digital pixel grey-blue-white camo matching Су-24м.jpg
let su24CamoTex: THREE.CanvasTexture | null = null;
function getSu24CamoTexture(): THREE.CanvasTexture {
  if (su24CamoTex) return su24CamoTex;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#53677a';
  ctx.fillRect(0, 0, 256, 256);

  let s = 2404;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const tones = ['#e4ebf2', '#8fa3b5', '#394959', '#6b8094'];
  for (let y = 0; y < 256; y += 10) {
    for (let x = 0; x < 256; x += 10) {
      if (rand() > 0.34) {
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(x, y, 10 + Math.floor(rand() * 2) * 10, 10 + Math.floor(rand() * 2) * 10);
      }
    }
  }
  su24CamoTex = makeColorTexture(c);
  su24CamoTex.wrapS = THREE.RepeatWrapping;
  su24CamoTex.wrapT = THREE.RepeatWrapping;
  return su24CamoTex;
}

// Procedural Ukrainian 3-tone bright blue/cyan/charcoal camo for MiG-29 matching Миг-29.jpg
let mig29UaCamoTex: THREE.CanvasTexture | null = null;
function getMig29UaCamoTexture(): THREE.CanvasTexture {
  if (mig29UaCamoTex) return mig29UaCamoTex;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#47bfe6';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#1e6fd9';
  for (const [cx, cy, rx, ry, rot] of [
    [52, 48, 44, 24, 0.3],
    [176, 62, 52, 28, -0.4],
    [98, 158, 56, 26, 0.2],
    [210, 206, 48, 25, -0.25],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#292e36';
  for (const [cx, cy, rx, ry, rot] of [
    [118, 44, 34, 15, -0.25],
    [42, 134, 38, 17, 0.35],
    [186, 138, 32, 14, 0.4],
    [94, 224, 40, 16, -0.15],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.lineWidth = 1;
  for (let i = 32; i < 256; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }

  mig29UaCamoTex = makeColorTexture(c);
  mig29UaCamoTex.wrapS = THREE.RepeatWrapping;
  mig29UaCamoTex.wrapT = THREE.RepeatWrapping;
  return mig29UaCamoTex;
}

// Procedural Mirage 2000-5 blue-grey mottled camo matching мираж 2000-5.webp
let mirageCamoTex: THREE.CanvasTexture | null = null;
function getMirageCamoTexture(): THREE.CanvasTexture {
  if (mirageCamoTex) return mirageCamoTex;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#738596';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#4c5f72';
  for (const [cx, cy, rx, ry, rot] of [
    [48, 56, 46, 24, 0.45],
    [164, 48, 52, 26, -0.3],
    [118, 144, 58, 30, 0.25],
    [206, 198, 44, 24, -0.4],
    [42, 212, 42, 22, 0.2],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#9aaab8';
  for (const [cx, cy, rx, ry] of [
    [98, 72, 28, 16],
    [194, 118, 32, 18],
    [72, 186, 26, 14],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  mirageCamoTex = makeColorTexture(c);
  mirageCamoTex.wrapS = THREE.RepeatWrapping;
  mirageCamoTex.wrapT = THREE.RepeatWrapping;
  return mirageCamoTex;
}

// Procedural Mi-8MTV olive-green mottled camo matching Ми-8мтв.jpg
let mi8CamoTex: THREE.CanvasTexture | null = null;
function getMi8CamoTexture(): THREE.CanvasTexture {
  if (mi8CamoTex) return mi8CamoTex;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#536238';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#737d4a';
  for (const [cx, cy, rx, ry, rot] of [
    [60, 50, 44, 22, 0.3],
    [180, 74, 48, 24, -0.25],
    [102, 155, 52, 26, 0.18],
    [198, 205, 42, 22, -0.3],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#364123';
  for (const [cx, cy, rx, ry] of [
    [130, 52, 30, 14],
    [48, 186, 36, 16],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  mi8CamoTex = makeColorTexture(c);
  mi8CamoTex.wrapS = THREE.RepeatWrapping;
  mi8CamoTex.wrapT = THREE.RepeatWrapping;
  return mi8CamoTex;
}

// Procedural Storm Shadow stealth grey hull + amber nose band matching storm shadow photo
let stormShadowTex: THREE.CanvasTexture | null = null;
function getStormShadowTexture(): THREE.CanvasTexture {
  if (stormShadowTex) return stormShadowTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#6f7782';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = 'rgba(30, 36, 44, 0.35)';
  ctx.lineWidth = 1.5;
  for (const sx of [95, 225, 360, 425]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }
  // Signature amber-yellow forward band
  ctx.fillStyle = '#eab308';
  ctx.fillRect(364, 0, 9, 256);
  stormShadowTex = makeColorTexture(c);
  stormShadowTex.wrapS = THREE.ClampToEdgeWrapping;
  stormShadowTex.wrapT = THREE.RepeatWrapping;
  return stormShadowTex;
}

// Procedural AASM Hammer olive-green body + black collar + white stencil matching photo
let aasmHammerTex: THREE.CanvasTexture | null = null;
function getAasmHammerTexture(): THREE.CanvasTexture {
  if (aasmHammerTex) return aasmHammerTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#5e6f52';
  ctx.fillRect(0, 0, 512, 256);
  // Black guidance collar band
  ctx.fillStyle = '#1b1f23';
  ctx.fillRect(305, 0, 62, 256);
  // Crisp white alignment bands & stencil text
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.fillRect(298, 0, 5, 256);
  ctx.fillRect(142, 0, 4, 256);
  ctx.textAlign = 'center';
  for (const cy of [70, 188]) {
    ctx.font = '800 16px "JetBrains Mono", monospace';
    ctx.fillText('AASM', 222, cy);
  }
  aasmHammerTex = makeColorTexture(c);
  aasmHammerTex.wrapS = THREE.ClampToEdgeWrapping;
  aasmHammerTex.wrapT = THREE.RepeatWrapping;
  return aasmHammerTex;
}

// Procedural Meteor (Mirage 2000-5 missile) texture matching photo
let meteorBodyTex: THREE.CanvasTexture | null = null;
function getMeteorBodyTexture(): THREE.CanvasTexture {
  if (meteorBodyTex) return meteorBodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#cfd7e0';
  ctx.fillRect(0, 0, 512, 256);
  // Warm brown/gold band
  ctx.fillStyle = '#9a713c';
  ctx.fillRect(306, 0, 14, 256);
  // Thin dark circumferential seam rings
  ctx.fillStyle = '#2d343d';
  ctx.fillRect(156, 0, 5, 256);
  ctx.fillRect(236, 0, 4, 256);
  // Dark rectangular sensor windows forward
  ctx.fillStyle = '#1e242b';
  for (const cy of [62, 180]) {
    ctx.fillRect(352, cy, 42, 20);
  }
  meteorBodyTex = makeColorTexture(c);
  meteorBodyTex.wrapS = THREE.ClampToEdgeWrapping;
  meteorBodyTex.wrapT = THREE.RepeatWrapping;
  return meteorBodyTex;
}

// Procedural AIM-9L Sidewinder body texture matching F-16 missile photo
let aim9BodyTex: THREE.CanvasTexture | null = null;
function getAim9BodyTexture(): THREE.CanvasTexture {
  if (aim9BodyTex) return aim9BodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#e5e9ef';
  ctx.fillRect(0, 0, 512, 256);
  // Olive-bronze forward guidance section (x = 325..512)
  ctx.fillStyle = '#676b56';
  ctx.fillRect(326, 0, 186, 256);
  // Brown band on olive guidance section
  ctx.fillStyle = '#7c4e32';
  ctx.fillRect(395, 0, 22, 256);
  // Signature royal-blue live missile band on white fuselage
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(245, 0, 24, 256);
  // Crisp blue "AIM-9L" lettering
  ctx.fillStyle = '#1d4ed8';
  ctx.textAlign = 'center';
  for (const cy of [74, 192]) {
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('AIM-9L', 152, cy);
  }
  aim9BodyTex = makeColorTexture(c);
  aim9BodyTex.wrapS = THREE.ClampToEdgeWrapping;
  aim9BodyTex.wrapT = THREE.RepeatWrapping;
  return aim9BodyTex;
}

// Procedural satin-silver Kh-101 texture with twin double black bands (matching Х-101 photo)
let kh101BodyTex: THREE.CanvasTexture | null = null;
function getKh101BodyTexture(): THREE.CanvasTexture {
  if (kh101BodyTex) return kh101BodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#cfd7df';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#252a32';
  for (const bx of [136, 150, 326, 338]) {
    ctx.fillRect(bx, 0, 5, 256);
  }
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.28)';
  ctx.lineWidth = 1.5;
  for (const sx of [95, 240, 395]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }
  kh101BodyTex = makeColorTexture(c);
  kh101BodyTex.wrapS = THREE.ClampToEdgeWrapping;
  kh101BodyTex.wrapT = THREE.RepeatWrapping;
  return kh101BodyTex;
}

// Procedural white/silver Kh-47M2 Kinzhal texture with forward twin dark rings (matching Кинжал photo)
let kinzhalBodyTex: THREE.CanvasTexture | null = null;
function getKinzhalBodyTexture(): THREE.CanvasTexture {
  if (kinzhalBodyTex) return kinzhalBodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#dfe5ec';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#1f252d';
  ctx.fillRect(365, 0, 6, 256);
  ctx.fillRect(382, 0, 5, 256);
  ctx.fillStyle = '#9ea8b3';
  ctx.fillRect(0, 0, 68, 256);
  kinzhalBodyTex = makeColorTexture(c);
  kinzhalBodyTex.wrapS = THREE.ClampToEdgeWrapping;
  kinzhalBodyTex.wrapT = THREE.RepeatWrapping;
  return kinzhalBodyTex;
}

// Procedural cream-white Kh-22 texture with red collar band (matching Х-22 photo)
let kh22BodyTex: THREE.CanvasTexture | null = null;
function getKh22BodyTexture(): THREE.CanvasTexture {
  if (kh22BodyTex) return kh22BodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#e7e4db';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#c82828';
  ctx.fillRect(318, 0, 22, 256);
  ctx.fillStyle = '#5b636d';
  ctx.fillRect(0, 0, 38, 256);
  kh22BodyTex = makeColorTexture(c);
  kh22BodyTex.wrapS = THREE.ClampToEdgeWrapping;
  kh22BodyTex.wrapT = THREE.RepeatWrapping;
  return kh22BodyTex;
}

// Procedural dark charcoal-graphite texture with metallic ring for R-77 / Su-35 A2A missile (matching Ракета для Су-35 photo)
let r77BodyTex: THREE.CanvasTexture | null = null;
function getR77BodyTexture(): THREE.CanvasTexture {
  if (r77BodyTex) return r77BodyTex;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#33373d';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(142, 0, 12, 256);
  ctx.fillStyle = '#cfd7df';
  ctx.fillRect(378, 0, 10, 256);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 1.5;
  for (const sx of [95, 260, 420]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }
  r77BodyTex = makeColorTexture(c);
  r77BodyTex.wrapS = THREE.ClampToEdgeWrapping;
  r77BodyTex.wrapT = THREE.RepeatWrapping;
  return r77BodyTex;
}

export type SamInterceptorFamily =
  | 'patriot'
  | 's300'
  | 'iris-t'
  | 'nasams'
  | 'buk'
  | 'tor'
  | 'pantsir'
  | 'default';

export function getSamInterceptorFamily(airDefenseId?: AirDefenseId): SamInterceptorFamily {
  if (!airDefenseId) return 'default';
  if (airDefenseId === 'patriot') return 'patriot';
  if (airDefenseId === 's300' || airDefenseId === 's400' || airDefenseId === 's300vm') return 's300';
  if (airDefenseId === 'iris-t') return 'iris-t';
  if (airDefenseId === 'nasams') return 'nasams';
  if (
    airDefenseId === 'buk-m3' ||
    airDefenseId === 'buk-m1' ||
    airDefenseId === 'osa' ||
    airDefenseId === 'strela-10'
  ) {
    return 'buk';
  }
  if (airDefenseId === 'tor-m2') return 'tor';
  if (airDefenseId === 'pantsir-s1' || airDefenseId === 'tunguska') return 'pantsir';
  return 'default';
}

const samBodyTexCache = new Map<SamInterceptorFamily, THREE.CanvasTexture>();
function getSamBodyTexture(family: SamInterceptorFamily): THREE.CanvasTexture {
  const cached = samBodyTexCache.get(family);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(512, 256);
  const baseColor =
    family === 'buk'
      ? '#cfd6dc'
      : family === 'tor'
        ? '#e2e7ed'
        : family === 'pantsir'
          ? '#edf1f5'
          : '#f4f7fa';
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 256);

  // Metallic panel shading gradient & subtle longitudinal wear
  for (let i = 0; i < 360; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30, 41, 59, 0.045)' : 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect((i * 83) % 512, (i * 47) % 256, 12 + (i % 16), 2);
  }

  // Structural seam collars & actuator rings
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
  ctx.lineWidth = 2;
  for (const sx of [68, 172, 286, 396]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }

  // Family-authentic collar markings & live warhead/motor rings
  if (family === 'patriot' || family === 'default') {
    // Gold/amber warhead band + dark slate guidance section collar
    ctx.fillStyle = '#d97706';
    ctx.fillRect(326, 0, 14, 256);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(384, 0, 12, 256);
    ctx.fillStyle = '#475569';
    ctx.fillRect(108, 0, 10, 256);
  } else if (family === 's300') {
    // Charcoal structural collars + thin red/amber instrumentation stripes
    ctx.fillStyle = '#27303b';
    ctx.fillRect(365, 0, 18, 256);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(298, 0, 9, 256);
    ctx.fillStyle = '#475569';
    ctx.fillRect(118, 0, 14, 256);
  } else if (family === 'iris-t') {
    // Matte charcoal IR guidance collar + yellow live warhead ring
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(388, 0, 20, 256);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(334, 0, 11, 256);
    ctx.fillStyle = '#334155';
    ctx.fillRect(126, 0, 10, 256);
  } else if (family === 'nasams') {
    // AIM-120 AMRAAM gold warhead ring + brown rocket motor ring
    ctx.fillStyle = '#eab308';
    ctx.fillRect(332, 0, 12, 256);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(178, 0, 14, 256);
    ctx.fillStyle = '#334155';
    ctx.fillRect(390, 0, 10, 256);
  } else if (family === 'buk') {
    // Olive-slate mid collar + dark aft flange + crimson ring
    ctx.fillStyle = '#3f4a3c';
    ctx.fillRect(360, 0, 22, 256);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(296, 0, 8, 256);
    ctx.fillStyle = '#334155';
    ctx.fillRect(88, 0, 16, 256);
  } else if (family === 'tor') {
    // Dual dark rings + cobalt tactical band
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(320, 0, 10, 256);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(376, 0, 14, 256);
  } else if (family === 'pantsir') {
    // Crisp booster stage collar
    ctx.fillStyle = '#334155';
    ctx.fillRect(340, 0, 18, 256);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(210, 0, 9, 256);
  }

  // Dark titanium aft nozzle collar band
  ctx.fillStyle = '#272c35';
  ctx.fillRect(0, 0, 34, 256);

  // Subtle inspection hatches & stencil ticks on flanks
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.36)';
  ctx.lineWidth = 1.4;
  for (const cy of [64, 186]) {
    ctx.strokeRect(222, cy - 8, 36, 16);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.7)';
    ctx.fillRect(274, cy - 2, 18, 4);
  }

  const tex = makeColorTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  samBodyTexCache.set(family, tex);
  return tex;
}

// Shared material cache
const mCache = new Map<string, THREE.Material>();
function mat(
  key: string,
  factory: () => THREE.Material,
): THREE.Material {
  let m = mCache.get(key);
  if (!m) {
    m = factory();
    m.userData.sharedMaterial = true;
    mCache.set(key, m);
  }
  return m;
}

function getMat(name: string): THREE.Material {
  const aeroBump = getAerospaceBumpMap();
  switch (name) {
    case 'iskanderBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getIskanderBodyTexture(), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.66, metalness: 0.22 }));
    case 'oliveDark':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('oliveDark', '#39432d', '#2b3321', 'rgba(12, 16, 10, 0.36)'), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.68, metalness: 0.22 }));
    case 'oliveLight':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('oliveLight', '#5d694b', '#4d583d', 'rgba(18, 22, 14, 0.34)'), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.64, metalness: 0.2 }));
    case 'blackCone':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x191c20, roughness: 0.56, metalness: 0.24 }));
    case 'metalDark':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.34, metalness: 0.84 }));
    case 'silverMetal':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xc2ccd6, roughness: 0.24, metalness: 0.9 }));
    case 'brassMetal':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xc8a45c, roughness: 0.28, metalness: 0.86 }));
    case 'shahedWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('shahedWhite', '#dce2e8', '#cbd3dc', 'rgba(51, 65, 85, 0.34)'), bumpMap: aeroBump, bumpScale: 0.011, roughness: 0.56, metalness: 0.14 }));
    case 'shahedBlue':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x23318b, roughness: 0.54, metalness: 0.18 }));
    case 'carbonBlack':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('carbonBlack', '#262b33', '#1c2026', 'rgba(148, 163, 184, 0.20)'), bumpMap: aeroBump, bumpScale: 0.011, roughness: 0.56, metalness: 0.28 }));
    case 'stealthGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('stealthGrey', '#757f8a', '#616b76', 'rgba(15, 23, 42, 0.34)'), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.62, metalness: 0.24 }));
    case 'kh69Grey':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('kh69Grey', '#525a64', '#434a53', 'rgba(15, 23, 42, 0.36)'), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.64, metalness: 0.24 }));
    case 'glassSeeker':
      return mat(name, () => new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.08, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.72 }));
    case 'irSeekerDark':
      return mat(name, () => new THREE.MeshPhysicalMaterial({ color: 0x0b1620, emissive: 0x04121e, emissiveIntensity: 0.32, roughness: 0.05, metalness: 0.55, clearcoat: 1.0 }));
    case 'redCap':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xb82626, roughness: 0.52, metalness: 0.18 }));
    case 'crimsonNose':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x7f2020, roughness: 0.54, metalness: 0.22 }));
    case 'kalibrGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('kalibrGrey', '#aab4be', '#949fa9', 'rgba(30, 41, 59, 0.36)'), bumpMap: aeroBump, bumpScale: 0.013, roughness: 0.56, metalness: 0.3 }));
    case 'kinzhalWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('kinzhalWhite', '#cfd7df', '#bbc4ce', 'rgba(51, 65, 85, 0.32)'), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.54, metalness: 0.22 }));
    case 'canopy':
      return mat(name, () => new THREE.MeshPhysicalMaterial({ color: 0x162230, emissive: 0x2b1706, emissiveIntensity: 0.22, roughness: 0.06, metalness: 0.78, clearcoat: 1.0 }));
    case 'f16Canopy':
      return mat(name, () => new THREE.MeshPhysicalMaterial({ color: 0x3b3520, emissive: 0x854d0e, emissiveIntensity: 0.26, roughness: 0.05, metalness: 0.82, clearcoat: 1.0 }));
    case 'su57Camo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getSu57CamoTexture(), bumpMap: aeroBump, bumpScale: 0.014, roughness: 0.62, metalness: 0.24 }));
    case 'su34Eggplant':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('su34Egg', '#38434f', '#2b3440', 'rgba(10, 15, 22, 0.42)'), bumpMap: aeroBump, bumpScale: 0.014, roughness: 0.66, metalness: 0.24 }));
    case 'su34BellyBlue':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('su34Belly', '#5c83a3', '#4e7291', 'rgba(15, 23, 42, 0.34)'), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.64, metalness: 0.2 }));
    case 'su24Camo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getSu24CamoTexture(), bumpMap: aeroBump, bumpScale: 0.013, roughness: 0.62, metalness: 0.24 }));
    case 'mig29UaCamo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getMig29UaCamoTexture(), bumpMap: aeroBump, bumpScale: 0.013, roughness: 0.6, metalness: 0.22 }));
    case 'mirageCamo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getMirageCamoTexture(), bumpMap: aeroBump, bumpScale: 0.013, roughness: 0.62, metalness: 0.22 }));
    case 'mi8Camo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getMi8CamoTexture(), bumpMap: aeroBump, bumpScale: 0.014, roughness: 0.68, metalness: 0.18 }));
    case 'f16Grey':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('f16', '#5e6873', '#4b545e', 'rgba(15, 23, 42, 0.36)'), bumpMap: aeroBump, bumpScale: 0.014, roughness: 0.58, metalness: 0.34 }));
    case 'f16NoseGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('f16n', '#76808b', '#66707b', 'rgba(15, 23, 42, 0.3)'), bumpMap: aeroBump, bumpScale: 0.01, roughness: 0.62, metalness: 0.26 }));
    case 'airframeGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('afGrey', '#6b7785', '#586472', 'rgba(15, 23, 42, 0.34)'), bumpMap: aeroBump, bumpScale: 0.013, roughness: 0.58, metalness: 0.32 }));
    case 'tu95Silver':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('tu95', '#a7b1bb', '#8b96a2', 'rgba(30, 41, 59, 0.34)'), bumpMap: aeroBump, bumpScale: 0.014, roughness: 0.34, metalness: 0.78 }));
    case 'tu160White':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('tu160', '#dce3ea', '#cad3dd', 'rgba(51, 65, 85, 0.3)'), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.52, metalness: 0.18 }));
    case 'heliOlive':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x3b4436, roughness: 0.66, metalness: 0.2 }));
    case 'mi8BellyBlue':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x3f88ad, roughness: 0.62, metalness: 0.16 }));
    case 'navGreen':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.85, roughness: 0.22, metalness: 0.15 }));
    case 'glassCyan':
      return mat(name, () => new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, roughness: 0.08, metalness: 0.25, clearcoat: 1 }));
    case 'uaFlagBlue':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55, metalness: 0.14 }));
    case 'uaFlagYellow':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55, metalness: 0.14 }));
    case 'neptuneBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getNeptuneBodyTexture(), bumpMap: aeroBump, bumpScale: 0.011, roughness: 0.52, metalness: 0.18 }));
    case 'neptuneNose':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.56, metalness: 0.24 }));
    case 'pekloBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getPekloBodyTexture(), roughness: 0.74, metalness: 0.22 }));
    case 'pekloLightGrey': {
      const s = getDroneSkinTextures('pekloSlate', '#656e79', '#575f69');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.015, roughness: 0.74, metalness: 0.22 }));
    }
    case 'palyanytsyaSlate': {
      const s = getDroneSkinTextures('palSlate2', '#3c434b', '#30363d');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.016, roughness: 0.76, metalness: 0.24 }));
    }
    case 'palyanytsyaWing': {
      const s = getDroneSkinTextures('palWing2', '#525b65', '#444c55');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.015, roughness: 0.76, metalness: 0.22 }));
    }
    case 'palyanytsyaNose':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x67707a, roughness: 0.72, metalness: 0.22 }));
    case 'flamingoBlack': {
      const s = getDroneSkinTextures('flamChar', '#242930', '#1c2026', 'rgba(120, 130, 145, 0.24)');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.014, roughness: 0.76, metalness: 0.22 }));
    }
    case 'boberGrey': {
      const s = getDroneSkinTextures('boberTac', '#58616a', '#4a525b');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.015, roughness: 0.78, metalness: 0.16 }));
    }
    case 'lyutyiBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getLyutyiBodyTexture(), roughness: 0.78, metalness: 0.16 }));
    case 'lyutyiWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('lyutyiW', '#d8dfe7', '#c5ced9', 'rgba(30, 41, 59, 0.32)'), roughness: 0.5, metalness: 0.16 }));
    // Dedicated realistic matte tactical UAV materials (zero white plastic)
    case 'shahedCharcoal': {
      const s = getDroneSkinTextures('shahedChar', '#1d2024', '#262a30', 'rgba(8, 9, 11, 0.65)', 'rgba(55, 62, 72, 0.55)');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.016, roughness: 0.82, metalness: 0.14 }));
    }
    case 'shahedWingCharcoal': {
      const s = getDroneSkinTextures('shahedWingChar', '#26292e', '#1e2126', 'rgba(8, 9, 11, 0.65)', 'rgba(60, 68, 78, 0.5)');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.015, roughness: 0.8, metalness: 0.16 }));
    }
    case 'gerberaDarkFoam': {
      const s = getDroneSkinTextures('gerberaDarkF', '#373c43', '#2b3036', 'rgba(10, 12, 16, 0.62)', 'rgba(85, 92, 102, 0.36)');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.026, roughness: 0.92, metalness: 0.04 }));
    }
    case 'gerberaDarkFoamAlt': {
      const s = getDroneSkinTextures('gerberaDarkFA', '#454c54', '#363c44', 'rgba(12, 14, 18, 0.56)', 'rgba(105, 115, 128, 0.36)');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.026, roughness: 0.93, metalness: 0.03 }));
    }
    case 'gerberaYellowFoam':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xcab282, roughness: 0.94, metalness: 0.02 }));
    case 'gerbera2White': {
      const s = getDroneSkinTextures('gerbera2W', '#e6ecf2', '#d7dfe8', 'rgba(30, 41, 59, 0.32)', 'rgba(51, 65, 85, 0.28)');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.015, roughness: 0.66, metalness: 0.08 }));
    }
    case 'harpyCharcoal': {
      const s = getDroneSkinTextures('harpyChar', '#262a30', '#1d2025', 'rgba(5, 7, 10, 0.72)', 'rgba(92, 102, 114, 0.38)');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.018, roughness: 0.78, metalness: 0.18 }));
    }
    case 'harpyHatchGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.62, metalness: 0.16 }));
    case 'parodyaDoveGrey': {
      const s = getDroneSkinTextures('parodyaDG', '#9ca4ae', '#89929c', 'rgba(20, 26, 34, 0.44)', 'rgba(51, 65, 85, 0.34)');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.016, roughness: 0.72, metalness: 0.12 }));
    }
    case 'parodyaSpinnerWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.48, metalness: 0.08 }));
    case 'woodPropAmber':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xb97c42, roughness: 0.54, metalness: 0.06 }));
    case 'plywoodRibMat':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xb78e57, roughness: 0.82, metalness: 0.05 }));
    case 'shahedFoamTape':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xb99764, roughness: 0.84, metalness: 0.04 }));
    case 'radarReflectorMetal':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x334155, emissiveIntensity: 0.22, roughness: 0.14, metalness: 0.96 }));
    case 'jetGlowCore':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 1.65, roughness: 0.25, metalness: 0.1 }));
    case 'shahedBandCharcoal':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x2b3446, roughness: 0.76, metalness: 0.18 }));
    case 'geranDarkPod':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x343a42, roughness: 0.62, metalness: 0.36 }));
    case 'reconSkyGrey': {
      const s = getDroneSkinTextures('reconSky', '#7d8894', '#6f7985');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.014, roughness: 0.78, metalness: 0.14 }));
    }
    case 'reconWingGrey': {
      const s = getDroneSkinTextures('reconWing', '#909ba7', '#808b97');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.013, roughness: 0.78, metalness: 0.14 }));
    }
    case 'orlanBodyGrey': {
      const s = getDroneSkinTextures('orlanSky', '#737e8a', '#646f7a');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.014, roughness: 0.78, metalness: 0.15 }));
    }
    case 'strikeSlateBody': {
      const s = getDroneSkinTextures('strikeSlateB', '#4a5258', '#3d444a');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.016, roughness: 0.8, metalness: 0.16 }));
    }
    case 'strikeSlateWing': {
      const s = getDroneSkinTextures('strikeSlateW', '#5a6369', '#4d555b');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.015, roughness: 0.78, metalness: 0.15 }));
    }
    case 'strikeOliveGrey': {
      const s = getDroneSkinTextures('strikeOliveG', '#4c5649', '#3f483c');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.016, roughness: 0.82, metalness: 0.14 }));
    }
    case 'uavCarbonProp':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.56, metalness: 0.2 }));
    case 'uavRadiatorPerf': {
      const tex = getPbrTextureSet();
      return mat(name, () => new THREE.MeshStandardMaterial({ map: tex.perfMetalMap, bumpMap: tex.perfMetalBump, bumpScale: 0.022, roughness: 0.42, metalness: 0.76 }));
    }
    case 'uavExhaustPipe':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x3b3028, roughness: 0.34, metalness: 0.84 }));
    case 'uavEoTurret':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.52, metalness: 0.42 }));
    case 'uavEoLens':
      return mat(name, () => new THREE.MeshPhysicalMaterial({ color: 0x092234, emissive: 0x041a2b, emissiveIntensity: 0.35, roughness: 0.05, metalness: 0.72, clearcoat: 1.0 }));
    case 'navRedGlow':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.9, roughness: 0.2, metalness: 0.1 }));
    case 'navGreenGlow':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.9, roughness: 0.2, metalness: 0.1 }));
    case 'ordnanceOlive':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x3b472b, roughness: 0.8, metalness: 0.16 }));
    case 'ordnanceBand':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xc88a1e, roughness: 0.52, metalness: 0.24 }));
    case 'sapsanBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getSapsanBodyTexture(), bumpMap: aeroBump, bumpScale: 0.011, roughness: 0.52, metalness: 0.18 }));
    case 'sapsanWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('sapsanW', '#d8e0e8', '#c5d0dc', 'rgba(51, 65, 85, 0.32)'), bumpMap: aeroBump, bumpScale: 0.011, roughness: 0.52, metalness: 0.18 }));
    case 'stormShadowBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getStormShadowTexture(), bumpMap: aeroBump, bumpScale: 0.013, roughness: 0.6, metalness: 0.24 }));
    case 'stormShadowWing':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('stormW', '#6f7884', '#5c6571', 'rgba(15, 23, 42, 0.38)'), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.6, metalness: 0.26 }));
    case 'aasmBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAasmHammerTexture(), bumpMap: aeroBump, bumpScale: 0.013, roughness: 0.68, metalness: 0.18 }));
    case 'aasmOlive':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('aasmOl', '#546449', '#44523a', 'rgba(15, 23, 42, 0.38)'), bumpMap: aeroBump, bumpScale: 0.013, roughness: 0.68, metalness: 0.2 }));
    case 'meteorBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getMeteorBodyTexture(), bumpMap: aeroBump, bumpScale: 0.011, roughness: 0.54, metalness: 0.2 }));
    case 'meteorWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('metW', '#d4dce5', '#c2ccd6', 'rgba(51, 65, 85, 0.3)'), bumpMap: aeroBump, bumpScale: 0.011, roughness: 0.52, metalness: 0.18 }));
    case 'aim9Body':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAim9BodyTexture(), bumpMap: aeroBump, bumpScale: 0.011, roughness: 0.52, metalness: 0.2 }));
    case 'aim9Olive':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x5c604c, roughness: 0.58, metalness: 0.26 }));
    case 'su35Camo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getSu35CamoTexture(), bumpMap: aeroBump, bumpScale: 0.014, roughness: 0.62, metalness: 0.24 }));
    case 'mi28Camo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getMi28CamoTexture(), bumpMap: aeroBump, bumpScale: 0.014, roughness: 0.68, metalness: 0.18 }));
    case 'mastRadarSand':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xc2b372, roughness: 0.58, metalness: 0.18 }));
    case 'ka52Hull':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('ka52', '#2b3136', '#21262a', 'rgba(8, 12, 16, 0.48)'), bumpMap: aeroBump, bumpScale: 0.014, roughness: 0.66, metalness: 0.24 }));
    case 'mig31Grey':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('mig31', '#828c97', '#6d7783', 'rgba(15, 23, 42, 0.36)'), bumpMap: aeroBump, bumpScale: 0.013, roughness: 0.58, metalness: 0.32 }));
    case 'kh101Body':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getKh101BodyTexture(), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.54, metalness: 0.24 }));
    case 'kinzhalBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getKinzhalBodyTexture(), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.52, metalness: 0.24 }));
    case 'kh22Body':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getKh22BodyTexture(), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.56, metalness: 0.2 }));
    case 'kh69LightGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('kh69LG', '#9ba3ad', '#858e99', 'rgba(15, 23, 42, 0.36)'), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.6, metalness: 0.24 }));
    case 'r77Body':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getR77BodyTexture(), bumpMap: aeroBump, bumpScale: 0.012, roughness: 0.54, metalness: 0.34 }));
    case 'geranK5Grey': {
      const s = getDroneSkinTextures('geranK5Slate', '#505862', '#3f464f');
      return mat(name, () => new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bumpMap, bumpScale: 0.016, roughness: 0.78, metalness: 0.18 }));
    }
    case 'geranK5NozzleTan':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xb8a07a, roughness: 0.44, metalness: 0.42 }));
    case 'tireRubber': {
      const tex = getPbrTextureSet();
      return mat(name, () => new THREE.MeshStandardMaterial({ map: tex.tireTreadMap, bumpMap: tex.tireTreadBump, bumpScale: 0.025, roughness: 0.9, metalness: 0.04 }));
    }
    case 'samNozzleTi':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.3, metalness: 0.86 }));
    case 'samDartSlate':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAirframePanelTexture('samSlate', '#323b46', '#262d36', 'rgba(15, 23, 42, 0.42)'), bumpMap: aeroBump, bumpScale: 0.011, roughness: 0.54, metalness: 0.38 }));
    case 'samBody_patriot':
    case 'samBody_s300':
    case 'samBody_iris-t':
    case 'samBody_nasams':
    case 'samBody_buk':
    case 'samBody_tor':
    case 'samBody_pantsir':
    case 'samBody_default': {
      const fam = name.slice('samBody_'.length) as SamInterceptorFamily;
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getSamBodyTexture(fam), roughness: 0.46, metalness: 0.22 }));
    }
    default:
      return mat('defaultGrey', () => new THREE.MeshStandardMaterial({ color: 0x808a94, roughness: 0.56, metalness: 0.26 }));
  }
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function makeSweptWingGeo(
  rootChord: number,
  tipChord: number,
  span: number,
  sweep: number,
  thickness = 0.045,
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(rootChord * 0.5, 0);
  s.lineTo(-rootChord * 0.5, 0);
  s.lineTo(-tipChord * 0.5 - sweep, span);
  s.lineTo(tipChord * 0.5 - sweep, span);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.3,
    bevelSize: thickness * 0.3,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function makeDeltaWingGeo(
  rootHalfLen: number,
  span: number,
  tipChord: number,
  thickness = 0.055,
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(rootHalfLen, 0);
  s.lineTo(-rootHalfLen, 0);
  s.lineTo(-rootHalfLen, span);
  s.lineTo(-rootHalfLen + tipChord, span);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// ---- Compound UAV Hardware Helpers ----
function addUavNavLights(
  root: THREE.Object3D,
  leftX: number,
  leftY: number,
  leftZ: number,
  rightX = leftX,
  rightY = leftY,
  rightZ = -leftZ,
) {
  // Port (-Z) = Red nav light, Starboard (+Z) = Green nav light
  const lz = leftZ <= 0 ? leftZ : -Math.abs(leftZ);
  const rz = rightZ >= 0 ? rightZ : Math.abs(rightZ);
  for (const [x, y, z, glowMat] of [
    [leftX, leftY, lz, getMat('navRedGlow')],
    [rightX, rightY, rz, getMat('navGreenGlow')],
  ] as const) {
    addMesh(root, new THREE.BoxGeometry(0.11, 0.026, 0.04), getMat('metalDark'), x, y, z);
    const bulb = new THREE.SphereGeometry(0.024, 10, 8);
    bulb.scale(1.35, 0.85, 0.9);
    addMesh(root, bulb, glowMat, x + 0.02, y, z + (z < 0 ? -0.015 : 0.015));
  }
}

function addUavPitotAndAntennas(
  root: THREE.Object3D,
  pitot: [number, number, number],
  crpa?: [number, number, number],
  dorsalWhip?: [number, number, number],
  ventralWhip?: [number, number, number],
) {
  // Metallic Pitot tube with collar
  const collar = new THREE.CylinderGeometry(0.014, 0.018, 0.045, 8);
  collar.rotateZ(-Math.PI / 2);
  addMesh(root, collar, getMat('metalDark'), pitot[0] - 0.07, pitot[1], pitot[2]);
  const shaft = new THREE.CylinderGeometry(0.005, 0.01, 0.22, 8);
  shaft.rotateZ(-Math.PI / 2);
  addMesh(root, shaft, getMat('silverMetal'), pitot[0] + 0.04, pitot[1], pitot[2]);

  if (crpa) {
    // Beveled CRPA anti-jamming GPS disc
    addMesh(root, new THREE.CylinderGeometry(0.095, 0.11, 0.022, 16), getMat('metalDark'), crpa[0], crpa[1], crpa[2]);
    addMesh(root, new THREE.CylinderGeometry(0.075, 0.085, 0.018, 16), getMat('stealthGrey'), crpa[0], crpa[1] + 0.016, crpa[2]);
  }
  if (dorsalWhip) {
    addMesh(root, new THREE.CylinderGeometry(0.018, 0.024, 0.032, 8), getMat('metalDark'), dorsalWhip[0], dorsalWhip[1], dorsalWhip[2]);
    addMesh(root, new THREE.CylinderGeometry(0.004, 0.009, 0.22, 8), getMat('uavCarbonProp'), dorsalWhip[0] - 0.02, dorsalWhip[1] + 0.11, dorsalWhip[2], 0, 0, 0.22);
    // Secondary rear telemetry blade aerial
    addMesh(root, new THREE.BoxGeometry(0.07, 0.09, 0.012), getMat('metalDark'), dorsalWhip[0] - 0.34, dorsalWhip[1] + 0.04, dorsalWhip[2]);
  }
  if (ventralWhip) {
    addMesh(root, new THREE.CylinderGeometry(0.015, 0.018, 0.028, 8), getMat('metalDark'), ventralWhip[0], ventralWhip[1], ventralWhip[2]);
    addMesh(root, new THREE.CylinderGeometry(0.004, 0.008, 0.18, 8), getMat('uavCarbonProp'), ventralWhip[0] - 0.02, ventralWhip[1] - 0.09, ventralWhip[2], 0, 0, -0.2);
  }
}

function addUavEoStation(root: THREE.Object3D, x: number, y: number, z: number, scale = 1) {
  const s = scale;
  // Mounting plate + dual yoke brackets
  addMesh(root, new THREE.BoxGeometry(0.14 * s, 0.03 * s, 0.12 * s), getMat('metalDark'), x, y + 0.075 * s, z);
  for (const side of [-1, 1]) {
    addMesh(root, new THREE.BoxGeometry(0.04 * s, 0.085 * s, 0.022 * s), getMat('metalDark'), x, y + 0.025 * s, z + side * 0.075 * s);
  }
  // Gyro-stabilized matte turret sphere + optical aperture collar + coated lens
  addMesh(root, new THREE.SphereGeometry(0.085 * s, 16, 12), getMat('uavEoTurret'), x, y - 0.015 * s, z);
  const lensRim = new THREE.CylinderGeometry(0.048 * s, 0.052 * s, 0.035 * s, 14);
  lensRim.rotateZ(-Math.PI / 2);
  addMesh(root, lensRim, getMat('metalDark'), x + 0.072 * s, y - 0.018 * s, z);
  const glass = new THREE.SphereGeometry(0.042 * s, 12, 10);
  addMesh(root, glass, getMat('uavEoLens'), x + 0.078 * s, y - 0.018 * s, z);
  // Secondary IR laser spotter lens
  addMesh(root, new THREE.SphereGeometry(0.024 * s, 10, 8), getMat('uavEoLens'), x + 0.068 * s, y - 0.02 * s, z + 0.044 * s);
}

function addUavPropEngineBay(
  root: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  bladeSpan = 0.78,
  dir: 'pusher' | 'tractor' = 'pusher',
  style: 'boxer' | 'inline' = 'boxer',
  propStyle: 'carbon' | 'wood' = 'carbon',
) {
  const sign = dir === 'pusher' ? -1 : 1;
  // Engine bay cowling + perforated cooling radiator grille
  addMesh(root, new THREE.BoxGeometry(0.24, 0.18, 0.2), getMat('metalDark'), x, y, z);
  addMesh(root, new THREE.BoxGeometry(0.16, 0.12, 0.22), getMat('uavRadiatorPerf'), x + sign * 0.01, y - 0.03, z);

  if (style === 'boxer') {
    // Exposed twin finned cylinders + swept exhaust pipes
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.18, 0.09, 0.15), getMat('samNozzleTi'), x - sign * 0.02, y, z + side * 0.14);
      for (let f = -1; f <= 1; f++) {
        addMesh(root, new THREE.BoxGeometry(0.018, 0.11, 0.17), getMat('metalDark'), x - sign * 0.02 + f * 0.045, y, z + side * 0.14);
      }
      const exPipe = new THREE.CylinderGeometry(0.018, 0.022, 0.22, 8);
      exPipe.rotateZ(-Math.PI / 2);
      addMesh(root, exPipe, getMat('uavExhaustPipe'), x + sign * 0.14, y - 0.065, z + side * 0.16, 0, side * 0.22, sign * 0.15);
    }
  } else {
    // Inline/vertical finned cylinder head + curved exhaust muffler
    addMesh(root, new THREE.BoxGeometry(0.18, 0.13, 0.14), getMat('silverMetal'), x, y + 0.055, z);
    for (let f = -1; f <= 1; f++) {
      addMesh(root, new THREE.BoxGeometry(0.2, 0.018, 0.16), getMat('metalDark'), x, y + 0.055 + f * 0.034, z);
    }
    for (const side of [-1, 1]) {
      const exPipe = new THREE.CylinderGeometry(0.016, 0.02, 0.2, 8);
      exPipe.rotateZ(-Math.PI / 2);
      addMesh(root, exPipe, getMat('uavExhaustPipe'), x + sign * 0.12, y - 0.06, z + side * 0.1, 0, side * 0.28, sign * 0.12);
    }
  }

  // Prop shaft hub & compact prop nut (tractor keeps nose spinner cone; pusher uses flat prop hub so no turbine-like cone protrudes behind the prop)
  const hubX = x + sign * 0.14;
  const hub = new THREE.CylinderGeometry(0.044, 0.058, 0.075, 14);
  hub.rotateZ(-Math.PI / 2);
  addMesh(root, hub, getMat('silverMetal'), hubX, y, z);

  if (dir === 'tractor') {
    const spinner = new THREE.ConeGeometry(0.056, 0.14, 14);
    spinner.rotateZ(-Math.PI / 2);
    addMesh(
      root,
      spinner,
      propStyle === 'wood' ? getMat('parodyaSpinnerWhite') : getMat('samNozzleTi'),
      hubX + sign * 0.095,
      y,
      z,
    );
  } else {
    const propBoss = new THREE.CylinderGeometry(0.032, 0.038, 0.036, 12);
    propBoss.rotateZ(-Math.PI / 2);
    addMesh(
      root,
      propBoss,
      propStyle === 'wood' ? getMat('brassMetal') : getMat('metalDark'),
      hubX + sign * 0.04,
      y,
      z,
    );
  }

  // Sculpted twisted 2-blade propeller (carbon or birch wood)
  const half = bladeSpan * 0.5;
  const propX = hubX + sign * 0.02;
  const bladeMat = propStyle === 'wood' ? getMat('woodPropAmber') : getMat('uavCarbonProp');
  for (const bSign of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.022, half, 0.068), bladeMat);
    blade.position.set(propX, y + bSign * (half * 0.5 + 0.025), z);
    blade.rotation.set(0.32, bSign * 0.28, 0);
    blade.castShadow = true;
    root.add(blade);
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.023, 0.045, 0.064),
      propStyle === 'wood' ? getMat('brassMetal') : getMat('ordnanceBand'),
    );
    tip.position.set(propX, y + bSign * (half + 0.01), z);
    tip.rotation.set(0.32, bSign * 0.28, 0);
    root.add(tip);
  }
}

function addUavPanelDetails(
  root: THREE.Object3D,
  hatches: Array<[number, number, number, number, number, number]>,
  withRivets = false,
) {
  for (const [x, y, z, lx, ly, lz] of hatches) {
    // Bezel seam plate + recessed flush hatch lid + cam-lock latches
    addMesh(root, new THREE.BoxGeometry(lx + 0.025, ly * 0.7, lz + 0.025), getMat('metalDark'), x, y - ly * 0.1, z);
    addMesh(root, new THREE.BoxGeometry(lx, ly, lz), getMat('stealthGrey'), x, y + ly * 0.15, z);
    addMesh(root, new THREE.BoxGeometry(lx * 0.18, ly * 1.35, 0.018), getMat('silverMetal'), x + lx * 0.36, y + ly * 0.25, z);
    if (withRivets) {
      for (const sx of [-0.42, 0, 0.42]) {
        for (const sz of [-0.42, 0.42]) {
          addMesh(
            root,
            new THREE.CylinderGeometry(0.008, 0.008, ly * 1.45, 6),
            getMat('silverMetal'),
            x + lx * sx,
            y + ly * 0.3,
            z + lz * sz,
          );
        }
      }
    }
  }
}

function addUavControlLinkages(
  root: THREE.Object3D,
  items: Array<{ x: number; y: number; z: number; span: number; chord?: number; rotY?: number }>,
) {
  for (const it of items) {
    const chord = it.chord ?? 0.08;
    // Split elevon/aileron surface strip
    addMesh(
      root,
      new THREE.BoxGeometry(chord, 0.022, it.span),
      getMat('uavCarbonProp'),
      it.x,
      it.y,
      it.z,
      0,
      it.rotY ?? 0,
      0,
    );
    // Servo actuator blister + metallic pushrod + vertical control horn
    for (const offsetFrac of [-0.26, 0.26]) {
      const sz = it.z + it.span * offsetFrac;
      const servo = new THREE.CylinderGeometry(0.018, 0.024, 0.14, 8);
      servo.rotateZ(-Math.PI / 2);
      addMesh(root, servo, getMat('metalDark'), it.x + 0.14, it.y + 0.024, sz);
      const pushrod = new THREE.CylinderGeometry(0.005, 0.005, 0.17, 6);
      pushrod.rotateZ(-Math.PI / 2);
      addMesh(root, pushrod, getMat('silverMetal'), it.x + 0.06, it.y + 0.028, sz);
      addMesh(root, new THREE.BoxGeometry(0.036, 0.042, 0.012), getMat('silverMetal'), it.x - 0.01, it.y + 0.022, sz);
    }
  }
}

function addUavLuneburgReflector(
  root: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
) {
  // Multi-part spherical Luneburg lens: base collar + reflective core sphere + equatorial strap + corner reflector cross
  const baseRing = new THREE.CylinderGeometry(0.14 * scale, 0.165 * scale, 0.045 * scale, 18);
  addMesh(root, baseRing, getMat('metalDark'), x, y, z);
  const sphere = new THREE.SphereGeometry(0.145 * scale, 18, 14);
  addMesh(root, sphere, getMat('radarReflectorMetal'), x, y + 0.11 * scale, z);
  const strap = new THREE.TorusGeometry(0.146 * scale, 0.014 * scale, 8, 20);
  strap.rotateX(Math.PI / 2);
  addMesh(root, strap, getMat('metalDark'), x, y + 0.11 * scale, z);
  // Orthogonal octahedral radar corner-reflector plates behind dome
  addMesh(root, new THREE.BoxGeometry(0.28 * scale, 0.2 * scale, 0.018 * scale), getMat('radarReflectorMetal'), x - 0.28 * scale, y + 0.11 * scale, z);
  addMesh(root, new THREE.BoxGeometry(0.018 * scale, 0.2 * scale, 0.28 * scale), getMat('radarReflectorMetal'), x - 0.28 * scale, y + 0.11 * scale, z);
}

function addUavOrdnancePylons(
  root: THREE.Object3D,
  wingY: number,
  mounts: Array<[number, number, number]>,
) {
  for (const [px, py, pz] of mounts) {
    const pylonH = Math.max(0.04, wingY - py);
    addMesh(root, new THREE.BoxGeometry(0.24, pylonH, 0.036), getMat('metalDark'), px, py + pylonH * 0.5, pz);
    // Strapped glide submunition / tactical warhead pod
    const pod = new THREE.CylinderGeometry(0.042, 0.042, 0.42, 12);
    pod.rotateZ(-Math.PI / 2);
    addMesh(root, pod, getMat('ordnanceOlive'), px, py, pz);
    const band = new THREE.CylinderGeometry(0.044, 0.044, 0.035, 12);
    band.rotateZ(-Math.PI / 2);
    addMesh(root, band, getMat('ordnanceBand'), px + 0.1, py, pz);
    const tip = new THREE.ConeGeometry(0.042, 0.1, 12);
    tip.rotateZ(-Math.PI / 2);
    addMesh(root, tip, getMat('metalDark'), px + 0.26, py, pz);
  }
}

export function buildMunition3DGroup(id: MunitionId): THREE.Group {
  const root = new THREE.Group();

  if (id === 'iskander') {
    // 9M723 Iskander-M Ballistic Missile (exact match to reference screenshot)
    // Nose points +X, tail points -X
    const r = 0.34;
    // Matte olive cylindrical main body (-1.65 to +1.05) -> cylinder aligned along X
    const cylGeo = new THREE.CylinderGeometry(r, r, 2.75, 28, 1);
    cylGeo.rotateZ(-Math.PI / 2);
    // Rotate around X so stencil text faces outward (+Z / +Y) cleanly
    cylGeo.rotateX(0.35);
    addMesh(root, cylGeo, getMat('iskanderBody'), -0.25, 0, 0);

    // Mid-body raised collar clamp ring & rear shoulder step
    const collarGeo = new THREE.CylinderGeometry(r * 1.07, r * 1.07, 0.075, 28);
    collarGeo.rotateZ(-Math.PI / 2);
    addMesh(root, collarGeo, getMat('oliveLight'), -0.15, 0, 0);

    const forwardBandGeo = new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.055, 28);
    forwardBandGeo.rotateZ(-Math.PI / 2);
    addMesh(root, forwardBandGeo, getMat('oliveDark'), 1.09, 0, 0);

    // Boat-tail aft motor casing
    const boatGeo = new THREE.CylinderGeometry(r * 0.88, r, 0.32, 24);
    boatGeo.rotateZ(-Math.PI / 2);
    addMesh(root, boatGeo, getMat('oliveDark'), -1.78, 0, 0);

    // Inner exhaust nozzle bell
    const nozGeo = new THREE.CylinderGeometry(r * 0.62, r * 0.78, 0.14, 20);
    nozGeo.rotateZ(-Math.PI / 2);
    addMesh(root, nozGeo, getMat('metalDark'), -1.96, 0, 0);

    // Smooth ogive matte-black nosecone (+1.12 to +2.15)
    const conePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * 1.05;
      const rad = r * Math.pow(1 - t, 0.76);
      conePts.push(new THREE.Vector2(Math.max(0.008, rad), y));
    }
    const coneGeo = new THREE.LatheGeometry(conePts, 28);
    coneGeo.rotateZ(-Math.PI / 2);
    addMesh(root, coneGeo, getMat('blackCone'), 1.12, 0, 0);

    // 4 cropped trapezoidal aerodynamic tail fins in X-configuration
    const finShape = new THREE.Shape();
    finShape.moveTo(0.45, 0);
    finShape.lineTo(-0.34, 0);
    finShape.lineTo(-0.36, 0.34);
    finShape.lineTo(-0.08, 0.34);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    finGeo.translate(0, 0, -0.02);

    for (const rotX of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      const fin = new THREE.Mesh(finGeo, getMat('oliveDark'));
      fin.position.set(-1.46, 0, 0);
      fin.rotation.x = rotX;
      fin.castShadow = true;
      root.add(fin);
    }

    // Dorsal guidance conduit spine & machined tip seeker
    addMesh(root, new THREE.BoxGeometry(2.15, 0.06, 0.075), getMat('oliveLight'), -0.25, r + 0.012, 0);
    const tipCap = new THREE.ConeGeometry(0.055, 0.16, 16);
    tipCap.rotateZ(-Math.PI / 2);
    addMesh(root, tipCap, getMat('silverMetal'), 2.18, 0, 0);
    // Recessed titanium exhaust ring around inner throat
    const tiRing = new THREE.CylinderGeometry(r * 0.72, r * 0.86, 0.08, 22);
    tiRing.rotateZ(-Math.PI / 2);
    addMesh(root, tiRing, getMat('samNozzleTi'), -1.9, 0, 0);

    // Rear control vane tabs
    for (const rotX of [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5]) {
      const tab = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.04), getMat('metalDark'));
      tab.position.set(-1.86, Math.cos(rotX) * 0.31, Math.sin(rotX) * 0.31);
      tab.rotation.x = rotX;
      root.add(tab);
    }
    return root;
  }

  if (id === 'shahed-136' || id === 'shahed-238') {
    const isJet = id === 'shahed-238';
    const bodyMat = getMat('shahedCharcoal');
    const wingMat = getMat('shahedWingCharcoal');

    const wingSpan = 1.55;
    const wingTipX = -1.38;
    const wingL = makeDeltaWingGeo(1.38, wingSpan, 0.56, 0.052);
    addMesh(root, wingL, wingMat, -0.1, -0.024, 0);
    const wingR = makeDeltaWingGeo(1.38, wingSpan, 0.56, 0.052);
    wingR.scale(1, 1, -1);
    addMesh(root, wingR, wingMat, -0.1, -0.024, 0);

    for (const side of [-1, 1]) {
      const fillet = new THREE.BoxGeometry(1.78, 0.048, 0.17);
      addMesh(root, fillet, bodyMat, -0.16, 0.005, side * 0.24, 0, side * -0.08, 0);
    }

    const fusePts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 1.85),
      new THREE.Vector2(0.155, 1.52),
      new THREE.Vector2(0.24, 1.02),
      new THREE.Vector2(0.25, -0.58),
      new THREE.Vector2(0.21, -1.42),
      new THREE.Vector2(0.14, -1.62),
    ];
    const fuseGeo = new THREE.LatheGeometry(fusePts, 22);
    fuseGeo.rotateZ(-Math.PI / 2);
    fuseGeo.scale(1, 0.78, 1.0);
    addMesh(root, fuseGeo, bodyMat, 0, 0.02, 0);

    addUavPitotAndAntennas(
      root,
      [1.88, 0.02, 0],
      [0.24, 0.21, 0],
      [-0.4, 0.2, 0],
      [0.78, -0.14, 0],
    );
    addUavPanelDetails(
      root,
      [
        [0.68, 0.19, 0, 0.28, 0.018, 0.22],
        [-0.12, 0.18, 0, 0.22, 0.016, 0.18],
        [-0.62, 0.02, 0.48, 0.22, 0.016, 0.16],
        [-0.62, 0.02, -0.48, 0.22, 0.016, 0.16],
      ],
      true,
    );

    addUavControlLinkages(root, [
      { x: -1.44, y: -0.01, z: 0.78, span: 0.86, chord: 0.068 },
      { x: -1.44, y: -0.01, z: -0.78, span: 0.86, chord: 0.068 },
    ]);

    if (isJet) {
      const noseGeo = new THREE.SphereGeometry(0.165, 16, 12);
      noseGeo.scale(1.65, 0.82, 0.9);
      addMesh(root, noseGeo, getMat('geranDarkPod'), 1.56, 0.02, 0);
      addMesh(root, new THREE.BoxGeometry(0.68, 0.15, 0.22), getMat('metalDark'), -0.45, 0.21, 0);
      addMesh(root, new THREE.BoxGeometry(0.06, 0.11, 0.16), getMat('uavRadiatorPerf'), -0.11, 0.21, 0);
      addMesh(root, new THREE.BoxGeometry(0.14, 0.022, 0.22), getMat('samNozzleTi'), -0.16, 0.14, 0);

      const jetCowling = new THREE.CylinderGeometry(0.18, 0.22, 0.58, 18);
      jetCowling.rotateZ(-Math.PI / 2);
      addMesh(root, jetCowling, getMat('samNozzleTi'), -1.56, 0.02, 0);
      const radBand = new THREE.CylinderGeometry(0.195, 0.2, 0.14, 18);
      radBand.rotateZ(-Math.PI / 2);
      addMesh(root, radBand, getMat('uavRadiatorPerf'), -1.42, 0.02, 0);
      const exhaustRing = new THREE.CylinderGeometry(0.175, 0.185, 0.08, 18);
      exhaustRing.rotateZ(-Math.PI / 2);
      addMesh(root, exhaustRing, getMat('uavExhaustPipe'), -1.8, 0.02, 0);
      const exhaust = new THREE.CylinderGeometry(0.13, 0.16, 0.2, 16);
      exhaust.rotateZ(-Math.PI / 2);
      addMesh(root, exhaust, getMat('metalDark'), -1.88, 0.02, 0);
      const innerCone = new THREE.ConeGeometry(0.08, 0.18, 12);
      innerCone.rotateZ(Math.PI / 2);
      addMesh(root, innerCone, getMat('samNozzleTi'), -1.92, 0.02, 0);
    } else {
      const tacRing = new THREE.CylinderGeometry(0.222, 0.236, 0.14, 20);
      tacRing.rotateZ(-Math.PI / 2);
      tacRing.scale(1, 0.78, 1.0);
      addMesh(root, tacRing, getMat('shahedBandCharcoal'), 1.15, 0.02, 0);
      addMesh(root, new THREE.SphereGeometry(0.052, 10, 8), getMat('uavEoLens'), 1.7, -0.02, 0);
      addUavPropEngineBay(root, -1.54, 0.02, 0, 0.9, 'pusher', 'boxer');
    }

    const tipZ = wingSpan - 0.01;
    const tipX = wingTipX + 0.22;
    const tipFinShape = new THREE.Shape();
    tipFinShape.moveTo(0.28, -0.18);
    tipFinShape.lineTo(-0.36, -0.18);
    tipFinShape.lineTo(-0.46, 0.42);
    tipFinShape.lineTo(-0.08, 0.42);
    tipFinShape.closePath();
    const tipGeo = new THREE.ExtrudeGeometry(tipFinShape, { depth: 0.03, bevelEnabled: false });
    tipGeo.translate(0, 0, -0.015);
    addMesh(root, tipGeo, wingMat, tipX, 0.02, tipZ);
    addMesh(root, tipGeo, wingMat, tipX, 0.02, -tipZ);
    addMesh(root, new THREE.BoxGeometry(0.045, 0.42, 0.038), getMat('metalDark'), tipX - 0.08, 0.14, tipZ);
    addMesh(root, new THREE.BoxGeometry(0.045, 0.42, 0.038), getMat('metalDark'), tipX - 0.08, 0.14, -tipZ);
    addUavNavLights(root, tipX + 0.02, -0.01, -tipZ - 0.02, tipX + 0.02, -0.01, tipZ + 0.02);
    return root;
  }

  if (id === 'gerbera-warhead' || id === 'gerbera-foam') {
    // Photo 1 (NV БПЛА ГЕРБЕРА): Dark charcoal polystyrene foam cropped-delta wing,
    // stepped/kinked leading edge, protruding rounded nose, SINGLE central dorsal tail fin,
    // exposed yellow-ochre tail foam cutout + rear pusher wood/carbon prop + white trailing-edge linkage horns.
    const isFoam = id === 'gerbera-foam';
    const bodyMat = isFoam ? getMat('gerberaDarkFoamAlt') : getMat('gerberaDarkFoam');
    const darkMat = getMat('metalDark');
    const silverMat = getMat('silverMetal');

    // Stepped cranked delta planform matching Photo 1 silhouette (zero wingtip winglets)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(1.22, 0);
    wingShape.lineTo(0.84, 0.18);
    wingShape.lineTo(0.45, 0.25);
    wingShape.lineTo(-0.82, 1.48);
    wingShape.lineTo(-1.12, 1.48);
    wingShape.lineTo(-0.98, 0.26);
    wingShape.lineTo(-1.12, 0.18);
    wingShape.lineTo(-1.12, 0);
    wingShape.closePath();

    const wingL = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.056,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 2,
    });
    wingL.rotateX(-Math.PI / 2);
    addMesh(root, wingL, bodyMat, 0, -0.025, 0);

    const wingR = wingL.clone();
    wingR.scale(1, 1, -1);
    addMesh(root, wingR, bodyMat, 0, -0.025, 0);

    // Sculpted central fuselage spine tapering smoothly into protruding rounded nose
    const fusePts: THREE.Vector2[] = [
      new THREE.Vector2(0.012, 1.62),
      new THREE.Vector2(0.125, 1.38),
      new THREE.Vector2(0.165, 0.92),
      new THREE.Vector2(0.185, 0.15),
      new THREE.Vector2(0.16, -0.78),
      new THREE.Vector2(0.12, -1.16),
    ];
    const fuseGeo = new THREE.LatheGeometry(fusePts, 20);
    fuseGeo.rotateZ(-Math.PI / 2);
    fuseGeo.scale(1, 0.84, 0.95);
    addMesh(root, fuseGeo, bodyMat, 0, 0.04, 0);

    // Protruding nose tip + thermal camera window (warhead variant gets warhead collar & EO ball)
    const noseTip = new THREE.SphereGeometry(0.122, 14, 10);
    noseTip.scale(1.45, 0.82, 0.9);
    addMesh(root, noseTip, isFoam ? bodyMat : getMat('geranDarkPod'), 1.36, 0.04, 0);
    if (!isFoam) {
      const whRing = new THREE.CylinderGeometry(0.164, 0.168, 0.12, 16);
      whRing.rotateZ(-Math.PI / 2);
      addMesh(root, whRing, darkMat, 0.88, 0.04, 0);
      addUavEoStation(root, 1.1, -0.075, 0, 0.56);
    } else {
      // Lightweight construction tape seam across nose
      const tapeRing = new THREE.CylinderGeometry(0.16, 0.164, 0.07, 16);
      tapeRing.rotateZ(-Math.PI / 2);
      addMesh(root, tapeRing, getMat('shahedFoamTape'), 0.88, 0.04, 0);
    }

    // SINGLE central swept black/charcoal dorsal vertical tail fin (matches Photo 1 "ЫЫ002" fin)
    const finShape = new THREE.Shape();
    finShape.moveTo(0.32, 0);
    finShape.lineTo(-0.24, 0);
    finShape.lineTo(-0.34, 0.42);
    finShape.lineTo(-0.08, 0.42);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 1,
    });
    finGeo.translate(0, 0, -0.015);
    addMesh(root, finGeo, darkMat, -0.78, 0.11, 0);
    // White tail number stencil strip on vertical fin flanks
    addMesh(root, new THREE.BoxGeometry(0.18, 0.065, 0.036), getMat('parodyaSpinnerWhite'), -0.82, 0.25, 0, 0, 0, -0.32);

    // Exposed yellow-ochre polystyrene foam engine cradle block at rear tail cutout (signature Photo 1 detail)
    addMesh(root, new THREE.BoxGeometry(0.24, 0.16, 0.26), getMat('gerberaYellowFoam'), -1.08, 0.02, 0);

    // 3 white/metallic elevon control horns & linkages along trailing edge of each wing (visible in Photo 1)
    for (const side of [-1, 1]) {
      // Split elevon panel seam strip
      addMesh(root, new THREE.BoxGeometry(0.06, 0.02, 0.96), getMat('uavCarbonProp'), -1.04, 0.01, side * 0.84, 0, side * 0.11, 0);
      for (const frac of [0.38, 0.68, 0.96]) {
        const hz = side * (0.22 + frac * 1.14);
        const hx = -1.02 - frac * 0.08;
        addMesh(root, new THREE.BoxGeometry(0.09, 0.024, 0.02), silverMat, hx + 0.05, 0.042, hz);
        addMesh(root, new THREE.BoxGeometry(0.032, 0.036, 0.014), getMat('parodyaSpinnerWhite'), hx, 0.035, hz);
      }
      // Circular dark wing fuel/electronics inspection hatches
      addMesh(root, new THREE.CylinderGeometry(0.07, 0.07, 0.018, 12), darkMat, -0.58, 0.035, side * 0.78);
      addMesh(root, new THREE.CylinderGeometry(0.055, 0.055, 0.018, 12), getMat('stealthGrey'), -0.25, 0.035, side * 0.48);
    }

    // Tallysman CRPA anti-jamming disc + dorsal whip antenna + Pitot + fuselage access hatches
    addUavPanelDetails(
      root,
      [
        [0.42, 0.175, 0, 0.26, 0.016, 0.18],
        [-0.22, 0.165, 0, 0.22, 0.016, 0.15],
      ],
      true,
    );
    addUavPitotAndAntennas(root, [1.62, 0.04, 0], [0.16, 0.195, 0], [-0.45, 0.18, 0], [0.6, -0.09, 0]);

    // Rear pusher engine & 2-blade wood/amber-tipped propeller
    addUavPropEngineBay(root, -1.24, 0.02, 0, 0.78, 'pusher', 'inline', 'wood');
    return root;
  }

  if (id === 'gerbera-2' || id === 'gerbera-2-foam') {
    // Photo 2: Crisp satin-white molded composite delta wing, bold black carbon-tape wing-root joins,
    // black trailing-edge elevon hinge strip + 3 black pushrod actuators per wing, tall white single central vertical fin,
    // black vertical dorsal whip antenna, and exposed silver finned rear pusher piston engine + wood prop!
    const isFoam = id === 'gerbera-2-foam';
    const whiteMat = getMat('gerbera2White');
    const carbonMat = getMat('uavCarbonProp');
    const darkMat = getMat('metalDark');

    // Sleek white cropped-delta wing planform matching Photo 2
    const wingShape = new THREE.Shape();
    wingShape.moveTo(1.26, 0);
    wingShape.lineTo(0.82, 0.22);
    wingShape.lineTo(-0.88, 1.56);
    wingShape.lineTo(-1.18, 1.56);
    wingShape.lineTo(-1.02, 0.22);
    wingShape.lineTo(-1.18, 0.15);
    wingShape.lineTo(-1.18, 0);
    wingShape.closePath();

    const wingL = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.058,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    wingL.rotateX(-Math.PI / 2);
    addMesh(root, wingL, whiteMat, 0, -0.026, 0);

    const wingR = wingL.clone();
    wingR.scale(1, 1, -1);
    addMesh(root, wingR, whiteMat, 0, -0.026, 0);

    // Smooth white blended fuselage nose & raised boxy-rounded dorsal avionics spine
    const fusePts: THREE.Vector2[] = [
      new THREE.Vector2(0.012, 1.66),
      new THREE.Vector2(0.13, 1.42),
      new THREE.Vector2(0.2, 0.92),
      new THREE.Vector2(0.21, -0.15),
      new THREE.Vector2(0.18, -0.92),
      new THREE.Vector2(0.13, -1.24),
    ];
    const fuseGeo = new THREE.LatheGeometry(fusePts, 22);
    fuseGeo.rotateZ(-Math.PI / 2);
    fuseGeo.scale(1, 0.88, 0.96);
    addMesh(root, fuseGeo, whiteMat, 0, 0.045, 0);
    addMesh(root, new THREE.BoxGeometry(1.72, 0.14, 0.24), whiteMat, -0.06, 0.16, 0);

    // Warhead variant adds dark chin thermal dome & nose payload ring; foam stays sleek white
    if (!isFoam) {
      const band = new THREE.CylinderGeometry(0.195, 0.2, 0.09, 18);
      band.rotateZ(-Math.PI / 2);
      addMesh(root, band, darkMat, 0.98, 0.045, 0);
      addUavEoStation(root, 1.04, -0.09, 0, 0.6);
    }

    // Tall sweeping WHITE single central dorsal vertical stabilizer (signature Photo 2 silhouette)
    const finShape = new THREE.Shape();
    finShape.moveTo(0.46, 0);
    finShape.lineTo(-0.24, 0);
    finShape.lineTo(-0.28, 0.56);
    finShape.lineTo(0.06, 0.56);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    finGeo.translate(0, 0, -0.016);
    addMesh(root, finGeo, whiteMat, -0.92, 0.16, 0);

    // Black carbon-tape reinforcement strips along wing-root joins + black elevon hinge line & 3 black control linkages per wing (Photo 2!)
    for (const side of [-1, 1]) {
      // Longitudinal black carbon seam strip along fuselage-wing root join
      addMesh(root, new THREE.BoxGeometry(1.68, 0.022, 0.048), carbonMat, -0.18, 0.06, side * 0.23, 0, side * 0.04, 0);
      // Black trailing-edge elevon hinge seam strip
      addMesh(root, new THREE.BoxGeometry(0.055, 0.022, 1.18), carbonMat, -1.07, 0.015, side * 0.88, 0, side * 0.12, 0);
      // 3 distinct black control horns + pushrods spaced along each wing (exactly like Photo 2)
      for (const frac of [0.22, 0.56, 0.86]) {
        const hz = side * (0.28 + frac * 1.18);
        const hx = -1.02 - frac * 0.1;
        addMesh(root, new THREE.BoxGeometry(0.14, 0.026, 0.026), carbonMat, hx + 0.07, 0.045, hz);
        addMesh(root, new THREE.BoxGeometry(0.036, 0.038, 0.016), darkMat, hx, 0.038, hz);
      }
      // Signature black rectangular mid-wing hatch + subtle fasteners (visible in Photo 2)
      addMesh(root, new THREE.BoxGeometry(0.16, 0.018, 0.14), carbonMat, -0.52, 0.036, side * 0.72);
    }

    // Black vertical dorsal whip antenna standing forward of the vertical fin + Pitot + dorsal hatch seams
    addUavPanelDetails(
      root,
      [
        [0.48, 0.22, 0, 0.24, 0.016, 0.17],
        [-0.08, 0.22, 0, 0.22, 0.016, 0.16],
      ],
      true,
    );
    addMesh(root, new THREE.CylinderGeometry(0.015, 0.02, 0.03, 8), darkMat, -0.36, 0.23, 0);
    addMesh(root, new THREE.CylinderGeometry(0.005, 0.009, 0.25, 8), carbonMat, -0.36, 0.35, 0);
    addUavPitotAndAntennas(root, [1.66, 0.045, 0], [0.22, 0.23, 0], undefined, [0.58, -0.1, 0]);

    // Exposed silver-metallic rear pusher piston engine + curved exhaust + amber wood 2-blade prop (Photo 2!)
    addUavPropEngineBay(root, -1.32, 0.04, 0, 0.82, 'pusher', 'inline', 'wood');
    return root;
  }

  if (id === 'harpy-a1') {
    // Photo 4 (БПЛА-комплекс «Гарпия-А1»): Dark charcoal-slate Shahed-136-derived cropped-delta airframe,
    // protruding cylindrical nose + blended swept delta wings, angular wingtip endplate winglets (above & below),
    // exposed rear pusher engine & prop, thin forward port antenna, and signature pale-grey rear starboard hatch panel!
    const darkWingMat = getMat('harpyCharcoal');
    const darkMat = getMat('metalDark');

    const wingSpan = 1.62;
    const wingTipX = -1.36;
    const wingL = makeDeltaWingGeo(1.42, wingSpan, 0.56, 0.056);
    addMesh(root, wingL, darkWingMat, -0.1, -0.024, 0);
    const wingR = makeDeltaWingGeo(1.42, wingSpan, 0.56, 0.056);
    wingR.scale(1, 1, -1);
    addMesh(root, wingR, darkWingMat, -0.1, -0.024, 0);

    // Smooth blended wing-root strake fillets
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(1.86, 0.052, 0.18), darkWingMat, -0.14, 0.006, side * 0.25, 0, side * -0.08, 0);
    }

    // Protruding cylindrical dark nose & fuselage spine matching Photo 4 silhouette
    const fusePts: THREE.Vector2[] = [
      new THREE.Vector2(0.012, 1.96),
      new THREE.Vector2(0.155, 1.66),
      new THREE.Vector2(0.24, 1.06),
      new THREE.Vector2(0.25, -0.58),
      new THREE.Vector2(0.21, -1.44),
      new THREE.Vector2(0.14, -1.64),
    ];
    const fuseGeo = new THREE.LatheGeometry(fusePts, 22);
    fuseGeo.rotateZ(-Math.PI / 2);
    fuseGeo.scale(1, 0.8, 0.96);
    addMesh(root, fuseGeo, darkWingMat, 0, 0.02, 0);

    // Signature pale-grey rectangular inspection hatch panel on rear starboard inner wing (matching Photo 4!)
    addMesh(root, new THREE.BoxGeometry(0.42, 0.022, 0.28), getMat('harpyHatchGrey'), -1.04, 0.022, 0.38, 0, 0.08, 0);
    addMesh(root, new THREE.BoxGeometry(0.42, 0.022, 0.28), getMat('harpyHatchGrey'), -1.04, -0.022, 0.38, 0, 0.08, 0);

    // Fine riveted hatches & control linkages along trailing edges
    addUavPanelDetails(
      root,
      [
        [0.74, 0.19, 0, 0.3, 0.018, 0.22],
        [-0.14, 0.18, 0, 0.24, 0.016, 0.18],
        [-0.72, 0.025, -0.62, 0.24, 0.016, 0.18],
      ],
      true,
    );
    addUavControlLinkages(root, [
      { x: -1.46, y: -0.01, z: 0.84, span: 0.88, chord: 0.07 },
      { x: -1.46, y: -0.01, z: -0.84, span: 0.88, chord: 0.07 },
    ]);

    // Forward nose Pitot, CRPA disc, and angled port-side forward whip antenna (visible in Photo 4!)
    addUavPitotAndAntennas(root, [1.98, 0.02, 0], [0.24, 0.21, 0], [-0.42, 0.2, 0], [0.8, -0.14, 0]);
    addMesh(
      root,
      new THREE.CylinderGeometry(0.005, 0.009, 0.34, 8),
      getMat('uavCarbonProp'),
      0.54,
      0.01,
      -0.36,
      0.95,
      0,
      -0.35,
    );

    // Exposed rear pusher boxer piston engine + cooling exhausts + 2-blade prop
    addUavPropEngineBay(root, -1.56, 0.02, 0, 0.92, 'pusher', 'boxer', 'carbon');

    // Angular endplate wingtip winglets extending above and below wingtips (matching Photo 4 silhouette!)
    const tipZ = wingSpan - 0.01;
    const tipX = wingTipX + 0.2;
    const tipFinShape = new THREE.Shape();
    tipFinShape.moveTo(0.28, -0.2);
    tipFinShape.lineTo(-0.36, -0.2);
    tipFinShape.lineTo(-0.46, 0.44);
    tipFinShape.lineTo(-0.06, 0.44);
    tipFinShape.closePath();
    const tipGeo = new THREE.ExtrudeGeometry(tipFinShape, { depth: 0.032, bevelEnabled: false });
    tipGeo.translate(0, 0, -0.016);
    addMesh(root, tipGeo, darkWingMat, tipX, 0.02, tipZ);
    addMesh(root, tipGeo, darkWingMat, tipX, 0.02, -tipZ);
    addMesh(root, new THREE.BoxGeometry(0.045, 0.44, 0.04), darkMat, tipX - 0.08, 0.14, tipZ);
    addMesh(root, new THREE.BoxGeometry(0.045, 0.44, 0.04), darkMat, tipX - 0.08, 0.14, -tipZ);
    addUavNavLights(root, tipX + 0.02, -0.01, -tipZ - 0.02, tipX + 0.02, -0.01, tipZ + 0.02);
    return root;
  }

  if (id === 'parodya') {
    // Photo 3 (Дрон «Пародия»): Light dove-grey boxy slab-sided fuselage, straight unswept HIGH WING,
    // crisp white nose spinner cone + natural birch-wood 2-blade TRACTOR propeller AT THE FRONT NOSE,
    // side cheek cooling intake slot, conventional rear tailplane + tall dark-charcoal vertical stabilizer fin!
    const doveMat = getMat('parodyaDoveGrey');
    const darkMat = getMat('metalDark');
    const carbonMat = getMat('uavCarbonProp');

    // Faceted boxy fuselage profile (matching Photo 3's slanted front upper nose deck & tapering rear boom)
    const fuseProfile = new THREE.Shape();
    fuseProfile.moveTo(1.26, -0.06);
    fuseProfile.lineTo(1.12, 0.1);
    fuseProfile.lineTo(0.56, 0.24);
    fuseProfile.lineTo(-0.38, 0.24);
    fuseProfile.lineTo(-1.38, 0.08);
    fuseProfile.lineTo(-1.38, -0.04);
    fuseProfile.lineTo(-0.28, -0.2);
    fuseProfile.lineTo(0.84, -0.22);
    fuseProfile.lineTo(1.22, -0.14);
    fuseProfile.closePath();

    const fuseGeo = new THREE.ExtrudeGeometry(fuseProfile, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 2,
    });
    fuseGeo.translate(0, 0, -0.17);
    addMesh(root, fuseGeo, doveMat, 0, 0, 0);

    // Side vertical dark cooling intake slots on forward flanks + small upper-nose telemetry port (visible in Photo 3!)
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.065, 0.16, 0.024), darkMat, 0.88, -0.04, side * 0.19);
    }
    addMesh(root, new THREE.CylinderGeometry(0.022, 0.026, 0.018, 10), darkMat, 0.92, 0.14, 0);

    // White nose spinner cone + natural birch-wood 2-blade TRACTOR propeller at the nose (+X)
    const spinner = new THREE.ConeGeometry(0.115, 0.24, 18);
    spinner.rotateZ(-Math.PI / 2);
    addMesh(root, spinner, getMat('parodyaSpinnerWhite'), 1.4, -0.08, 0);
    const propBladeSpan = 0.82;
    const half = propBladeSpan * 0.5;
    for (const bSign of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.024, half, 0.072), getMat('woodPropAmber'));
      blade.position.set(1.29, -0.08 + bSign * (half * 0.5 + 0.03), 0);
      blade.rotation.set(0.32, bSign * 0.28, 0);
      blade.castShadow = true;
      root.add(blade);
    }

    // Straight rectangular HIGH WING mounted cleanly atop the flat fuselage deck (Photo 3!)
    const halfWingSpan = 1.68;
    const wingPanelGeo = new THREE.BoxGeometry(0.46, 0.042, halfWingSpan * 2);
    addMesh(root, wingPanelGeo, doveMat, 0.12, 0.245, 0);
    // Wingtip endcaps
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.47, 0.056, 0.03), doveMat, 0.12, 0.245, side * halfWingSpan);
      // Black full-span trailing-edge aileron/flap hinge seam strip + actuator pushrod horns
      addMesh(root, new THREE.BoxGeometry(0.055, 0.02, 1.42), carbonMat, -0.12, 0.246, side * 0.92);
      for (const hz of [0.46, 0.92, 1.38]) {
        addMesh(root, new THREE.BoxGeometry(0.12, 0.024, 0.022), darkMat, -0.04, 0.272, side * hz);
      }
    }

    // Conventional tail empennage: straight tapered horizontal stabilizer + tall dark-charcoal vertical fin (Photo 3!)
    const hTailGeo = new THREE.BoxGeometry(0.28, 0.028, 1.06);
    addMesh(root, hTailGeo, doveMat, -1.26, 0.04, 0);
    const vFinShape = new THREE.Shape();
    vFinShape.moveTo(0.28, 0);
    vFinShape.lineTo(-0.22, 0);
    vFinShape.lineTo(-0.28, 0.62);
    vFinShape.lineTo(-0.06, 0.62);
    vFinShape.closePath();
    const vFinGeo = new THREE.ExtrudeGeometry(vFinShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 1,
    });
    vFinGeo.translate(0, 0, -0.014);
    addMesh(root, vFinGeo, carbonMat, -1.24, 0.07, 0);

    // Subtle fuselage access hatch + Pitot + compact Luneburg radar-reflector dome behind wing
    addUavPanelDetails(
      root,
      [
        [0.45, 0.245, 0, 0.22, 0.016, 0.18],
        [-0.56, 0.21, 0, 0.2, 0.016, 0.14],
      ],
      true,
    );
    addUavLuneburgReflector(root, -0.32, 0.24, 0, 0.52);
    addUavPitotAndAntennas(root, [1.2, 0.12, 0.14], undefined, [-0.82, 0.17, 0], [0.22, -0.22, 0]);
    return root;
  }

  if (id === 'geran-5') {
    // Geran-5 (Karrar-derived jet drone in matte night charcoal/graphite, zero white parts)
    const r = 0.19;
    const bodyMat = getMat('shahedCharcoal');
    const wingMat = getMat('shahedWingCharcoal');
    const darkMat = getMat('metalDark');
    const podMat = getMat('geranDarkPod');

    const bodyCyl = new THREE.CylinderGeometry(r, r, 2.25, 24);
    bodyCyl.rotateZ(-Math.PI / 2);
    addMesh(root, bodyCyl, bodyMat, -0.22, 0.02, 0);

    for (const rx of [-0.95, -0.35, 0.28, 0.78]) {
      const ring = new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.022, 22);
      ring.rotateZ(-Math.PI / 2);
      addMesh(root, ring, darkMat, rx, 0.02, 0);
    }

    const nosePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * 0.86;
      const rad = r * Math.pow(1 - t, 0.68);
      nosePts.push(new THREE.Vector2(Math.max(0.012, rad), y));
    }
    const noseGeo = new THREE.LatheGeometry(nosePts, 24);
    noseGeo.rotateZ(-Math.PI / 2);
    addMesh(root, noseGeo, bodyMat, 0.9, 0.02, 0);

    const tailCap = new THREE.SphereGeometry(r * 0.98, 18, 12);
    tailCap.scale(1.45, 0.95, 0.96);
    addMesh(root, tailCap, bodyMat, -1.34, 0.02, 0);

    // Smooth wing-root fairings + straight tapered wings + wingtip nav lights
    const wingL = makeSweptWingGeo(0.36, 0.25, 1.52, 0.06, 0.036);
    addMesh(root, wingL, wingMat, 0.12, 0.02, 0.14);
    const wingR = makeSweptWingGeo(0.36, 0.25, 1.52, 0.06, 0.036);
    wingR.scale(1, 1, -1);
    addMesh(root, wingR, wingMat, 0.12, 0.02, -0.14);
    addUavNavLights(root, 0.06, 0.02, -1.66, 0.06, 0.02, 1.66);

    const hTailL = makeSweptWingGeo(0.24, 0.17, 0.36, 0.03, 0.028);
    addMesh(root, hTailL, wingMat, -1.24, 0.02, 0.12);
    const hTailR = makeSweptWingGeo(0.24, 0.17, 0.36, 0.03, 0.028);
    hTailR.scale(1, 1, -1);
    addMesh(root, hTailR, wingMat, -1.24, 0.02, -0.12);

    const endFinShape = new THREE.Shape();
    endFinShape.moveTo(0.14, -0.12);
    endFinShape.lineTo(-0.18, -0.12);
    endFinShape.lineTo(-0.22, 0.36);
    endFinShape.lineTo(0.06, 0.36);
    endFinShape.closePath();
    const endFinGeo = new THREE.ExtrudeGeometry(endFinShape, { depth: 0.028, bevelEnabled: false });
    endFinGeo.translate(0, 0, -0.014);
    addMesh(root, endFinGeo, wingMat, -1.28, 0.02, 0.47);
    addMesh(root, endFinGeo, wingMat, -1.28, 0.02, -0.47);

    for (const side of [-1, 1]) {
      const fair = new THREE.CylinderGeometry(0.022, 0.026, 0.24, 8);
      fair.rotateZ(-Math.PI / 2);
      addMesh(root, fair, darkMat, -0.08, 0.0, side * 0.84);
      addMesh(root, new THREE.BoxGeometry(0.08, 0.02, 0.72), darkMat, -0.09, 0.022, side * 0.92);
    }

    addUavPitotAndAntennas(root, [1.82, 0.02, 0], [0.26, 0.21, 0], [-0.22, 0.21, 0], [0.72, -0.16, 0]);
    addUavPanelDetails(root, [
      [0.65, 0.2, 0, 0.24, 0.016, 0.18],
      [-0.58, 0.18, 0, 0.22, 0.016, 0.16],
    ]);

    // Dorsal parachute/avionics pod in dark tactical gunmetal (not bright white!)
    const dorsalPod = new THREE.CylinderGeometry(0.115, 0.115, 0.44, 16);
    dorsalPod.rotateZ(-Math.PI / 2);
    addMesh(root, dorsalPod, podMat, -1.04, 0.25, 0);
    const dorsalNose = new THREE.SphereGeometry(0.115, 14, 10);
    addMesh(root, dorsalNose, getMat('samNozzleTi'), -0.82, 0.25, 0);
    addMesh(root, new THREE.BoxGeometry(0.12, 0.09, 0.22), darkMat, -1.2, 0.24, 0);

    // Underslung Telefly turbojet pod with intake grille, radiator shroud & titanium/exhaust pipe
    const bellyPod = new THREE.CylinderGeometry(0.125, 0.145, 0.62, 18);
    bellyPod.rotateZ(-Math.PI / 2);
    addMesh(root, bellyPod, podMat, -1.04, -0.16, 0);
    const bellyGrill = new THREE.CylinderGeometry(0.132, 0.14, 0.14, 16);
    bellyGrill.rotateZ(-Math.PI / 2);
    addMesh(root, bellyGrill, getMat('uavRadiatorPerf'), -0.92, -0.16, 0);
    const bellyLip = new THREE.CylinderGeometry(0.11, 0.125, 0.12, 16);
    bellyLip.rotateZ(-Math.PI / 2);
    addMesh(root, bellyLip, darkMat, -0.7, -0.16, 0);
    const compCone = new THREE.ConeGeometry(0.055, 0.14, 12);
    compCone.rotateZ(-Math.PI / 2);
    addMesh(root, compCone, getMat('samNozzleTi'), -0.64, -0.16, 0);
    const jetPipe = new THREE.CylinderGeometry(0.095, 0.115, 0.34, 16);
    jetPipe.rotateZ(-Math.PI / 2);
    addMesh(root, jetPipe, getMat('uavExhaustPipe'), -1.48, -0.16, 0);
    const jetCore = new THREE.CylinderGeometry(0.072, 0.08, 0.08, 14);
    jetCore.rotateZ(-Math.PI / 2);
    addMesh(root, jetCore, darkMat, -1.66, -0.16, 0);
    return root;
  }

  if (id === 'geran-5-k5k') {
    // Geran-5 K5-K (NV infographic: matte dark-slate aerodynamic cruise fuselage 4m, high swept wings 3m, single vertical fin + horizontal tail, EO correlation system & TRD-200 bronze exhaust)
    const greyMat = getMat('geranK5Grey');
    const seamMat = getMat('kh69Grey');
    const darkMat = getMat('metalDark');
    const nozzleTanMat = getMat('geranK5NozzleTan');

    const fuseProfile: Array<[number, number]> = [
      [0.00, 0.112],
      [0.08, 0.145],
      [0.20, 0.178],
      [0.36, 0.200],
      [0.54, 0.204],
      [0.72, 0.188],
      [0.85, 0.140],
      [0.94, 0.072],
      [1.00, 0.012],
    ];
    const fusePts: THREE.Vector2[] = [];
    const totalFuseLen = 3.06;
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      let rad = fuseProfile[fuseProfile.length - 1][1];
      for (let k = 0; k < fuseProfile.length - 1; k++) {
        const [t0, r0] = fuseProfile[k];
        const [t1, r1] = fuseProfile[k + 1];
        if (t >= t0 && t <= t1) {
          const u = (t - t0) / Math.max(0.0001, t1 - t0);
          const smoothU = u * u * (3 - 2 * u);
          rad = r0 + (r1 - r0) * smoothU;
          break;
        }
      }
      fusePts.push(new THREE.Vector2(rad, t * totalFuseLen));
    }
    const fuseGeo = new THREE.LatheGeometry(fusePts, 28);
    fuseGeo.rotateZ(-Math.PI / 2);
    addMesh(root, fuseGeo, greyMat, -1.48, 0.02, 0);

    // Smooth upper wing-root fairing & circumferential service seams
    const dorsalFair = new THREE.SphereGeometry(0.185, 20, 14);
    dorsalFair.scale(3.6, 0.56, 0.92);
    addMesh(root, dorsalFair, greyMat, -0.14, 0.13, 0);
    for (const [rx, rr] of [
      [-1.08, 0.160],
      [-0.42, 0.199],
      [0.58, 0.194],
      [1.05, 0.152],
    ] as const) {
      const ring = new THREE.CylinderGeometry(rr, rr, 0.018, 24);
      ring.rotateZ(-Math.PI / 2);
      addMesh(root, ring, seamMat, rx, 0.02, 0);
    }

    // High-mounted swept wings + nav lights + aileron seam blisters
    const wingL = makeSweptWingGeo(0.62, 0.23, 1.08, 0.37, 0.036);
    addMesh(root, wingL, greyMat, -0.06, 0.135, 0.12);
    const wingR = makeSweptWingGeo(0.62, 0.23, 1.08, 0.37, 0.036);
    wingR.scale(1, 1, -1);
    addMesh(root, wingR, greyMat, -0.06, 0.135, -0.12);
    for (const side of [-1, 1]) {
      const seam = new THREE.BoxGeometry(0.018, 0.008, 0.72);
      addMesh(root, seam, seamMat, -0.40, 0.16, side * 0.62, 0, side * 0.19, 0);
    }
    addUavNavLights(root, -0.43, 0.135, -1.2, -0.43, 0.135, 1.2);

    // Swept horizontal tail + single central swept vertical tail fin
    const hTailL = makeSweptWingGeo(0.32, 0.14, 0.44, 0.22, 0.026);
    addMesh(root, hTailL, greyMat, -1.24, 0.03, 0.09);
    const hTailR = makeSweptWingGeo(0.32, 0.14, 0.44, 0.22, 0.026);
    hTailR.scale(1, 1, -1);
    addMesh(root, hTailR, greyMat, -1.24, 0.03, -0.09);
    const vFin = makeSweptWingGeo(0.40, 0.16, 0.48, 0.24, 0.026);
    vFin.translate(0, -0.013, 0);
    addMesh(root, vFin, greyMat, -1.21, 0.09, 0, Math.PI / 2, 0, 0);
    const rudderTrim = makeSweptWingGeo(0.08, 0.05, 0.42, 0.20, 0.028);
    rudderTrim.translate(0, -0.014, 0);
    addMesh(root, rudderTrim, seamMat, -1.39, 0.11, 0, Math.PI / 2, 0, 0);

    // Pitot probe, CRPA anti-jam array, dorsal whip antenna, belly EO "Susanin" window & hatches
    addUavPitotAndAntennas(root, [1.58, 0.02, 0], [0.56, 0.21, 0], [0.12, 0.22, 0]);
    addMesh(root, new THREE.BoxGeometry(0.18, 0.03, 0.12), darkMat, 0.96, -0.11, 0);
    addMesh(root, new THREE.SphereGeometry(0.044, 12, 10), getMat('uavEoLens'), 0.98, -0.12, 0);
    addUavPanelDetails(root, [
      [0.24, 0.2, 0, 0.24, 0.016, 0.18],
      [-0.78, 0.16, 0, 0.2, 0.016, 0.14],
    ]);

    // Slim ventral air intake with perforated radiator screen for internal TRD-200
    addMesh(root, new THREE.BoxGeometry(0.28, 0.055, 0.12), seamMat, -0.34, -0.175, 0);
    addMesh(root, new THREE.BoxGeometry(0.04, 0.042, 0.095), getMat('uavRadiatorPerf'), -0.20, -0.175, 0);

    // Rear TRD-200 turbojet exhaust cone in signature tan/bronze ceramic finish + inner turbine core
    const aftCollar = new THREE.CylinderGeometry(0.115, 0.112, 0.05, 22);
    aftCollar.rotateZ(-Math.PI / 2);
    addMesh(root, aftCollar, darkMat, -1.49, 0.02, 0);
    const nozzleBase = new THREE.CylinderGeometry(0.094, 0.110, 0.15, 22);
    nozzleBase.rotateZ(-Math.PI / 2);
    addMesh(root, nozzleBase, nozzleTanMat, -1.58, 0.02, 0);
    const nozzleLip = new THREE.CylinderGeometry(0.068, 0.086, 0.11, 22);
    nozzleLip.rotateZ(-Math.PI / 2);
    addMesh(root, nozzleLip, nozzleTanMat, -1.70, 0.02, 0);
    const nozzleCore = new THREE.CylinderGeometry(0.052, 0.056, 0.04, 18);
    nozzleCore.rotateZ(-Math.PI / 2);
    addMesh(root, nozzleCore, darkMat, -1.76, 0.02, 0);
    return root;
  }

  if (id === 'kh69') {
    // Kh-69 Stealth Cruise Missile: faceted low-observable square/trapezoidal hull, chine skirts,
    // flush recessed ventral air intake w/ metallic lip & compressor throat, DSMAC optical belly window,
    // red calibration port, brass suspension lugs, hinged folding wing fairings & stepped titanium nozzle
    const bodyM = getMat('kh69LightGrey');
    const trimM = getMat('kh69Grey');
    const darkM = getMat('metalDark');
    const tiM = getMat('samNozzleTi');
    addMesh(root, new THREE.BoxGeometry(2.65, 0.34, 0.36), bodyM, -0.08, 0, 0);
    // Angled faceted upper stealth deck & side chine skirts
    addMesh(root, new THREE.BoxGeometry(2.42, 0.06, 0.24), trimM, -0.04, 0.19, 0);
    addMesh(root, new THREE.BoxGeometry(2.24, 0.04, 0.44), trimM, -0.04, -0.01, 0);

    // Chined faceted stealth nose + machined seeker bevel
    const nose = new THREE.SphereGeometry(0.21, 18, 14);
    nose.scale(1.88, 0.8, 0.88);
    addMesh(root, nose, bodyM, 1.36, 0, 0);
    addMesh(root, new THREE.BoxGeometry(0.14, 0.03, 0.18), darkM, 1.62, -0.04, 0);

    // Dorsal calibration disc + flush intake screen + GPS/data blades + brass suspension lugs
    const redPort = new THREE.CylinderGeometry(0.064, 0.068, 0.035, 16);
    addMesh(root, redPort, getMat('redCap'), 0.42, 0.22, -0.04);
    addMesh(root, new THREE.BoxGeometry(0.22, 0.035, 0.14), getMat('uavRadiatorPerf'), 0.16, 0.215, 0);
    addMesh(root, new THREE.BoxGeometry(0.09, 0.055, 0.014), darkM, -0.58, 0.24, 0);
    for (const lx of [0.12, -0.44]) {
      addMesh(root, new THREE.BoxGeometry(0.05, 0.075, 0.045), getMat('brassMetal'), lx, 0.24, 0);
    }
    // Ventral flush turbojet intake scoop + perforated screen + coated DSMAC belly lens
    addMesh(root, new THREE.BoxGeometry(0.64, 0.09, 0.18), darkM, -0.52, -0.2, 0);
    addMesh(root, new THREE.BoxGeometry(0.06, 0.07, 0.15), getMat('uavRadiatorPerf'), -0.2, -0.2, 0);
    addMesh(root, new THREE.BoxGeometry(0.18, 0.03, 0.14), darkM, 0.92, -0.17, 0);
    addMesh(root, new THREE.SphereGeometry(0.056, 12, 10), getMat('uavEoLens'), 0.92, -0.175, 0);

    // Short cropped mid-wings with hinge actuator fairings & control flap strips
    const wL = makeSweptWingGeo(0.36, 0.22, 0.94, 0.26, 0.03);
    addMesh(root, wL, bodyM, -0.1, 0.07, 0.16);
    const wR = makeSweptWingGeo(0.36, 0.22, 0.94, 0.26, 0.03);
    wR.scale(1, 1, -1);
    addMesh(root, wR, bodyM, -0.1, 0.07, -0.16);
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.24, 0.042, 0.06), trimM, -0.06, 0.08, side * 0.24);
      addMesh(root, new THREE.BoxGeometry(0.18, 0.032, 0.05), darkM, -0.28, 0.07, side * 0.56);
    }

    // 4 compact rear fins + stepped titanium heat shield & turbine exhaust throat
    const tf = makeSweptWingGeo(0.28, 0.16, 0.36, 0.16, 0.026);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, tf, bodyM, -1.26, 0, 0, rx, 0, 0);
    }
    const collar = new THREE.CylinderGeometry(0.18, 0.2, 0.08, 12);
    collar.rotateZ(-Math.PI / 2);
    addMesh(root, collar, darkM, -1.42, 0, 0);
    const tail = new THREE.CylinderGeometry(0.13, 0.17, 0.24, 12);
    tail.rotateZ(-Math.PI / 2);
    addMesh(root, tail, tiM, -1.52, 0, 0);
    const nozCore = new THREE.CylinderGeometry(0.09, 0.11, 0.09, 12);
    nozCore.rotateZ(-Math.PI / 2);
    addMesh(root, nozCore, darkM, -1.65, 0, 0);
    return root;
  }

  if (id === 'kh101') {
    // Kh-101 strategic cruise missile: chined low-observable stealth hull, Pitot, recessed Otblesk-U DSMAC belly window,
    // deployable TRDD-50A underbelly turbojet pod w/ perforated intake grille & titanium exhaust shroud, brass suspension lugs
    const bodyMat = getMat('kh101Body');
    const wingMat = getMat('kinzhalWhite');
    const darkM = getMat('metalDark');
    const tiM = getMat('samNozzleTi');

    const noseGeo = new THREE.ConeGeometry(0.21, 0.78, 16);
    noseGeo.rotateZ(-Math.PI / 2);
    noseGeo.scale(1, 0.84, 1.06);
    addMesh(root, noseGeo, wingMat, 1.56, 0, 0);
    addMesh(root, new THREE.CylinderGeometry(0.008, 0.014, 0.22, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 2.02, 0, 0);

    const mid = new THREE.CylinderGeometry(0.21, 0.21, 2.58, 18);
    mid.rotateZ(-Math.PI / 2);
    mid.rotateX(0.45);
    mid.scale(1, 0.86, 1.05);
    addMesh(root, mid, bodyMat, -0.05, 0, 0);
    // Low-observable side stealth chines & dorsal raceway spine
    addMesh(root, new THREE.BoxGeometry(2.15, 0.038, 0.44), getMat('stealthGrey'), -0.05, -0.01, 0);
    addMesh(root, new THREE.BoxGeometry(1.75, 0.036, 0.07), wingMat, -0.1, 0.18, 0);
    for (const sx of [-0.75, 0.28, 1.16]) {
      const band = new THREE.CylinderGeometry(0.214, 0.214, 0.028, 18);
      band.rotateZ(-Math.PI / 2);
      band.scale(1, 0.86, 1.05);
      addMesh(root, band, darkM, sx, 0, 0);
    }

    const wL = makeSweptWingGeo(0.28, 0.12, 1.58, 0.42, 0.03);
    addMesh(root, wL, wingMat, 0.08, -0.06, 0.14);
    const wR = makeSweptWingGeo(0.28, 0.12, 1.58, 0.42, 0.03);
    wR.scale(1, 1, -1);
    addMesh(root, wR, wingMat, 0.08, -0.06, -0.14);
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.22, 0.036, 0.06), darkM, -0.04, -0.05, side * 0.28);
      addMesh(root, new THREE.BoxGeometry(0.14, 0.025, 0.045), darkM, -0.26, -0.055, side * 0.88);
    }

    const tf = makeSweptWingGeo(0.24, 0.11, 0.44, 0.2, 0.025);
    addMesh(root, tf, wingMat, -1.16, 0.02, 0.1);
    const tfR = makeSweptWingGeo(0.24, 0.11, 0.44, 0.2, 0.025);
    tfR.scale(1, 1, -1);
    addMesh(root, tfR, wingMat, -1.16, 0.02, -0.1);
    addMesh(root, tf, wingMat, -1.16, 0.1, 0, Math.PI / 2, 0, 0);

    // Underslung TRDD-50A engine pylon + intake screen + compressor cone + titanium exhaust
    addMesh(root, new THREE.BoxGeometry(0.26, 0.11, 0.05), darkM, -1.04, -0.17, 0);
    const pod = new THREE.CylinderGeometry(0.095, 0.095, 0.5, 16);
    pod.rotateZ(-Math.PI / 2);
    addMesh(root, pod, darkM, -1.04, -0.25, 0);
    const podLip = new THREE.CylinderGeometry(0.088, 0.098, 0.07, 16);
    podLip.rotateZ(-Math.PI / 2);
    addMesh(root, podLip, getMat('silverMetal'), -0.78, -0.25, 0);
    const podGrill = new THREE.CylinderGeometry(0.082, 0.082, 0.03, 14);
    podGrill.rotateZ(-Math.PI / 2);
    addMesh(root, podGrill, getMat('uavRadiatorPerf'), -0.74, -0.25, 0);
    const podNoz = new THREE.CylinderGeometry(0.072, 0.092, 0.14, 16);
    podNoz.rotateZ(-Math.PI / 2);
    addMesh(root, podNoz, tiM, -1.32, -0.25, 0);
    // Optical DSMAC terrain correlation belly dome & brass suspension lugs
    addMesh(root, new THREE.BoxGeometry(0.18, 0.03, 0.12), darkM, 0.96, -0.17, 0);
    addMesh(root, new THREE.SphereGeometry(0.055, 12, 10), getMat('uavEoLens'), 0.96, -0.175, 0);
    for (const lx of [0.22, -0.36]) {
      addMesh(root, new THREE.BoxGeometry(0.05, 0.065, 0.045), getMat('brassMetal'), lx, 0.20, 0);
    }
    return root;
  }

  if (id === 'banderol') {
    // Banderol S8000 loitering jet cruise drone: matte tactical slate fuselage, Pitot, EO chin turret, antennas, nav lights
    const bodyMat = getMat('strikeSlateBody');
    const wingMat = getMat('strikeSlateWing');
    const noseGeo = new THREE.ConeGeometry(0.20, 0.72, 16);
    noseGeo.rotateZ(-Math.PI / 2);
    noseGeo.scale(1, 0.85, 1.02);
    addMesh(root, noseGeo, wingMat, 1.5, 0, 0);

    const mid = new THREE.CylinderGeometry(0.2, 0.2, 2.42, 20);
    mid.rotateZ(-Math.PI / 2);
    mid.scale(1, 0.86, 1.02);
    addMesh(root, mid, bodyMat, -0.05, 0, 0);

    const wL = makeSweptWingGeo(0.28, 0.13, 1.12, 0.36, 0.032);
    addMesh(root, wL, wingMat, 0.08, -0.04, 0.14);
    const wR = makeSweptWingGeo(0.28, 0.13, 1.12, 0.36, 0.032);
    wR.scale(1, 1, -1);
    addMesh(root, wR, wingMat, 0.08, -0.04, -0.14);
    addUavNavLights(root, -0.28, -0.04, -1.26, -0.28, -0.04, 1.26);

    const tf = makeSweptWingGeo(0.24, 0.11, 0.44, 0.2, 0.025);
    addMesh(root, tf, wingMat, -1.14, 0.02, 0.1);
    const tfR = makeSweptWingGeo(0.24, 0.11, 0.44, 0.2, 0.025);
    tfR.scale(1, 1, -1);
    addMesh(root, tfR, wingMat, -1.14, 0.02, -0.1);
    addMesh(root, tf, wingMat, -1.14, 0.1, 0, Math.PI / 2, 0, 0);

    addUavPitotAndAntennas(root, [1.9, 0, 0], [0.42, 0.18, 0], [-0.15, 0.18, 0]);
    addUavEoStation(root, 0.96, -0.18, 0, 0.72);
    addUavPanelDetails(root, [
      [0.65, 0.16, 0, 0.24, 0.016, 0.16],
      [-0.55, 0.16, 0, 0.22, 0.016, 0.16],
    ]);

    const pod = new THREE.CylinderGeometry(0.095, 0.095, 0.5, 16);
    pod.rotateZ(-Math.PI / 2);
    addMesh(root, pod, getMat('metalDark'), -1.02, -0.24, 0);
    const podLip = new THREE.CylinderGeometry(0.088, 0.098, 0.08, 16);
    podLip.rotateZ(-Math.PI / 2);
    addMesh(root, podLip, getMat('uavRadiatorPerf'), -0.76, -0.24, 0);
    const podNoz = new THREE.CylinderGeometry(0.075, 0.092, 0.14, 16);
    podNoz.rotateZ(-Math.PI / 2);
    addMesh(root, podNoz, getMat('uavExhaustPipe'), -1.31, -0.24, 0);
    return root;
  }

  if (id === 'kalibr' || id === 'kinzhal' || id === 'kh22') {
    const isKinzhal = id === 'kinzhal';
    const isKh22 = id === 'kh22';
    const r = isKh22 ? 0.26 : isKinzhal ? 0.27 : 0.21;
    const bodyM = isKinzhal
      ? getMat('kinzhalBody')
      : isKh22
        ? getMat('kh22Body')
        : getMat('kalibrGrey');
    const wingM = isKh22 ? getMat('kinzhalWhite') : isKinzhal ? getMat('stealthGrey') : bodyM;
    const noseM = isKh22 ? getMat('redCap') : isKinzhal ? getMat('kinzhalWhite') : getMat('crimsonNose');
    const darkM = getMat('metalDark');
    const tiM = getMat('samNozzleTi');

    const cyl = new THREE.CylinderGeometry(r, r, isKinzhal ? 2.45 : 2.5, 24);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.45);
    addMesh(root, cyl, bodyM, -0.15, 0, 0);

    // Structural seam bands, pressure collars & dorsal instrumentation cable conduit
    for (const bx of [-0.95, -0.22, 0.35, 1.02]) {
      const band = new THREE.CylinderGeometry(r * 1.028, r * 1.028, 0.036, 24);
      band.rotateZ(-Math.PI / 2);
      addMesh(root, band, darkM, bx, 0, 0);
    }
    addMesh(root, new THREE.BoxGeometry(1.78, 0.045, 0.06), wingM, -0.12, r + 0.01, 0);

    const cone = new THREE.ConeGeometry(r, isKinzhal ? 1.18 : 0.72, 24);
    cone.rotateZ(-Math.PI / 2);
    addMesh(root, cone, noseM, isKinzhal ? 1.62 : 1.46, 0, 0);
    if (isKinzhal) {
      const tip = new THREE.ConeGeometry(0.11, 0.38, 18);
      tip.rotateZ(-Math.PI / 2);
      addMesh(root, tip, getMat('stealthGrey'), 2.04, 0, 0);
      const steelNeedle = new THREE.ConeGeometry(0.04, 0.16, 14);
      steelNeedle.rotateZ(-Math.PI / 2);
      addMesh(root, steelNeedle, getMat('silverMetal'), 2.25, 0, 0);
      // Dorsal launch lugs & steering control actuators
      for (const lx of [0.28, -0.45]) {
        addMesh(root, new THREE.BoxGeometry(0.06, 0.075, 0.045), getMat('brassMetal'), lx, r + 0.035, 0);
      }
      addMesh(root, new THREE.CylinderGeometry(r * 1.05, r * 1.05, 0.08, 22).rotateZ(-Math.PI / 2), darkM, -1.24, 0, 0);
    } else if (isKh22) {
      const pitot = new THREE.CylinderGeometry(0.012, 0.018, 0.28, 8);
      pitot.rotateZ(-Math.PI / 2);
      addMesh(root, pitot, getMat('silverMetal'), 1.92, 0, 0);
      // Ventral liquid rocket pump housing fairing & recessed dorsal hanger lugs
      addMesh(root, new THREE.BoxGeometry(0.92, 0.08, 0.14), wingM, -0.62, -r - 0.025, 0);
      for (const lx of [0.18, -0.48]) {
        addMesh(root, new THREE.BoxGeometry(0.06, 0.07, 0.045), getMat('brassMetal'), lx, r + 0.035, 0);
      }
    }

    if (id === 'kalibr') {
      // 3M-14 Kalibr sea-launched cruise missile: swept wing slots w/ fairings, ventral flush TRDD-50 intake w/ screen,
      // DSMAC belly terrain sensor & Pitot nose probe
      const kalPitot = new THREE.CylinderGeometry(0.008, 0.013, 0.18, 8);
      kalPitot.rotateZ(-Math.PI / 2);
      addMesh(root, kalPitot, getMat('silverMetal'), 1.88, 0, 0);
      const wL = makeSweptWingGeo(0.28, 0.13, 1.05, 0.32, 0.03);
      addMesh(root, wL, bodyM, 0.05, 0, 0.12);
      const wR = makeSweptWingGeo(0.28, 0.13, 1.05, 0.32, 0.03);
      wR.scale(1, 1, -1);
      addMesh(root, wR, bodyM, 0.05, 0, -0.12);
      for (const side of [-1, 1]) {
        addMesh(root, new THREE.BoxGeometry(0.24, 0.04, 0.06), darkM, 0.02, 0, side * 0.22);
      }
      // Belly air intake scoop w/ perforated compressor screen & metallic splitter lip + TERCOM optical window
      addMesh(root, new THREE.BoxGeometry(0.54, 0.11, 0.16), darkM, -0.82, -r - 0.03, 0);
      addMesh(root, new THREE.BoxGeometry(0.05, 0.085, 0.13), getMat('uavRadiatorPerf'), -0.54, -r - 0.03, 0);
      addMesh(root, new THREE.BoxGeometry(0.08, 0.022, 0.17), getMat('silverMetal'), -0.56, -r + 0.02, 0);
      addMesh(root, new THREE.SphereGeometry(0.048, 10, 8), getMat('uavEoLens'), 0.72, -r + 0.02, 0);
      // Solid booster separation ring
      const boostRing = new THREE.CylinderGeometry(r * 1.07, r * 1.07, 0.06, 22);
      boostRing.rotateZ(-Math.PI / 2);
      addMesh(root, boostRing, getMat('stealthGrey'), -1.18, 0, 0);
    } else if (isKh22) {
      // Swept cruciform mid-fins matching white-and-red Kh-22 photo
      const mw = makeSweptWingGeo(0.46, 0.16, 0.64, 0.34, 0.03);
      for (const rx of [0, Math.PI, Math.PI * 0.5, -Math.PI * 0.5]) {
        addMesh(root, mw, wingM, 0.02, 0, 0, rx, 0, 0);
      }
    }

    // Titanium boat-tail, actuator root pods & recessed exhaust nozzle bell
    const aftBoat = new THREE.CylinderGeometry(r * 0.8, r, 0.2, 22);
    aftBoat.rotateZ(-Math.PI / 2);
    addMesh(root, aftBoat, tiM, -1.48, 0, 0);
    const aftBell = new THREE.CylinderGeometry(r * 0.56, r * 0.74, 0.14, 20);
    aftBell.rotateZ(-Math.PI / 2);
    addMesh(root, aftBell, darkM, -1.62, 0, 0);

    const finG = makeSweptWingGeo(0.34, 0.14, 0.46, 0.18, 0.03);
    for (const rx of [0.78, 2.35, -0.78, -2.35]) {
      addMesh(root, finG, wingM, -1.25, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'kab') {
    // FAB-500 Olive Bomb + Metallic Steel UMPK Glide-Wing Kit + EO Seeker
    const body = new THREE.CylinderGeometry(0.28, 0.24, 1.85, 22);
    body.rotateZ(-Math.PI / 2);
    addMesh(root, body, getMat('oliveLight'), -0.05, 0, 0);
    // Cast bomb weld seam bands & brass suspension lugs
    for (const bx of [-0.62, 0.48]) {
      const band = new THREE.CylinderGeometry(0.268, 0.268, 0.035, 20);
      band.rotateZ(-Math.PI / 2);
      addMesh(root, band, getMat('oliveDark'), bx, 0, 0);
    }
    for (const lx of [0.35, -0.25]) {
      addMesh(root, new THREE.BoxGeometry(0.055, 0.075, 0.045), getMat('brassMetal'), lx, 0.35, 0);
    }
    const nose = new THREE.SphereGeometry(0.28, 18, 12);
    nose.scale(1.45, 1, 1);
    addMesh(root, nose, getMat('oliveDark'), 0.85, 0, 0);
    // Nose fuze collar + coated EO optical dome
    const fuzeCollar = new THREE.CylinderGeometry(0.095, 0.115, 0.07, 14);
    fuzeCollar.rotateZ(-Math.PI / 2);
    addMesh(root, fuzeCollar, getMat('metalDark'), 1.22, 0, 0);
    addMesh(root, new THREE.SphereGeometry(0.08, 12, 10), getMat('uavEoLens'), 1.26, 0, 0);

    // Steel UMPK wing pack saddle, articulated folding hinge mechanism, push-rods & deployed swept wings
    addMesh(root, new THREE.BoxGeometry(0.95, 0.12, 0.34), getMat('silverMetal'), 0.1, 0.28, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.14, 0.4), getMat('metalDark'), 0.24, 0.3, 0);
    const uL = makeSweptWingGeo(0.24, 0.14, 1.28, 0.34, 0.028);
    addMesh(root, uL, getMat('silverMetal'), 0.22, 0.3, 0.08);
    const uR = makeSweptWingGeo(0.24, 0.14, 1.28, 0.34, 0.028);
    uR.scale(1, 1, -1);
    addMesh(root, uR, getMat('silverMetal'), 0.22, 0.3, -0.08);
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.14, 0.032, 0.045), getMat('metalDark'), 0.08, 0.31, side * 0.56);
    }
    // Rear cruciform bomb stabilizers + annular drag ring shroud
    const tail = new THREE.BoxGeometry(0.35, 0.56, 0.03);
    addMesh(root, tail, getMat('oliveDark'), -0.92, 0, 0);
    addMesh(root, tail, getMat('oliveDark'), -0.92, 0, 0, Math.PI / 2, 0, 0);
    const tailRing = new THREE.CylinderGeometry(0.27, 0.27, 0.14, 18, 1, true);
    tailRing.rotateZ(-Math.PI / 2);
    addMesh(root, tailRing, getMat('oliveDark'), -1.02, 0, 0);
    return root;
  }

  if (id === 'su57-kab') {
    return buildAircraft3DGroup('su57-x69');
  }
  if (id === 'airstrike') {
    return buildAircraft3DGroup('su34');
  }

  if (id === 'neptune') {
    // R-360 Neptune (matching Ракета р-360.webp: white body, dark grey ogive nose, LUCH logo + UA flag, cruciform X-wings, rear booster & 4 tail fins)
    const r = 0.21;
    const cyl = new THREE.CylinderGeometry(r, r, 2.55, 24);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.32);
    addMesh(root, cyl, getMat('neptuneBody'), -0.05, 0, 0);

    // Dark slate-grey ogive nose cone
    const conePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * 0.72;
      const rad = r * Math.pow(1 - t, 0.72);
      conePts.push(new THREE.Vector2(Math.max(0.01, rad), y));
    }
    const cone = new THREE.LatheGeometry(conePts, 24);
    cone.rotateZ(-Math.PI / 2);
    addMesh(root, cone, getMat('neptuneNose'), 1.22, 0, 0);

    // Side cable raceway strakes + ventral turbojet scoop & radome metallic probe tip
    addMesh(root, new THREE.BoxGeometry(1.55, 0.04, 0.04), getMat('lyutyiWhite'), -0.1, 0, r + 0.012);
    addMesh(root, new THREE.BoxGeometry(1.55, 0.04, 0.04), getMat('lyutyiWhite'), -0.1, 0, -(r + 0.012));
    addMesh(root, new THREE.BoxGeometry(0.46, 0.09, 0.14), getMat('metalDark'), -0.78, -r - 0.02, 0);
    const nepTip = new THREE.ConeGeometry(0.032, 0.12, 12);
    nepTip.rotateZ(-Math.PI / 2);
    addMesh(root, nepTip, getMat('silverMetal'), 1.96, 0, 0);

    // Cruciform swept X-mid-wings (4 wings at 45 deg) + collar seam rings
    const wG = makeSweptWingGeo(0.28, 0.14, 0.68, 0.22, 0.025);
    for (const rx of [Math.PI * 0.22, Math.PI * 0.78, -Math.PI * 0.22, -Math.PI * 0.78]) {
      addMesh(root, wG, getMat('lyutyiWhite'), -0.35, 0, 0, rx, 0, 0);
    }

    // Rear solid-fuel booster stage collar + body + titanium nozzle bell
    const boostRing = new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.07, 22);
    boostRing.rotateZ(-Math.PI / 2);
    addMesh(root, boostRing, getMat('neptuneNose'), -1.36, 0, 0);
    const boostCyl = new THREE.CylinderGeometry(r * 1.1, r * 1.1, 0.48, 22);
    boostCyl.rotateZ(-Math.PI / 2);
    addMesh(root, boostCyl, getMat('lyutyiWhite'), -1.62, 0, 0);
    const noz = new THREE.CylinderGeometry(r * 0.76, r * 0.94, 0.18, 20);
    noz.rotateZ(-Math.PI / 2);
    addMesh(root, noz, getMat('samNozzleTi'), -1.94, 0, 0);

    // 4 splayed rear booster stabilizer fins
    const rf = makeSweptWingGeo(0.24, 0.09, 0.62, 0.26, 0.022);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, rf, getMat('lyutyiWhite'), -1.65, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'palyanytsya') {
    // Palyanytsya jet rocket-drone: matte tactical slate grey, rounded nose, EO station, Pitot, antennas, nav lights
    const r = 0.245;
    const cyl = new THREE.CylinderGeometry(r, r, 2.38, 26);
    cyl.rotateZ(-Math.PI / 2);
    addMesh(root, cyl, getMat('palyanytsyaSlate'), -0.1, 0, 0);

    const domePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const y = t * 0.74;
      const rad = r * Math.pow(Math.max(0, 1 - t * t), 0.56);
      domePts.push(new THREE.Vector2(Math.max(0.01, rad), y));
    }
    const dome = new THREE.LatheGeometry(domePts, 26);
    dome.rotateZ(-Math.PI / 2);
    addMesh(root, dome, getMat('palyanytsyaNose'), 1.08, 0, 0);

    for (const sx of [-1.05, -0.35, 0.58]) {
      const ring = new THREE.CylinderGeometry(r * 1.025, r * 1.025, 0.035, 24);
      ring.rotateZ(-Math.PI / 2);
      addMesh(root, ring, getMat('metalDark'), sx, 0, 0);
    }

    addUavPitotAndAntennas(root, [1.84, 0, 0], [0.24, r + 0.015, 0], [-0.18, r + 0.015, 0], [0.72, -(r + 0.01), 0]);
    addUavEoStation(root, 0.96, -0.22, 0, 0.72);
    addMesh(root, new THREE.BoxGeometry(0.42, 0.09, 0.16), getMat('metalDark'), -0.82, -r - 0.02, 0);
    addMesh(root, new THREE.BoxGeometry(0.06, 0.07, 0.13), getMat('uavRadiatorPerf'), -0.61, -r - 0.02, 0);
    addUavPanelDetails(root, [
      [0.64, r, 0, 0.24, 0.02, 0.16],
      [-0.58, r, 0, 0.22, 0.02, 0.15],
    ]);

    const wL = makeSweptWingGeo(0.56, 0.26, 1.34, 0.14, 0.038);
    addMesh(root, wL, getMat('palyanytsyaWing'), 0.42, 0.01, r * 0.85);
    const wR = makeSweptWingGeo(0.56, 0.26, 1.34, 0.14, 0.038);
    wR.scale(1, 1, -1);
    addMesh(root, wR, getMat('palyanytsyaWing'), 0.42, 0.01, -r * 0.85);
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.18, 0.032, 0.045), getMat('metalDark'), 0.04, 0.01, side * 0.82);
    }
    addUavNavLights(root, 0.28, 0.01, -(r * 0.85 + 1.34), 0.28, 0.01, r * 0.85 + 1.34);

    const aft = new THREE.CylinderGeometry(r * 0.72, r, 0.36, 24);
    aft.rotateZ(-Math.PI / 2);
    addMesh(root, aft, getMat('palyanytsyaNose'), -1.46, 0, 0);
    const ex = new THREE.CylinderGeometry(r * 0.52, r * 0.64, 0.14, 20);
    ex.rotateZ(-Math.PI / 2);
    addMesh(root, ex, getMat('uavExhaustPipe'), -1.66, 0, 0);

    const rf = makeSweptWingGeo(0.38, 0.22, 0.46, 0.08, 0.028);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, rf, getMat('palyanytsyaWing'), -1.24, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'peklo') {
    // Peklo ("069" weathered matte grey fuselage, Pitot, EO chin turret, dorsal turbojet nacelle, nav lights)
    const r = 0.21;
    const cyl = new THREE.CylinderGeometry(r, r, 2.45, 26);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.32);
    addMesh(root, cyl, getMat('pekloBody'), -0.05, 0, 0);

    const nosePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * 0.58;
      const rad = r * Math.pow(1 - t, 0.7);
      nosePts.push(new THREE.Vector2(Math.max(0.01, rad), y));
    }
    const nose = new THREE.LatheGeometry(nosePts, 24);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('pekloLightGrey'), 1.18, 0, 0);

    const blister = new THREE.SphereGeometry(0.14, 14, 10);
    blister.scale(2.1, 0.52, 0.78);
    addMesh(root, blister, getMat('pekloLightGrey'), 0.85, r * 0.92, 0);
    addUavPitotAndAntennas(root, [1.86, 0, 0], [0.34, r + 0.012, 0], [-0.15, r + 0.012, 0]);
    addUavEoStation(root, 0.95, -0.18, 0, 0.72);

    for (const sx of [-0.36, 0.56]) {
      const collar = new THREE.CylinderGeometry(r * 1.025, r * 1.025, 0.032, 22);
      collar.rotateZ(-Math.PI / 2);
      addMesh(root, collar, getMat('metalDark'), sx, 0, 0);
    }

    const tail = new THREE.CylinderGeometry(r * 0.25, r, 0.56, 22);
    tail.rotateZ(-Math.PI / 2);
    addMesh(root, tail, getMat('pekloLightGrey'), -1.55, 0, 0);

    const wL = makeSweptWingGeo(0.42, 0.2, 1.38, 0.34, 0.032);
    addMesh(root, wL, getMat('pekloLightGrey'), 0.08, -0.02, r * 0.85);
    const wR = makeSweptWingGeo(0.42, 0.2, 1.38, 0.34, 0.032);
    wR.scale(1, 1, -1);
    addMesh(root, wR, getMat('pekloLightGrey'), 0.08, -0.02, -r * 0.85);
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.16, 0.028, 0.045), getMat('metalDark'), -0.26, -0.02, side * 0.88);
    }
    addUavNavLights(root, -0.26, -0.02, -(r * 0.85 + 1.38), -0.26, -0.02, r * 0.85 + 1.38);

    // Dorsal rear turbojet nacelle + intake grille + twin black clamp bands + red trim rings + exhaust
    addMesh(root, new THREE.BoxGeometry(0.55, 0.16, 0.08), getMat('pekloLightGrey'), -0.96, r + 0.08, 0);
    const pod = new THREE.CylinderGeometry(0.145, 0.145, 0.72, 20);
    pod.rotateZ(-Math.PI / 2);
    addMesh(root, pod, getMat('pekloLightGrey'), -0.95, r + 0.24, 0);
    for (const bx of [-1.1, -0.78]) {
      const band = new THREE.CylinderGeometry(0.152, 0.152, 0.04, 18);
      band.rotateZ(-Math.PI / 2);
      addMesh(root, band, getMat('blackCone'), bx, r + 0.24, 0);
    }
    const redFront = new THREE.CylinderGeometry(0.135, 0.148, 0.07, 18);
    redFront.rotateZ(-Math.PI / 2);
    addMesh(root, redFront, getMat('redCap'), -0.58, r + 0.24, 0);
    const intakeScreen = new THREE.CylinderGeometry(0.125, 0.125, 0.03, 16);
    intakeScreen.rotateZ(-Math.PI / 2);
    addMesh(root, intakeScreen, getMat('uavRadiatorPerf'), -0.54, r + 0.24, 0);
    const bullet = new THREE.ConeGeometry(0.055, 0.18, 12);
    bullet.rotateZ(-Math.PI / 2);
    addMesh(root, bullet, getMat('samNozzleTi'), -0.49, r + 0.24, 0);
    const redBack = new THREE.CylinderGeometry(0.148, 0.132, 0.06, 18);
    redBack.rotateZ(-Math.PI / 2);
    addMesh(root, redBack, getMat('redCap'), -1.32, r + 0.24, 0);
    const tailPipe = new THREE.CylinderGeometry(0.095, 0.12, 0.09, 16);
    tailPipe.rotateZ(-Math.PI / 2);
    addMesh(root, tailPipe, getMat('uavExhaustPipe'), -1.38, r + 0.24, 0);

    const hL = makeSweptWingGeo(0.24, 0.12, 0.56, 0.22, 0.024);
    addMesh(root, hL, getMat('pekloLightGrey'), -1.45, 0.04, 0.08);
    const hR = makeSweptWingGeo(0.24, 0.12, 0.56, 0.22, 0.024);
    hR.scale(1, 1, -1);
    addMesh(root, hR, getMat('pekloLightGrey'), -1.45, 0.04, -0.08);
    const vf = makeSweptWingGeo(0.28, 0.12, 0.44, 0.2, 0.024);
    addMesh(root, vf, getMat('pekloLightGrey'), -1.48, 0.08, 0, Math.PI / 2, 0, 0);
    return root;
  }

  if (id === 'flamingo') {
    // Flamingo FP-5 (matte charcoal black hull, Pitot, EO window, dorsal jet spine w/ perforated intake & nozzle, nav lights)
    const r = 0.21;
    const cyl = new THREE.CylinderGeometry(r, r, 2.28, 24);
    cyl.rotateZ(-Math.PI / 2);
    addMesh(root, cyl, getMat('flamingoBlack'), 0.04, 0, 0);

    const conePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * 0.72;
      const rad = r * Math.pow(1 - t, 0.74);
      conePts.push(new THREE.Vector2(Math.max(0.008, rad), y));
    }
    const cone = new THREE.LatheGeometry(conePts, 24);
    cone.rotateZ(-Math.PI / 2);
    addMesh(root, cone, getMat('flamingoBlack'), 1.18, 0, 0);

    addUavPitotAndAntennas(root, [1.94, 0, 0], [0.85, r + 0.015, 0], [0.42, r + 0.015, 0]);
    addUavEoStation(root, 1.28, -0.16, 0, 0.68);

    const tail = new THREE.CylinderGeometry(r * 0.22, r, 0.72, 22);
    tail.rotateZ(-Math.PI / 2);
    addMesh(root, tail, getMat('flamingoBlack'), -1.46, 0, 0);

    const wL = makeSweptWingGeo(0.46, 0.36, 1.12, 0.04, 0.036);
    addMesh(root, wL, getMat('flamingoBlack'), 0.22, 0.02, r * 0.85);
    const wR = makeSweptWingGeo(0.46, 0.36, 1.12, 0.04, 0.036);
    wR.scale(1, 1, -1);
    addMesh(root, wR, getMat('flamingoBlack'), 0.22, 0.02, -r * 0.85);
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.18, 0.032, 0.05), getMat('stealthGrey'), 0.02, 0.02, side * 0.72);
    }
    addUavNavLights(root, 0.18, 0.02, -(r * 0.85 + 1.12), 0.18, 0.02, r * 0.85 + 1.12);

    const dorsalSpine = new THREE.CylinderGeometry(0.175, 0.185, 1.48, 18);
    dorsalSpine.rotateZ(-Math.PI / 2);
    dorsalSpine.scale(1, 1.12, 0.92);
    addMesh(root, dorsalSpine, getMat('flamingoBlack'), -0.58, r + 0.11, 0);
    const inletRim = new THREE.CylinderGeometry(0.155, 0.178, 0.1, 18);
    inletRim.rotateZ(-Math.PI / 2);
    addMesh(root, inletRim, getMat('samNozzleTi'), 0.18, r + 0.11, 0);
    const flamIntake = new THREE.CylinderGeometry(0.145, 0.145, 0.03, 16);
    flamIntake.rotateZ(-Math.PI / 2);
    addMesh(root, flamIntake, getMat('uavRadiatorPerf'), 0.22, r + 0.11, 0);
    const flamCone = new THREE.ConeGeometry(0.06, 0.16, 12);
    flamCone.rotateZ(-Math.PI / 2);
    addMesh(root, flamCone, getMat('metalDark'), 0.25, r + 0.11, 0);
    addMesh(root, new THREE.BoxGeometry(0.78, 0.07, 0.1), getMat('flamingoBlack'), 0.65, r + 0.02, 0);

    const tiNoz = new THREE.CylinderGeometry(0.145, 0.17, 0.28, 20);
    tiNoz.rotateZ(-Math.PI / 2);
    addMesh(root, tiNoz, getMat('uavExhaustPipe'), -1.44, r + 0.11, 0);
    const darkCore = new THREE.CylinderGeometry(0.11, 0.12, 0.06, 16);
    darkCore.rotateZ(-Math.PI / 2);
    addMesh(root, darkCore, getMat('metalDark'), -1.58, r + 0.11, 0);

    const rf = makeSweptWingGeo(0.32, 0.16, 0.48, 0.18, 0.026);
    for (const rx of [Math.PI * 0.22, Math.PI * 0.78, -Math.PI * 0.22, -Math.PI * 0.78]) {
      addMesh(root, rf, getMat('flamingoBlack'), -1.32, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'bober') {
    // UJ-26 Bober: matte tactical slate-grey canard UAV, EO gimbal turret, Pitot, antennas, ordnance pylons, nav lights & detailed rear boxer engine bay
    const bodyMat = getMat('strikeSlateBody');
    const wingMat = getMat('boberGrey');

    const fusePts: THREE.Vector2[] = [
      new THREE.Vector2(0.015, 1.48),
      new THREE.Vector2(0.14, 1.18),
      new THREE.Vector2(0.22, 0.68),
      new THREE.Vector2(0.23, -0.45),
      new THREE.Vector2(0.19, -1.12),
    ];
    const fuse = new THREE.LatheGeometry(fusePts, 22);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.88, 0.92);
    addMesh(root, fuse, bodyMat, 0.1, 0.04, 0);

    // Swept forward canard foreplanes + wing-root fillets
    const cL = makeSweptWingGeo(0.22, 0.11, 0.72, 0.24, 0.025);
    addMesh(root, cL, wingMat, 1.12, 0.08, 0.12);
    const cR = makeSweptWingGeo(0.22, 0.11, 0.72, 0.24, 0.025);
    cR.scale(1, 1, -1);
    addMesh(root, cR, wingMat, 1.12, 0.08, -0.12);

    // Rear main swept wings with smooth root fairings & red/green nav lights
    const wL = makeSweptWingGeo(0.56, 0.22, 1.56, 0.62, 0.036);
    addMesh(root, wL, wingMat, -0.25, -0.02, 0.16);
    const wR = makeSweptWingGeo(0.56, 0.22, 1.56, 0.62, 0.036);
    wR.scale(1, 1, -1);
    addMesh(root, wR, wingMat, -0.25, -0.02, -0.16);
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.68, 0.05, 0.14), bodyMat, -0.25, 0.01, side * 0.2, 0, side * -0.14, 0);
      addMesh(root, new THREE.BoxGeometry(0.16, 0.03, 0.045), getMat('metalDark'), -0.78, -0.02, side * 0.88);
    }
    addUavNavLights(root, -0.87, -0.02, -1.72, -0.87, -0.02, 1.72);
    addUavOrdnancePylons(root, -0.02, [
      [-0.45, -0.12, -0.78],
      [-0.45, -0.12, 0.78],
    ]);

    // Tall dorsal & ventral vertical stabilizers
    const vTop = makeSweptWingGeo(0.56, 0.18, 0.56, 0.34, 0.028);
    addMesh(root, vTop, wingMat, -0.82, 0.1, 0, Math.PI / 2, 0, 0);
    const vBot = makeSweptWingGeo(0.38, 0.14, 0.34, 0.2, 0.024);
    addMesh(root, vBot, wingMat, -0.85, -0.06, 0, -Math.PI / 2, 0, 0);

    // Pitot, CRPA anti-jam disc, whip antennas, hatches & under-nose EO gimbal turret
    addUavPitotAndAntennas(root, [1.62, 0.04, 0], [0.34, 0.22, 0], [-0.15, 0.22, 0], [0.55, -0.14, 0]);
    addUavEoStation(root, 1.14, -0.14, 0, 0.78);
    addUavPanelDetails(root, [
      [0.62, 0.19, 0, 0.26, 0.016, 0.18],
      [-0.52, 0.18, 0, 0.24, 0.016, 0.16],
    ]);

    // Rear boxer piston engine bay w/ radiator grille, exhaust pipes & twisted 2-blade carbon pusher prop
    addUavPropEngineBay(root, -1.24, 0.04, 0, 0.96, 'pusher', 'boxer');

    // Dark tactical nosewheel strut & chevron-treaded tire
    addMesh(root, new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), getMat('metalDark'), 0.72, -0.18, 0);
    const nw = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 14), getMat('tireRubber'));
    nw.rotation.x = Math.PI / 2;
    nw.position.set(0.72, -0.31, 0);
    root.add(nw);
    return root;
  }

  if (id === 'recon-drone') {
    // Leleka-100 Recon UAV: sky-grey / blue-grey two-tone counter-camouflage (zero white plastic!)
    const bodyMat = getMat('reconSkyGrey');
    const wingMat = getMat('reconWingGrey');
    const carbonMat = getMat('uavCarbonProp');

    const bodyPts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.96),
      new THREE.Vector2(0.095, 0.74),
      new THREE.Vector2(0.135, 0.35),
      new THREE.Vector2(0.135, -0.35),
      new THREE.Vector2(0.105, -0.78),
    ];
    const body = new THREE.LatheGeometry(bodyPts, 20);
    body.rotateZ(-Math.PI / 2);
    body.scale(1, 0.88, 0.94);
    addMesh(root, body, bodyMat, 0.38, 0.04, 0);

    // High-aspect glider wing + wing-root fairing + upturned tips + red/green nav lights
    const rwL = makeSweptWingGeo(0.34, 0.14, 1.85, 0.08, 0.026);
    addMesh(root, rwL, wingMat, 0.3, 0.07, 0.08);
    const rwR = makeSweptWingGeo(0.34, 0.14, 1.85, 0.08, 0.026);
    rwR.scale(1, 1, -1);
    addMesh(root, rwR, wingMat, 0.3, 0.07, -0.08);
    addMesh(root, new THREE.SphereGeometry(0.14, 14, 10).scale(2.4, 0.35, 1.05), bodyMat, 0.3, 0.09, 0);
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.14, 0.026, 0.04), getMat('metalDark'), 0.12, 0.06, side * 0.96);
      const tiplet = makeSweptWingGeo(0.14, 0.07, 0.14, 0.06, 0.018);
      addMesh(root, tiplet, wingMat, 0.22, 0.07, side * 1.93, Math.PI / 2 + side * -0.22, 0, 0);
    }
    addUavNavLights(root, 0.22, 0.07, -1.94, 0.22, 0.07, 1.94);

    // Stabilized black EO/IR gimbal camera turret under nose, Pitot, CRPA disc & whip antennas
    addUavEoStation(root, 0.84, -0.1, 0, 0.95);
    addUavPitotAndAntennas(root, [1.4, 0.04, 0], [0.44, 0.16, 0], [0.05, 0.16, 0], [0.35, -0.09, 0]);
    addUavPanelDetails(root, [[0.65, 0.14, 0, 0.2, 0.016, 0.14]]);

    // Twin dark carbon tail booms + V-tail
    for (const bz of [-0.42, 0.42]) {
      const boom = new THREE.CylinderGeometry(0.022, 0.028, 1.4, 10);
      boom.rotateZ(-Math.PI / 2);
      addMesh(root, boom, carbonMat, -0.58, 0.02, bz);
    }
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.52), wingMat);
      fin.position.set(-1.26, 0.15, side * 0.21);
      fin.rotation.x = side > 0 ? 0.55 : -0.55;
      fin.castShadow = true;
      root.add(fin);
    }

    // Rear cooling bay, exhaust pipes & twisted 2-blade carbon pusher prop
    addUavPropEngineBay(root, -0.34, 0.04, 0, 0.68, 'pusher', 'inline');
    return root;
  }

  if (id === 'orlan-recon') {
    // Orlan-10 Russian Recon UAV (distinct conventional high-wing tractor-prop fuselage + single vertical/cruciform tail!)
    const bodyMat = getMat('orlanBodyGrey');
    const wingMat = getMat('reconWingGrey');
    const darkMat = getMat('metalDark');

    const fusePts: THREE.Vector2[] = [
      new THREE.Vector2(0.04, 0.95),
      new THREE.Vector2(0.125, 0.72),
      new THREE.Vector2(0.145, 0.25),
      new THREE.Vector2(0.135, -0.28),
      new THREE.Vector2(0.072, -0.82),
      new THREE.Vector2(0.045, -1.48),
    ];
    const fuse = new THREE.LatheGeometry(fusePts, 22);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.92, 0.88);
    addMesh(root, fuse, bodyMat, 0.1, 0.03, 0);

    // High-mounted straight slightly tapered monoplane wing + smooth dorsal wing saddle + red/green nav lights
    const wL = makeSweptWingGeo(0.38, 0.22, 1.78, 0.1, 0.028);
    addMesh(root, wL, wingMat, 0.35, 0.14, 0.07);
    const wR = makeSweptWingGeo(0.38, 0.22, 1.78, 0.1, 0.028);
    wR.scale(1, 1, -1);
    addMesh(root, wR, wingMat, 0.35, 0.14, -0.07);
    addMesh(root, new THREE.SphereGeometry(0.14, 14, 10).scale(2.5, 0.42, 0.95), bodyMat, 0.32, 0.13, 0);
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.14, 0.024, 0.04), darkMat, 0.22, 0.13, side * 0.98);
    }
    addUavNavLights(root, 0.25, 0.14, -1.86, 0.25, 0.14, 1.86);

    // Conventional single vertical fin + rudder + horizontal tailplane at rear tailboom
    const hL = makeSweptWingGeo(0.22, 0.12, 0.48, 0.08, 0.02);
    addMesh(root, hL, wingMat, -1.28, 0.03, 0.03);
    const hR = makeSweptWingGeo(0.22, 0.12, 0.48, 0.08, 0.02);
    hR.scale(1, 1, -1);
    addMesh(root, hR, wingMat, -1.28, 0.03, -0.03);
    const vFin = makeSweptWingGeo(0.28, 0.12, 0.38, 0.16, 0.022);
    addMesh(root, vFin, wingMat, -1.25, 0.04, 0, Math.PI / 2, 0, 0);

    // Front-mounted TRACTOR engine bay (perforated cooling cowl, twin exhaust stubs, metallic spinner & twisted 2-blade carbon prop)
    addUavPropEngineBay(root, 0.96, 0.03, 0, 0.64, 'tractor', 'inline');

    // Ventral gyro-stabilized EO/IR camera turret + parachute bay hatch + dorsal whip/CRPA antennas + under-wing Pitot
    addUavEoStation(root, 0.42, -0.14, 0, 0.95);
    addUavPitotAndAntennas(root, [0.58, 0.12, 0.64], [0.22, 0.2, 0], [-0.28, 0.12, 0], [-0.4, -0.08, 0]);
    addUavPanelDetails(root, [
      [-0.08, 0.12, 0, 0.34, 0.018, 0.16],
      [-0.12, -0.1, 0, 0.26, 0.018, 0.15],
    ]);
    return root;
  }

  if (id === 'fp-1') {
    // Ukrainian FP-1 Strike UAV: matte tactical slate-grey beveled pod + olive-grey 6m high plank wing, dorsal RATO boosters,
    // twin carbon booms + Π-tail, EO gimbal turret, Pitot, antennas, underwing ordnance pylons, nav lights & detailed rear engine bay
    const bodyMat = getMat('strikeSlateBody');
    const wingMat = getMat('strikeSlateWing');
    const carbonMat = getMat('uavCarbonProp');

    // Contoured beveled fuselage pod + upper fairing spine
    addMesh(root, new THREE.BoxGeometry(1.38, 0.26, 0.27), bodyMat, 0.24, -0.02, 0);
    addMesh(root, new THREE.BoxGeometry(1.26, 0.09, 0.22), wingMat, 0.28, 0.13, 0);

    // Rounded aerodynamic nose cone
    const nosePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * 0.5;
      const rad = 0.148 * Math.pow(1 - t, 0.56);
      nosePts.push(new THREE.Vector2(Math.max(0.014, rad), y));
    }
    const fpNose = new THREE.LatheGeometry(nosePts, 20);
    fpNose.rotateZ(-Math.PI / 2);
    fpNose.scale(1, 0.92, 0.96);
    addMesh(root, fpNose, bodyMat, 0.92, -0.02, 0);

    // High-mounted straight 6 m plank wings + wing-root fairings + nav lights + underwing tactical ordnance
    const fpWingL = makeSweptWingGeo(0.46, 0.36, 1.72, 0.05, 0.036);
    addMesh(root, fpWingL, wingMat, 0.22, 0.14, 0.11);
    const fpWingR = makeSweptWingGeo(0.46, 0.36, 1.72, 0.05, 0.036);
    fpWingR.scale(1, 1, -1);
    addMesh(root, fpWingR, wingMat, 0.22, 0.14, -0.11);
    addUavNavLights(root, 0.18, 0.14, -1.83, 0.18, 0.14, 1.83);
    addUavOrdnancePylons(root, 0.13, [
      [0.2, 0.0, -0.68],
      [0.2, 0.0, 0.68],
    ]);

    // Twin dorsal RATO booster tubes with nozzle rings & clamping bands
    for (const tz of [-0.075, 0.075]) {
      const tube = new THREE.CylinderGeometry(0.032, 0.032, 0.44, 12);
      tube.rotateZ(-Math.PI / 2);
      addMesh(root, tube, getMat('ordnanceOlive'), 0.16, 0.21, tz);
      const noz = new THREE.CylinderGeometry(0.022, 0.03, 0.05, 10);
      noz.rotateZ(-Math.PI / 2);
      addMesh(root, noz, getMat('uavExhaustPipe'), -0.07, 0.21, tz);
    }

    // Twin slender black carbon tail booms + Π-tail assembly
    for (const bz of [-0.42, 0.42]) {
      const boom = new THREE.CylinderGeometry(0.022, 0.024, 1.56, 10);
      boom.rotateZ(-Math.PI / 2);
      addMesh(root, boom, carbonMat, -0.76, 0.06, bz);
    }
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.028), wingMat);
      fin.position.set(-1.48, 0.16, side * 0.42);
      fin.rotation.x = side > 0 ? 0.14 : -0.14;
      fin.castShadow = true;
      root.add(fin);
    }
    addMesh(root, new THREE.BoxGeometry(0.27, 0.03, 0.88), wingMat, -1.48, 0.3, 0);

    // Under-nose EO gimbal ball turret, Pitot, CRPA, antennas & service hatches
    addUavEoStation(root, 0.88, -0.16, 0, 0.86);
    addUavPitotAndAntennas(root, [1.46, -0.02, 0], [0.56, 0.19, 0], [-0.12, 0.19, 0], [0.42, -0.15, 0]);
    addUavPanelDetails(root, [
      [0.48, 0.04, 0.145, 0.32, 0.12, 0.015],
      [0.48, 0.04, -0.145, 0.32, 0.12, 0.015],
    ]);

    // Rear engine block w/ cooling radiator grille, exhaust pipes & twisted 2-blade carbon prop
    addUavPropEngineBay(root, -0.49, -0.02, 0, 0.76, 'pusher', 'boxer');
    return root;
  }

  if (id === 'lyutyi') {
    // AN-196 Lyutyi Strike UAV: matte tactical olive-grey & slate grey (no white plastic!), smooth wing-root fillets,
    // upturned winglets w/ nav lights, EO station, Pitot, antennas, ordnance pylons & rear engine bay
    const r = 0.21;
    const bodyMat = getMat('lyutyiBody');
    const wingMat = getMat('strikeOliveGrey');
    const boomMat = getMat('strikeSlateWing');

    const pod = new THREE.CylinderGeometry(r, r, 1.48, 22);
    pod.rotateZ(-Math.PI / 2);
    pod.rotateX(-Math.PI / 2);
    addMesh(root, pod, bodyMat, 0.35, 0.04, 0);

    const nosePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * 0.56;
      const rad = r * Math.pow(1 - t, 0.65);
      nosePts.push(new THREE.Vector2(Math.max(0.012, rad), y));
    }
    const nose = new THREE.LatheGeometry(nosePts, 22);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, wingMat, 1.09, 0.04, 0);

    // Low-mounted straight tapered high-aspect wings + root fillets + upturned winglets + nav lights
    const wL = makeSweptWingGeo(0.46, 0.22, 1.62, 0.1, 0.032);
    addMesh(root, wL, wingMat, 0.25, -0.05, 0.14);
    const wR = makeSweptWingGeo(0.46, 0.22, 1.62, 0.1, 0.032);
    wR.scale(1, 1, -1);
    addMesh(root, wR, wingMat, 0.25, -0.05, -0.14);
    const wl = makeSweptWingGeo(0.24, 0.1, 0.22, 0.1, 0.022);
    addMesh(root, wl, wingMat, 0.14, -0.04, 1.76, Math.PI / 2 - 0.12, 0, 0);
    addMesh(root, wl, wingMat, 0.14, -0.04, -1.76, Math.PI / 2 + 0.12, 0, 0);
    addUavNavLights(root, 0.16, -0.04, -1.76, 0.16, -0.04, 1.76);
    addUavOrdnancePylons(root, -0.05, [
      [0.24, -0.16, -0.92],
      [0.24, -0.16, 0.92],
    ]);

    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.16, 0.028, 0.045), getMat('metalDark'), 0.08, -0.05, side * 1.15);
    }

    // EO gimbal station under nose, Pitot, dorsal CRPA, top/bottom whip antennas & hatches
    addUavEoStation(root, 1.02, -0.16, 0, 0.85);
    addUavPitotAndAntennas(root, [1.69, 0.04, 0], [0.46, r + 0.045, 0], [-0.05, r + 0.045, 0], [0.45, -(r + 0.01), 0]);
    addUavPanelDetails(root, [
      [0.72, r + 0.02, 0, 0.26, 0.018, 0.16],
      [0.12, r + 0.02, 0, 0.22, 0.018, 0.15],
    ]);

    // Twin slender booms + inverted-V tail
    for (const bz of [-0.52, 0.52]) {
      const boom = new THREE.CylinderGeometry(0.036, 0.044, 1.72, 12);
      boom.rotateZ(-Math.PI / 2);
      addMesh(root, boom, boomMat, -0.78, -0.02, bz);
    }
    for (const side of [-1, 1]) {
      const vWing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.62), wingMat);
      vWing.position.set(-1.58, 0.16, side * 0.26);
      vWing.rotation.x = side > 0 ? 0.58 : -0.58;
      vWing.castShadow = true;
      root.add(vWing);
    }

    // Rear engine bay w/ radiator grille, twin exhaust pipes & twisted 2-blade carbon prop
    addUavPropEngineBay(root, -0.42, 0.04, 0, 0.86, 'pusher', 'boxer');

    // Fixed tactical tricycle landing gear (dark metal struts + treaded rubber tires)
    addMesh(root, new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), getMat('metalDark'), 1.15, -0.22, 0);
    addMesh(root, new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8), getMat('metalDark'), 0.05, -0.22, 0.38, 0.32, 0, 0);
    addMesh(root, new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8), getMat('metalDark'), 0.05, -0.22, -0.38, -0.32, 0, 0);
    for (const [gx, gz] of [
      [1.15, 0],
      [0.05, 0.44],
      [0.05, -0.44],
    ]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.055, 14), getMat('tireRubber'));
      tire.rotation.x = Math.PI / 2;
      tire.position.set(gx, -0.37, gz);
      root.add(tire);
    }
    return root;
  }

  if (id === 'sapsan') {
    // OTRK Sapsan / Hrim-2 (matching Гром-2.png: white cylindrical body, two blue bands, 4 long thin white delta/strake mid-wings, 4 cropped rear delta tail fins)
    const r = 0.22;
    const cyl = new THREE.CylinderGeometry(r, r, 2.75, 26);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.32);
    addMesh(root, cyl, getMat('sapsanBody'), -0.18, 0, 0);

    // Smooth pointed white ogive nosecone
    const conePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const y = t * 0.92;
      const rad = r * Math.pow(1 - t, 0.78);
      conePts.push(new THREE.Vector2(Math.max(0.008, rad), y));
    }
    const cone = new THREE.LatheGeometry(conePts, 26);
    cone.rotateZ(-Math.PI / 2);
    addMesh(root, cone, getMat('sapsanWhite'), 1.18, 0, 0);

    // 4 long slender strake/delta mid-wings along fuselage (X-cross)
    const strakeShape = new THREE.Shape();
    strakeShape.moveTo(1.22, 0);
    strakeShape.lineTo(-0.82, 0);
    strakeShape.lineTo(-0.92, 0.24);
    strakeShape.lineTo(0.95, 0.24);
    strakeShape.closePath();
    const strakeGeo = new THREE.ExtrudeGeometry(strakeShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 1,
    });
    strakeGeo.translate(0, 0, -0.013);

    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, strakeGeo, getMat('sapsanWhite'), -0.08, 0, 0, rx, 0, 0);
    }

    // Machined metallic tip probe, structural clamp bands & dorsal avionics cable spine
    const sapTip = new THREE.ConeGeometry(0.035, 0.14, 12);
    sapTip.rotateZ(-Math.PI / 2);
    addMesh(root, sapTip, getMat('silverMetal'), 2.13, 0, 0);
    addMesh(root, new THREE.BoxGeometry(2.05, 0.045, 0.055), getMat('stealthGrey'), -0.15, r + 0.01, 0);
    const sapCollar = new THREE.CylinderGeometry(r * 1.04, r * 1.04, 0.055, 24);
    sapCollar.rotateZ(-Math.PI / 2);
    addMesh(root, sapCollar, getMat('stealthGrey'), 1.15, 0, 0);

    // 4 cropped rear trapezoidal delta control fins in X-cross + actuator root fairings
    const finShape = new THREE.Shape();
    finShape.moveTo(0.36, 0);
    finShape.lineTo(-0.26, 0);
    finShape.lineTo(-0.34, 0.36);
    finShape.lineTo(-0.08, 0.36);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 1,
    });
    finGeo.translate(0, 0, -0.014);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, finGeo, getMat('sapsanWhite'), -1.26, 0, 0, rx, 0, 0);
    }

    // Rear recessed titanium boat-tail collar & motor nozzle
    const sapBoat = new THREE.CylinderGeometry(r * 0.85, r, 0.18, 22);
    sapBoat.rotateZ(-Math.PI / 2);
    addMesh(root, sapBoat, getMat('samNozzleTi'), -1.48, 0, 0);
    const noz = new THREE.CylinderGeometry(r * 0.65, r * 0.82, 0.14, 20);
    noz.rotateZ(-Math.PI / 2);
    addMesh(root, noz, getMat('metalDark'), -1.62, 0, 0);
    return root;
  }

  if (id === 'storm-shadow') {
    // MBDA Storm Shadow / SCALP-EG: faceted stealth grey hull, brass nose probe tip, amber forward band,
    // ventral recessed turbojet intake duct w/ intake screen, belly EO/IIR seeker dome, dorsal folding wing hinge saddle, brass lugs & twin canted fins
    const bodyM = getMat('stormShadowBody');
    const wingM = getMat('stormShadowWing');
    const darkM = getMat('metalDark');
    addMesh(root, new THREE.BoxGeometry(2.45, 0.34, 0.4), bodyM, -0.1, 0, 0);
    addMesh(root, new THREE.BoxGeometry(2.2, 0.04, 0.45), getMat('kh69Grey'), -0.08, -0.01, 0);
    // Faceted tapered nose shroud + gold tip
    const nosePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const y = t * 0.72;
      const rad = 0.25 * Math.pow(1 - t, 0.75);
      nosePts.push(new THREE.Vector2(Math.max(0.02, rad), y));
    }
    const nose = new THREE.LatheGeometry(nosePts, 6);
    nose.rotateZ(-Math.PI / 2);
    nose.scale(1, 0.76, 0.94);
    addMesh(root, nose, wingM, 1.12, 0, 0);
    const goldTip = new THREE.ConeGeometry(0.065, 0.16, 12);
    goldTip.rotateZ(-Math.PI / 2);
    addMesh(root, goldTip, getMat('brassMetal'), 1.82, 0, 0);

    // Ventral chined air intake trough w/ recessed perforated inlet & coated IR seeker window
    addMesh(root, new THREE.BoxGeometry(1.45, 0.14, 0.22), getMat('kh69Grey'), -0.18, -0.2, 0);
    addMesh(root, new THREE.BoxGeometry(0.06, 0.1, 0.18), getMat('uavRadiatorPerf'), 0.54, -0.2, 0);
    addMesh(root, new THREE.BoxGeometry(0.16, 0.03, 0.12), darkM, 1.54, -0.1, 0);
    addMesh(root, new THREE.SphereGeometry(0.058, 12, 10), getMat('uavEoLens'), 1.54, -0.105, 0);

    // Dorsal wing saddle + hinge collar + 2 brass lugs
    addMesh(root, new THREE.BoxGeometry(0.92, 0.08, 0.36), wingM, -0.05, 0.19, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.05, 0.4), darkM, 0.02, 0.22, 0);
    for (const lx of [0.22, -0.34]) {
      addMesh(root, new THREE.BoxGeometry(0.06, 0.09, 0.06), getMat('brassMetal'), lx, 0.26, 0);
    }

    // Top-mounted swept cruise wings + control flap actuator pods
    const wL = makeSweptWingGeo(0.32, 0.16, 1.24, 0.38, 0.03);
    addMesh(root, wL, wingM, 0.02, 0.18, 0.14);
    const wR = makeSweptWingGeo(0.32, 0.16, 1.24, 0.38, 0.03);
    wR.scale(1, 1, -1);
    addMesh(root, wR, wingM, 0.02, 0.18, -0.14);
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.16, 0.03, 0.045), darkM, -0.22, 0.18, side * 0.78);
    }

    // Twin angled upper vertical fins + lower stabilizers + aft exhaust shroud & dark throat
    const tf = makeSweptWingGeo(0.24, 0.11, 0.34, 0.16, 0.024);
    addMesh(root, tf, wingM, -1.16, 0.15, 0.14, Math.PI / 2 - 0.25, 0, 0);
    addMesh(root, tf, wingM, -1.16, 0.15, -0.14, Math.PI / 2 + 0.25, 0, 0);
    addMesh(root, tf, wingM, -1.16, -0.12, 0.12, -Math.PI / 2 + 0.25, 0, 0);
    addMesh(root, tf, wingM, -1.16, -0.12, -0.12, -Math.PI / 2 - 0.25, 0, 0);
    const aft = new THREE.CylinderGeometry(0.14, 0.2, 0.24, 12);
    aft.rotateZ(-Math.PI / 2);
    addMesh(root, aft, wingM, -1.38, 0, 0);
    const aftNoz = new THREE.CylinderGeometry(0.1, 0.125, 0.12, 14);
    aftNoz.rotateZ(-Math.PI / 2);
    addMesh(root, aftNoz, getMat('samNozzleTi'), -1.52, 0, 0);
    return root;
  }

  if (id === 'meteor') {
    // MBDA Meteor BVRAAM: twin chin ramjet air intakes w/ shock cones & perforated compressor throats, ceramic nose + tip probe, titanium nozzle & clipped delta tail fins
    const r = 0.18;
    const darkM = getMat('metalDark');
    const cyl = new THREE.CylinderGeometry(r, r, 2.38, 24);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.35);
    addMesh(root, cyl, getMat('meteorBody'), -0.05, 0, 0);

    // Pure white ogive nosecone + machined tip probe & seam collar
    const conePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * 0.84;
      const rad = r * Math.pow(1 - t, 0.74);
      conePts.push(new THREE.Vector2(Math.max(0.01, rad), y));
    }
    const cone = new THREE.LatheGeometry(conePts, 24);
    cone.rotateZ(-Math.PI / 2);
    addMesh(root, cone, getMat('meteorWhite'), 1.14, 0, 0);
    const tip = new THREE.ConeGeometry(0.025, 0.12, 10);
    tip.rotateZ(-Math.PI / 2);
    addMesh(root, tip, getMat('silverMetal'), 2.02, 0, 0);
    const collar = new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.04, 22);
    collar.rotateZ(-Math.PI / 2);
    addMesh(root, collar, darkM, 1.12, 0, 0);

    // Dual lateral ramjet ducts w/ wedge intake lips, dark screens & shock cones
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(1.18, 0.18, 0.16), getMat('meteorWhite'), -0.58, -0.16, side * 0.14);
      addMesh(root, new THREE.BoxGeometry(0.08, 0.14, 0.13), getMat('uavRadiatorPerf'), 0.02, -0.16, side * 0.14);
      const shock = new THREE.ConeGeometry(0.05, 0.14, 10);
      shock.rotateZ(-Math.PI / 2);
      addMesh(root, shock, darkM, 0.09, -0.16, side * 0.14);
    }

    // Dorsal suspension lugs & titanium ramjet exhaust collar
    for (const lx of [0.18, -0.45]) {
      addMesh(root, new THREE.BoxGeometry(0.08, 0.08, 0.05), getMat('brassMetal'), lx, r + 0.03, 0);
    }
    const metNoz = new THREE.CylinderGeometry(r * 0.72, r * 0.92, 0.18, 18);
    metNoz.rotateZ(-Math.PI / 2);
    addMesh(root, metNoz, getMat('samNozzleTi'), -1.32, 0, 0);
    const metInner = new THREE.CylinderGeometry(r * 0.56, r * 0.68, 0.08, 16);
    metInner.rotateZ(-Math.PI / 2);
    addMesh(root, metInner, darkM, -1.42, 0, 0);

    // 4 white rear clipped delta control fins w/ actuator root collars
    const rf = makeSweptWingGeo(0.34, 0.1, 0.44, 0.24, 0.022);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, rf, getMat('meteorWhite'), -1.16, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'aim9') {
    // AIM-9L Sidewinder: coated IR seeker dome, double-delta titanium-edged forward canards, rail hooks, & signature rear tail fins with rolleron gyro discs!
    const r = 0.155;
    const cyl = new THREE.CylinderGeometry(r, r, 2.75, 24);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.32);
    addMesh(root, cyl, getMat('aim9Body'), -0.05, 0, 0);

    // Tapered anodized olive guidance collar + sapphire-coated dark IR seeker dome
    const collar = new THREE.CylinderGeometry(r * 0.76, r, 0.24, 22);
    collar.rotateZ(-Math.PI / 2);
    addMesh(root, collar, getMat('aim9Olive'), 1.44, 0, 0);
    const dome = new THREE.SphereGeometry(r * 0.76, 18, 14);
    addMesh(root, dome, getMat('uavEoLens'), 1.56, 0, 0);

    // 4 large swept dark-grey double-delta front canard fins + torque sleeve
    const sleeve = new THREE.CylinderGeometry(r * 1.04, r * 1.04, 0.06, 20);
    sleeve.rotateZ(-Math.PI / 2);
    addMesh(root, sleeve, getMat('metalDark'), 1.04, 0, 0);
    const canardShape = new THREE.Shape();
    canardShape.moveTo(0.34, 0);
    canardShape.lineTo(-0.22, 0);
    canardShape.lineTo(-0.26, 0.46);
    canardShape.lineTo(-0.14, 0.46);
    canardShape.closePath();
    const canardGeo = new THREE.ExtrudeGeometry(canardShape, { depth: 0.02, bevelEnabled: false });
    canardGeo.translate(0, 0, -0.01);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, canardGeo, getMat('stealthGrey'), 1.05, 0, 0, rx, 0, 0);
    }

    // Launcher rail hooks & stepped titanium exhaust nozzle
    for (const lx of [0.22, -0.45]) {
      addMesh(root, new THREE.BoxGeometry(0.08, 0.08, 0.05), getMat('silverMetal'), lx, r + 0.03, 0);
    }
    const aimNoz = new THREE.CylinderGeometry(r * 0.68, r * 0.88, 0.16, 18);
    aimNoz.rotateZ(-Math.PI / 2);
    addMesh(root, aimNoz, getMat('samNozzleTi'), -1.48, 0, 0);

    // 4 white rear trapezoidal tail fins + metallic rolleron gyro discs at trailing tips!
    const rf = makeSweptWingGeo(0.42, 0.18, 0.48, 0.22, 0.022);
    const rolleronGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.032, 12);
    rolleronGeo.rotateX(Math.PI / 2);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, rf, getMat('sapsanWhite'), -1.18, 0, 0, rx, 0, 0);
      addMesh(root, rolleronGeo, getMat('samNozzleTi'), -1.39, Math.sin(rx) * 0.46, Math.cos(rx) * 0.46, rx, 0, 0);
    }
    return root;
  }

  if (id === 'r77') {
    // R-77-1 A2A missile: titanium seeker collar + optical ring, dorsal AKU-170 lugs, longitudinal strake wings,
    // titanium rocket nozzle, and authentic R-77 articulated LATTICE / GRID WAFFLE tail fins!
    const r = 0.175;
    const bodyM = getMat('r77Body');
    const darkM = getMat('metalDark');
    const tiM = getMat('samNozzleTi');
    const cyl = new THREE.CylinderGeometry(r, r, 2.55, 24);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.45);
    addMesh(root, cyl, bodyM, -0.08, 0, 0);

    const seekerRing = new THREE.CylinderGeometry(r * 1.04, r * 1.04, 0.06, 22);
    seekerRing.rotateZ(-Math.PI / 2);
    addMesh(root, seekerRing, getMat('silverMetal'), 1.18, 0, 0);
    const nose = new THREE.ConeGeometry(r, 0.74, 24);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('kinzhalWhite'), 1.54, 0, 0);
    const tipCap = new THREE.ConeGeometry(0.045, 0.14, 14);
    tipCap.rotateZ(-Math.PI / 2);
    addMesh(root, tipCap, tiM, 1.92, 0, 0);

    for (const lx of [0.3, -0.45]) {
      addMesh(root, new THREE.BoxGeometry(0.06, 0.07, 0.045), getMat('brassMetal'), lx, r + 0.03, 0);
    }
    const noz = new THREE.CylinderGeometry(r * 0.66, r * 0.9, 0.18, 20);
    noz.rotateZ(-Math.PI / 2);
    addMesh(root, noz, tiM, -1.44, 0, 0);

    // 4 low-aspect cruciform lift strakes
    const strake = makeSweptWingGeo(0.74, 0.24, 0.25, 0.24, 0.02);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, strake, darkM, -0.22, 0, 0, rx, 0, 0);

      // Authentic R-77 articulated grid/lattice waffle fin assembly (frame + perforated waffle insert + actuator spindle)
      const gridPivot = new THREE.Group();
      gridPivot.position.set(-1.26, 0, 0);
      gridPivot.rotation.x = rx;
      // Outer machined rectangular grid frame
      addMesh(gridPivot, new THREE.BoxGeometry(0.18, 0.024, 0.03), tiM, 0, 0, 0.19); // actuator shaft
      addMesh(gridPivot, new THREE.BoxGeometry(0.18, 0.36, 0.024), darkM, 0, 0, 0.48); // outer frame tip
      addMesh(gridPivot, new THREE.BoxGeometry(0.18, 0.024, 0.3), darkM, 0, 0.17, 0.34); // top rail
      addMesh(gridPivot, new THREE.BoxGeometry(0.18, 0.024, 0.3), darkM, 0, -0.17, 0.34); // bottom rail
      // Perforated lattice internal cross-vanes
      for (const gy of [-0.08, 0, 0.08]) {
        addMesh(gridPivot, new THREE.BoxGeometry(0.14, 0.016, 0.27), getMat('stealthGrey'), 0, gy, 0.34);
      }
      for (const gz of [0.25, 0.34, 0.42]) {
        addMesh(gridPivot, new THREE.BoxGeometry(0.14, 0.32, 0.016), getMat('stealthGrey'), 0, 0, gz);
      }
      root.add(gridPivot);
    }
    return root;
  }

  if (id === 'heli-ammo') {
    // 30mm / HMG military olive steel ammo box with brass cartridge belt
    const box = new THREE.BoxGeometry(1.55, 0.92, 0.72);
    addMesh(root, box, getMat('aasmOlive'), -0.15, -0.05, 0);
    const lid = new THREE.BoxGeometry(1.63, 0.14, 0.78);
    addMesh(root, lid, getMat('aasmBody'), -0.15, 0.44, 0);
    const latch = new THREE.BoxGeometry(0.16, 0.22, 0.08);
    addMesh(root, latch, getMat('metalDark'), -0.15, 0.34, 0.41);
    addMesh(root, new THREE.BoxGeometry(0.45, 0.08, 0.12), getMat('metalDark'), -0.15, 0.54, 0);

    // Linked brass cartridges draped over the front/side of the ammo box
    for (let i = 0; i < 6; i++) {
      const zOff = -0.3 + i * 0.12;
      const casing = new THREE.CylinderGeometry(0.048, 0.052, 0.48, 12);
      casing.rotateZ(-Math.PI / 2);
      addMesh(root, casing, getMat('brassMetal'), 0.78, 0.18 - i * 0.015, zOff);
      const tip = new THREE.ConeGeometry(0.046, 0.18, 12);
      tip.rotateZ(-Math.PI / 2);
      addMesh(root, tip, getMat('metalDark'), 1.11, 0.18 - i * 0.015, zOff);
      const link = new THREE.BoxGeometry(0.1, 0.03, 0.13);
      addMesh(root, link, getMat('blackCone'), 0.76, 0.21 - i * 0.015, zOff);
    }
    return root;
  }

  // AASM Hammer: olive-green cast bomb + black GPS/INS collar + optical IR/laser gimbal nose, 4 forward olive strakes,
  // dorsal raceway w/ brass lugs, solid-fuel rear booster sleeve + perforated vent + cruciform guidance paddles
  const r = 0.22;
  const cyl = new THREE.CylinderGeometry(r, r, 2.15, 24);
  cyl.rotateZ(-Math.PI / 2);
  cyl.rotateX(0.35);
  addMesh(root, cyl, getMat('aasmBody'), -0.08, 0, 0);

  // Curved olive nose dome + seeker collar + coated glass IR/SALH aperture
  const nosePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const y = t * 0.62;
    const rad = r * Math.pow(1 - t, 0.68);
    nosePts.push(new THREE.Vector2(Math.max(0.015, rad), y));
  }
  const nose = new THREE.LatheGeometry(nosePts, 24);
  nose.rotateZ(-Math.PI / 2);
  addMesh(root, nose, getMat('aasmOlive'), 0.98, 0, 0);

  // 4 forward olive cruciform guidance strake fins
  const fFin = makeSweptWingGeo(0.46, 0.24, 0.34, 0.14, 0.024);
  for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
    addMesh(root, fFin, getMat('aasmOlive'), 0.78, 0, 0, rx, 0, 0);
  }

  // 2 brass dorsal suspension lugs & telemetry raceway conduit + coated seeker glass
  addMesh(root, new THREE.BoxGeometry(1.55, 0.04, 0.05), getMat('aasmOlive'), -0.05, r + 0.01, 0);
  for (const lx of [0.05, -0.35]) {
    addMesh(root, new THREE.BoxGeometry(0.06, 0.09, 0.05), getMat('brassMetal'), lx, r + 0.04, 0);
  }
  const aasmCollar = new THREE.CylinderGeometry(0.085, 0.105, 0.06, 14);
  aasmCollar.rotateZ(-Math.PI / 2);
  addMesh(root, aasmCollar, getMat('metalDark'), 1.54, 0, 0);
  addMesh(root, new THREE.SphereGeometry(0.072, 12, 10), getMat('uavEoLens'), 1.58, 0, 0);

  // Rear solid-fuel range-extension booster collar + perforated thermal band + titanium nozzle + cruciform tail paddles
  const tailCyl = new THREE.CylinderGeometry(r * 0.78, r, 0.42, 20);
  tailCyl.rotateZ(-Math.PI / 2);
  addMesh(root, tailCyl, getMat('aasmOlive'), -1.34, 0, 0);
  const tailVent = new THREE.CylinderGeometry(r * 0.86, r * 0.88, 0.1, 18);
  tailVent.rotateZ(-Math.PI / 2);
  addMesh(root, tailVent, getMat('uavRadiatorPerf'), -1.24, 0, 0);
  const aasmNoz = new THREE.CylinderGeometry(r * 0.56, r * 0.74, 0.12, 18);
  aasmNoz.rotateZ(-Math.PI / 2);
  addMesh(root, aasmNoz, getMat('samNozzleTi'), -1.58, 0, 0);
  const rFin = makeSweptWingGeo(0.34, 0.2, 0.44, 0.1, 0.024);
  const paddle = makeSweptWingGeo(0.14, 0.08, 0.56, 0.16, 0.016);
  for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
    addMesh(root, rFin, getMat('aasmOlive'), -1.24, 0, 0, rx, 0, 0);
    addMesh(root, paddle, getMat('metalDark'), -1.42, 0, 0, rx + 0.78, 0, 0);
  }
  return root;
}

export function buildAircraft3DGroup(
  id: RussianAircraftId | 'su34',
  isTopDown = false,
): THREE.Group {
  const root = new THREE.Group();

  if (id === 'orion') {
    // Orion (Inokhodets) Medium-Altitude Strike/Recon UAV: matte tactical slate-grey PBR skin, wing-root fillets,
    // under-nose EO/IR station, dorsal SATCOM bulge, Pitot/antennas, hatches, nav lights & detailed pusher engine bay
    const skin = getMat('strikeSlateBody');
    const wingMat = getMat('strikeSlateWing');
    const fuse = new THREE.CylinderGeometry(0.145, 0.165, 2.38, 18);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.9, 0.96);
    addMesh(root, fuse, skin, 0.02, 0.04, 0);

    const nose = new THREE.ConeGeometry(0.145, 0.56, 18);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, skin, 1.48, 0.03, 0);
    const tiNoseTip = new THREE.ConeGeometry(0.075, 0.22, 14);
    tiNoseTip.rotateZ(-Math.PI / 2);
    addMesh(root, tiNoseTip, getMat('samNozzleTi'), 1.78, 0.03, 0);
    addMesh(root, new THREE.BoxGeometry(0.16, 0.04, 0.22), getMat('ordnanceBand'), 1.15, 0.05, 0);
    // Dorsal SATCOM dome fairing
    const satDome = new THREE.SphereGeometry(0.15, 14, 10);
    satDome.scale(1.65, 0.72, 0.85);
    addMesh(root, satDome, wingMat, 0.85, 0.14, 0);

    // Tapered high-aspect wings + wing-root fillets + red/green wingtip nav lights
    const wL = makeSweptWingGeo(0.44, 0.16, 2.38, 0.12, 0.032);
    addMesh(root, wL, wingMat, 0.12, 0.06, 0.1);
    const wR = makeSweptWingGeo(0.44, 0.16, 2.38, 0.12, 0.032);
    wR.scale(1, 1, -1);
    addMesh(root, wR, wingMat, 0.12, 0.06, -0.1);
    addUavNavLights(root, 0.02, 0.06, -2.48, 0.02, 0.06, 2.48);

    for (const side of [-1, 1]) {
      const vt = makeSweptWingGeo(0.32, 0.14, 0.58, 0.2, 0.026);
      addMesh(root, vt, wingMat, -1.06, 0.08, side * 0.08, side > 0 ? -0.68 : Math.PI + 0.68, 0, 0);
    }

    // Gyro-stabilized EO/IR gimbal turret, Pitot, CRPA/whip antennas & service hatches
    addUavEoStation(root, 1.1, -0.14, 0, 0.95);
    addUavPitotAndAntennas(root, [1.88, 0.03, 0], [0.42, 0.17, 0], [-0.28, 0.17, 0], [0.5, -0.1, 0]);
    addUavPanelDetails(root, [
      [-0.45, 0.17, 0, 0.34, 0.018, 0.16],
      [0.2, 0.04, 0.16, 0.28, 0.09, 0.014],
      [0.2, 0.04, -0.16, 0.28, 0.09, 0.014],
    ]);

    // Rear pusher engine compartment w/ radiator grille, exhaust pipes & twisted 2-blade carbon prop
    addUavPropEngineBay(root, -1.2, 0.04, 0, 0.86, 'pusher', 'boxer');

    // Underwing ordnance pylons + guided glide munitions
    for (const pz of [-0.54, 0.54]) {
      addMesh(root, new THREE.BoxGeometry(0.28, 0.14, 0.04), getMat('metalDark'), 0.14, -0.03, pz);
      const mBody = new THREE.CylinderGeometry(0.068, 0.068, 1.05, 12);
      mBody.rotateZ(-Math.PI / 2);
      addMesh(root, mBody, getMat('ordnanceOlive'), 0.14, -0.11, pz);
      const mBand = new THREE.CylinderGeometry(0.07, 0.07, 0.045, 12);
      mBand.rotateZ(-Math.PI / 2);
      addMesh(root, mBand, getMat('ordnanceBand'), 0.42, -0.11, pz);
      const mNose = new THREE.ConeGeometry(0.068, 0.22, 12);
      mNose.rotateZ(-Math.PI / 2);
      addMesh(root, mNose, getMat('metalDark'), 0.77, -0.11, pz);
    }
    return root;
  }

  if (id === 'ka52-hunter' || id === 'mi8-hunter' || id === 'mi28nm') {
    const isKa52 = id === 'ka52-hunter';
    const isMi28 = id === 'mi28nm';
    const isMi8 = id === 'mi8-hunter';
    const bodyM = isMi8 ? getMat('mi8Camo') : isMi28 ? getMat('mi28Camo') : getMat('ka52Hull');
    const perfM = getMat('uavRadiatorPerf');
    const tiM = getMat('samNozzleTi');
    const eoGlass = getMat('uavEoLens');

    // Helper for helicopter wire-strike cutters & blade antennas
    const addWireCutters = (topX: number, topY: number, botX: number, botY: number) => {
      addMesh(root, new THREE.BoxGeometry(0.14, 0.09, 0.018), getMat('metalDark'), topX, topY, 0, 0, 0, 0.35);
      addMesh(root, new THREE.BoxGeometry(0.12, 0.08, 0.018), getMat('metalDark'), botX, botY, 0, 0, 0, -0.35);
    };

    if (isMi8) {
      // Mi-8MTV: olive-camo transport hull, light-blue belly strip, multi-pane greenhouse cockpit, side cabin portholes & cargo clamshell seam,
      // twin TV3-117 turbines w/ FOD intake screens & HIRSS exhausts, outrigger trusses w/ dual silver UB-32 rocket pods + drop tanks, 5-blade swept rotor
      const cabin = new THREE.CylinderGeometry(0.42, 0.44, 1.98, 20);
      cabin.rotateZ(-Math.PI / 2);
      cabin.scale(1, 0.96, 0.86);
      addMesh(root, cabin, bodyM, 0.22, 0.16, 0);

      // Light-blue lower belly strip & skid strakes
      addMesh(root, new THREE.BoxGeometry(1.78, 0.1, 0.58), getMat('mi8BellyBlue'), 0.22, -0.22, 0);
      addMesh(root, new THREE.BoxGeometry(0.55, 0.04, 0.44), getMat('metalDark'), -0.78, 0.04, 0); // rear clamshell seam frame

      // Rounded greenhouse nose, lower chin weather radar radome & multi-pane armored cockpit mullions
      const nose = new THREE.SphereGeometry(0.39, 18, 12);
      nose.scale(1.55, 0.88, 0.82);
      addMesh(root, nose, bodyM, 1.24, 0.04, 0);
      const weatherRadar = new THREE.SphereGeometry(0.16, 12, 10);
      weatherRadar.scale(1.3, 0.72, 0.85);
      addMesh(root, weatherRadar, getMat('blackCone'), 1.66, -0.08, 0);

      const glass = new THREE.SphereGeometry(0.35, 16, 12);
      glass.scale(1.12, 0.72, 0.84);
      addMesh(root, glass, getMat('canopy'), 1.32, 0.16, 0);
      // Canopy mullions + overhead wipers + cockpit frame ribs
      for (const mz of [-0.15, 0, 0.15]) {
        addMesh(root, new THREE.BoxGeometry(0.38, 0.025, 0.024), bodyM, 1.44, 0.25 - Math.abs(mz) * 0.16, mz, 0, 0, -0.58);
      }
      addMesh(root, new THREE.BoxGeometry(0.03, 0.03, 0.56), bodyM, 1.48, 0.23, 0);
      addWireCutters(1.48, 0.44, 1.64, -0.18);

      // Side passenger circular cabin portholes & sliding door tracks
      for (const side of [-1, 1]) {
        for (const wx of [0.68, 0.3, -0.08, -0.44]) {
          const porthole = new THREE.CylinderGeometry(0.068, 0.068, 0.025, 10);
          porthole.rotateX(Math.PI / 2);
          addMesh(root, porthole, getMat('canopy'), wx, 0.22, side * 0.37);
          const bezel = new THREE.CylinderGeometry(0.078, 0.078, 0.014, 10);
          bezel.rotateX(Math.PI / 2);
          addMesh(root, bezel, getMat('metalDark'), wx, 0.22, side * 0.368);
        }
        addMesh(root, new THREE.BoxGeometry(0.95, 0.024, 0.022), getMat('metalDark'), 0.2, 0.42, side * 0.37);
      }

      // Twin dorsal TV3-117 turbine nacelles w/ FOD intake mushroom fairings & perforated HIRSS IR diffusers
      for (const ez of [-0.15, 0.15]) {
        const eng = new THREE.CylinderGeometry(0.145, 0.155, 1.18, 14);
        eng.rotateZ(-Math.PI / 2);
        addMesh(root, eng, bodyM, 0.36, 0.56, ez);
        const intakeRing = new THREE.CylinderGeometry(0.138, 0.148, 0.14, 14);
        intakeRing.rotateZ(-Math.PI / 2);
        addMesh(root, intakeRing, perfM, 0.96, 0.56, ez);
        addMesh(root, new THREE.SphereGeometry(0.11, 10, 8), getMat('silverMetal'), 1.04, 0.56, ez);
        const exhaust = new THREE.CylinderGeometry(0.105, 0.118, 0.26, 12);
        exhaust.rotateZ(-Math.PI / 2);
        addMesh(root, exhaust, tiM, -0.26, 0.54, ez * 1.4, 0, ez > 0 ? -0.38 : 0.38, 0);
        const hirssShroud = new THREE.BoxGeometry(0.28, 0.16, 0.16);
        addMesh(root, hirssShroud, perfM, -0.28, 0.54, ez * 1.5, 0, ez > 0 ? -0.35 : 0.35, 0);
      }
      // Avionics spine APU fairing & oil cooler bay
      addMesh(root, new THREE.BoxGeometry(0.64, 0.14, 0.3), bodyM, -0.38, 0.56, 0);
      addMesh(root, new THREE.BoxGeometry(0.12, 0.1, 0.24), perfM, -0.68, 0.56, 0);

      // Side weapon outrigger pylons carrying external fuel tank + UB-32 rocket pods w/ recessed bores + nav lights
      addMesh(root, new THREE.BoxGeometry(0.28, 0.06, 1.84), bodyM, 0.22, 0.05, 0);
      for (const side of [-1, 1]) {
        const strut = new THREE.BoxGeometry(0.05, 0.32, 0.05);
        addMesh(root, strut, getMat('metalDark'), 0.22, -0.1, side * 0.56, side * 0.42, 0, 0);
        const tank = new THREE.CylinderGeometry(0.11, 0.11, 0.78, 12);
        tank.rotateZ(-Math.PI / 2);
        addMesh(root, tank, bodyM, 0.24, -0.05, side * 0.46);
        addMesh(root, new THREE.ConeGeometry(0.11, 0.16, 12).rotateZ(-Math.PI / 2), getMat('metalDark'), 0.68, -0.05, side * 0.46);

        const pod = new THREE.CylinderGeometry(0.118, 0.118, 0.9, 16);
        pod.rotateZ(-Math.PI / 2);
        addMesh(root, pod, getMat('silverMetal'), 0.28, -0.05, side * 0.78);
        addMesh(root, new THREE.CylinderGeometry(0.124, 0.124, 0.05, 14).rotateZ(-Math.PI / 2), getMat('metalDark'), 0.44, -0.05, side * 0.78);
        addMesh(root, new THREE.CylinderGeometry(0.105, 0.105, 0.04, 14).rotateZ(-Math.PI / 2), getMat('blackCone'), 0.74, -0.05, side * 0.78);
        // Pylon tip nav light (port -Z red, starboard +Z green)
        addMesh(root, new THREE.SphereGeometry(0.032, 8, 6), side < 0 ? getMat('navRedGlow') : getMat('navGreenGlow'), 0.22, 0.06, side * 0.94);
      }

      // Tail boom, UA flag flash, tailplane, tail skid, anti-collision beacon & 3-blade tail rotor
      const boom = new THREE.CylinderGeometry(0.1, 0.19, 1.68, 14);
      boom.rotateZ(-Math.PI / 2);
      addMesh(root, boom, bodyM, -1.45, 0.26, 0);
      addMesh(root, new THREE.BoxGeometry(0.24, 0.025, 0.018), getMat('silverMetal'), -1.45, 0.39, 0); // ADF antenna
      const tFin = makeSweptWingGeo(0.32, 0.18, 0.56, 0.22, 0.045);
      addMesh(root, tFin, bodyM, -2.18, 0.28, 0, Math.PI / 2, 0, 0);
      addMesh(root, new THREE.BoxGeometry(0.24, 0.06, 0.08), getMat('uaFlagBlue'), -2.15, 0.55, 0);
      addMesh(root, new THREE.BoxGeometry(0.24, 0.06, 0.08), getMat('uaFlagYellow'), -2.15, 0.49, 0);
      addMesh(root, new THREE.BoxGeometry(0.06, 0.04, 0.64), bodyM, -1.96, 0.28, 0);
      addMesh(root, new THREE.SphereGeometry(0.03, 8, 6), getMat('navRedGlow'), -2.26, 0.84, 0);
      // 3-blade tail rotor hub
      addMesh(root, new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10).rotateX(Math.PI / 2), getMat('silverMetal'), -2.28, 0.72, -0.07);
      if (!isTopDown) {
        for (let tb = 0; tb < 3; tb++) {
          const ang = (tb * Math.PI * 2) / 3;
          const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.32, 0.015), getMat('metalDark'));
          tBlade.position.set(-2.28 + Math.cos(ang) * 0.16, 0.72 + Math.sin(ang) * 0.16, -0.1);
          tBlade.rotation.z = ang - Math.PI / 2;
          root.add(tBlade);
        }
      }

      // Fixed tricycle landing gear w/ oleo struts
      for (const [gx, gz] of [[1.32, 0], [-0.15, 0.44], [-0.15, -0.44]]) {
        addMesh(root, new THREE.CylinderGeometry(0.025, 0.03, 0.24, 8), getMat('silverMetal'), gx, -0.22, gz * 0.78);
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.065, 14), getMat('tireRubber'));
        tire.rotation.x = Math.PI / 2;
        tire.position.set(gx, -0.34, gz);
        root.add(tire);
      }

      // Detailed 5-blade rotor mast, swashplate spider & yellow-tipped rotor blades
      addMesh(root, new THREE.CylinderGeometry(0.085, 0.105, 0.3, 14), getMat('silverMetal'), 0.22, 0.68, 0);
      addMesh(root, new THREE.CylinderGeometry(0.14, 0.14, 0.04, 14), getMat('metalDark'), 0.22, 0.78, 0);
      if (!isTopDown) {
        for (let b = 0; b < 5; b++) {
          const ang = (b * Math.PI * 2) / 5 + 0.25;
          const blade = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.022, 0.1), getMat('metalDark'));
          blade.position.set(0.22 + Math.cos(ang) * 0.84, 0.8, Math.sin(ang) * 0.84);
          blade.rotation.y = -ang;
          root.add(blade);
          const tip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.102), getMat('uaFlagYellow'));
          tip.position.set(0.22 + Math.cos(ang) * 1.62, 0.8, Math.sin(ang) * 1.62);
          tip.rotation.y = -ang;
          root.add(tip);
        }
      }
      return root;
    }

    // Ka-52M ("Alligator") & Mi-28NM ("Night Hunter") Attack Helicopters
    const hull = new THREE.CylinderGeometry(0.28, 0.36, 1.94, 18);
    hull.rotateZ(-Math.PI / 2);
    hull.scale(1, isMi28 ? 0.86 : 0.92, isMi28 ? 0.72 : 0.92);
    addMesh(root, hull, bodyM, 0.15, 0.18, 0);
    const nose = new THREE.SphereGeometry(0.32, 16, 12);
    nose.scale(1.68, 0.78, isMi28 ? 0.68 : 0.92);
    addMesh(root, nose, bodyM, 1.24, 0.12, 0);

    // Armored stepped cockpit glazing w/ heavy frame mullions & ejection seat headrests
    const cap = new THREE.SphereGeometry(isMi28 ? 0.24 : 0.27, 16, 12);
    cap.scale(isMi28 ? 2.1 : 1.72, 0.68, isMi28 ? 0.66 : 0.95);
    addMesh(root, cap, getMat('canopy'), 0.88, 0.34, 0);
    addMesh(root, new THREE.BoxGeometry(0.75, 0.03, isMi28 ? 0.04 : 0.05), bodyM, 0.9, 0.48, 0); // center canopy spine
    addMesh(root, new THREE.BoxGeometry(0.045, 0.04, isMi28 ? 0.34 : 0.5), bodyM, 1.05, 0.42, 0); // front-rear partition
    addWireCutters(1.16, 0.52, 1.48, -0.05);

    // Side-mounted VK-2500 turbine pods w/ FOD intake rings & HIRSS infrared exhaust diffusers
    for (const side of [-1, 1]) {
      const engPod = new THREE.CylinderGeometry(0.125, 0.135, 0.98, 12);
      engPod.rotateZ(-Math.PI / 2);
      addMesh(root, engPod, bodyM, 0.14, 0.38, side * (isMi28 ? 0.26 : 0.3));
      const inScreen = new THREE.CylinderGeometry(0.118, 0.118, 0.08, 12);
      inScreen.rotateZ(-Math.PI / 2);
      addMesh(root, inScreen, perfM, 0.64, 0.38, side * (isMi28 ? 0.26 : 0.3));
      const exShroud = new THREE.BoxGeometry(0.28, 0.14, 0.16);
      addMesh(root, exShroud, perfM, -0.36, 0.38, side * (isMi28 ? 0.32 : 0.36), side * 0.25, 0, 0);
      addMesh(root, new THREE.BoxGeometry(0.16, 0.11, 0.12), tiM, -0.44, 0.38, side * (isMi28 ? 0.32 : 0.36));
    }

    if (isKa52) {
      // Ka-52M nose Arbalet radar + chin GOES-451 EO turret w/ optical glass + 2A42 30mm cannon w/ perforated shroud
      addMesh(root, new THREE.ConeGeometry(0.24, 0.42, 14).rotateZ(-Math.PI / 2), getMat('stealthGrey'), 1.66, 0.12, 0);
      const eoTurret = new THREE.SphereGeometry(0.135, 14, 12);
      addMesh(root, eoTurret, getMat('uavEoTurret'), 1.32, -0.07, 0);
      addMesh(root, new THREE.SphereGeometry(0.068, 10, 8), eoGlass, 1.43, -0.08, 0.03);
      addMesh(root, new THREE.CylinderGeometry(0.022, 0.028, 0.72, 10).rotateZ(-Math.PI / 2), tiM, 1.06, 0.02, 0.35);
      addMesh(root, new THREE.CylinderGeometry(0.036, 0.036, 0.28, 10).rotateZ(-Math.PI / 2), perfM, 0.92, 0.02, 0.35);
      // Vitebsk L370 DIRCM wingtip EW pods + nav lights
      for (const side of [-1, 1]) {
        addMesh(root, new THREE.CylinderGeometry(0.048, 0.048, 0.36, 10).rotateZ(-Math.PI / 2), getMat('metalDark'), 0.15, 0.18, side * 0.84);
        addMesh(root, new THREE.SphereGeometry(0.035, 8, 6), eoGlass, 0.33, 0.18, side * 0.84);
        addMesh(root, new THREE.SphereGeometry(0.028, 8, 6), side < 0 ? getMat('navRedGlow') : getMat('navGreenGlow'), 0.15, 0.21, side * 0.86);
      }
      addMesh(root, new THREE.BoxGeometry(0.18, 0.06, 0.08), getMat('redCap'), -2.06, 0.56, 0);
    }
    if (isMi28) {
      // Mi-28NM OPS-28M targeting turret + NPPU-28 chin 30mm cannon + wingtip Vitebsk EW pods + nav lights
      addMesh(root, new THREE.SphereGeometry(0.145, 12, 10), getMat('uavEoTurret'), 1.56, 0.06, 0);
      addMesh(root, new THREE.SphereGeometry(0.07, 10, 8), eoGlass, 1.66, 0.06, 0.03);
      addMesh(root, new THREE.BoxGeometry(0.18, 0.14, 0.18), getMat('metalDark'), 1.15, -0.1, 0);
      const cannon = new THREE.CylinderGeometry(0.024, 0.03, 0.68, 10);
      cannon.rotateZ(-Math.PI / 2);
      addMesh(root, cannon, tiM, 1.44, -0.12, 0);
      addMesh(root, new THREE.CylinderGeometry(0.038, 0.038, 0.26, 10).rotateZ(-Math.PI / 2), perfM, 1.32, -0.12, 0);
      for (const side of [-1, 1]) {
        addMesh(root, new THREE.CylinderGeometry(0.046, 0.046, 0.34, 10).rotateZ(-Math.PI / 2), bodyM, 0.15, 0.18, side * 0.86);
        addMesh(root, new THREE.SphereGeometry(0.028, 8, 6), side < 0 ? getMat('navRedGlow') : getMat('navGreenGlow'), 0.15, 0.2, side * 0.88);
      }
      // Fixed tricycle landing gear
      for (const [gx, gz] of [[-1.78, 0], [0.58, 0.36], [0.58, -0.36]]) {
        addMesh(root, new THREE.CylinderGeometry(0.02, 0.025, 0.18, 8), getMat('silverMetal'), gx, -0.06, gz * 0.86);
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.055, 12), getMat('tireRubber'));
        tire.rotation.x = Math.PI / 2;
        tire.position.set(gx, -0.16, gz);
        root.add(tire);
      }
    }

    // Stub weapon wings & realistic Vikhr/Ataka tubes + B-8V20 rocket pods
    addMesh(root, makeSweptWingGeo(0.46, 0.24, isMi28 ? 0.86 : 0.82, 0.12, 0.05), bodyM, 0.34, 0.16, 0.26);
    const rWing = makeSweptWingGeo(0.46, 0.24, isMi28 ? 0.86 : 0.82, 0.12, 0.05);
    rWing.scale(1, 1, -1);
    addMesh(root, rWing, bodyM, 0.34, 0.16, -0.26);

    for (const pz of [-0.52, 0.52]) {
      // B-8V20 rocket pod w/ recessed dark launcher face
      const pod = new THREE.CylinderGeometry(0.1, 0.1, 0.82, 14);
      pod.rotateZ(-Math.PI / 2);
      addMesh(root, pod, getMat('silverMetal'), 0.22, 0.03, pz);
      addMesh(root, new THREE.CylinderGeometry(0.088, 0.088, 0.04, 12).rotateZ(-Math.PI / 2), getMat('blackCone'), 0.63, 0.03, pz);
      // Paired Vikhr / Ataka ATGM canisters
      const mb = new THREE.CylinderGeometry(0.046, 0.046, 0.96, 10);
      mb.rotateZ(-Math.PI / 2);
      addMesh(root, mb, getMat('kalibrGrey'), 0.2, 0.04, pz * 1.42);
      addMesh(root, new THREE.CylinderGeometry(0.048, 0.048, 0.04, 10).rotateZ(-Math.PI / 2), getMat('redCap'), 0.66, 0.04, pz * 1.42);
    }

    const boom = new THREE.CylinderGeometry(0.11, 0.2, 1.48, 12);
    boom.rotateZ(-Math.PI / 2);
    addMesh(root, boom, bodyM, -1.45, 0.26, 0);
    const vTail = makeSweptWingGeo(0.42, 0.22, 0.6, 0.2, 0.042);
    addMesh(root, vTail, bodyM, -2.02, 0.26, 0, Math.PI / 2, 0, 0);
    addMesh(root, new THREE.BoxGeometry(0.06, 0.035, 0.66), bodyM, -1.86, 0.28, 0); // tail stabilizer
    addMesh(root, new THREE.SphereGeometry(0.028, 8, 6), getMat('navRedGlow'), -2.14, 0.84, 0);

    // Mi-28 X-shaped tail rotor (even at hover, subtle hub visible)
    if (isMi28) {
      addMesh(root, new THREE.CylinderGeometry(0.042, 0.042, 0.1, 10).rotateX(Math.PI / 2), getMat('silverMetal'), -2.18, 0.66, -0.07);
      if (!isTopDown) {
        for (const tang of [0.35, 1.25, 3.49, 4.39]) {
          const tb = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.3, 0.015), getMat('metalDark'));
          tb.position.set(-2.18 + Math.cos(tang) * 0.14, 0.66 + Math.sin(tang) * 0.14, -0.1);
          tb.rotation.z = tang - Math.PI / 2;
          root.add(tb);
        }
      }
    }

    // Main rotor mast + upper/lower swashplate disks
    addMesh(root, new THREE.CylinderGeometry(0.075, 0.095, 0.46, 12), getMat('silverMetal'), 0.2, 0.56, 0);
    addMesh(root, new THREE.CylinderGeometry(0.13, 0.13, 0.035, 12), getMat('metalDark'), 0.2, 0.62, 0);
    if (isKa52) {
      addMesh(root, new THREE.CylinderGeometry(0.11, 0.11, 0.035, 12), getMat('metalDark'), 0.2, 0.81, 0);
    }
    if (!isTopDown) {
      const rotorCount = isKa52 ? 2 : 1;
      for (let r = 0; r < rotorCount; r++) {
        const yOff = 0.63 + r * 0.2;
        const blades = isKa52 ? 3 : 5;
        for (let b = 0; b < blades; b++) {
          const ang = (b * Math.PI * 2) / blades + r * 0.52;
          const blade = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.022, 0.11), getMat('metalDark'));
          blade.position.set(0.2 + Math.cos(ang) * 0.76, yOff, Math.sin(ang) * 0.76);
          blade.rotation.y = -ang;
          root.add(blade);
          const tip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.024, 0.112), getMat('uaFlagYellow'));
          tip.position.set(0.2 + Math.cos(ang) * 1.46, yOff, Math.sin(ang) * 1.46);
          tip.rotation.y = -ang;
          root.add(tip);
        }
      }
    }
    if (isMi28) {
      // N025M mast-mounted radar dome with metallic collar base
      addMesh(root, new THREE.CylinderGeometry(0.1, 0.12, 0.06, 12), getMat('metalDark'), 0.2, 0.72, 0);
      const mastRadar = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), getMat('mastRadarSand'));
      mastRadar.scale.set(1, 0.84, 1);
      mastRadar.position.set(0.2, 0.82, 0);
      root.add(mastRadar);
    }
    return root;
  }

  // ---- Shared High-Detail Fighter & Bomber Components ----
  const addJetNozzle = (x: number, y: number, z: number, r: number, len: number) => {
    // Titanium nozzle shroud + segmented turkey-feather petals + recessed burner throat + matte liner cone
    const collar = new THREE.CylinderGeometry(r * 1.04, r * 1.08, len * 0.16, 18);
    collar.rotateZ(-Math.PI / 2);
    addMesh(root, collar, getMat('metalDark'), x + len * 0.42, y, z);

    const shroud = new THREE.CylinderGeometry(r * 0.96, r * 1.06, len * 0.55, 18);
    shroud.rotateZ(-Math.PI / 2);
    addMesh(root, shroud, getMat('samNozzleTi'), x + len * 0.12, y, z);

    const petals = new THREE.CylinderGeometry(r * 0.78, r * 0.96, len * 0.52, 16);
    petals.rotateZ(-Math.PI / 2);
    addMesh(root, petals, getMat('metalDark'), x - len * 0.28, y, z);

    const innerRim = new THREE.CylinderGeometry(r * 0.72, r * 0.76, len * 0.12, 14);
    innerRim.rotateZ(-Math.PI / 2);
    addMesh(root, innerRim, getMat('samNozzleTi'), x - len * 0.48, y, z);

    const throat = new THREE.CylinderGeometry(r * 0.58, r * 0.66, 0.12, 14);
    throat.rotateZ(-Math.PI / 2);
    addMesh(root, throat, getMat('blackCone'), x - len * 0.5, y, z);

    const linerCone = new THREE.ConeGeometry(r * 0.36, len * 0.26, 12);
    linerCone.rotateZ(Math.PI / 2);
    addMesh(root, linerCone, getMat('uavExhaustPipe'), x - len * 0.42, y, z);
  };

  const addCanopyArch = (
    x: number,
    y: number,
    z: number,
    len: number,
    wid: number,
    hgt: number,
    frameMat: THREE.Material,
    twoSeat = false,
  ) => {
    // Cockpit tub sill + front windshield bow + rear arch + ejection seat headrest(s) + HUD glare shield
    const sill = new THREE.CylinderGeometry(wid * 0.98, wid * 1.04, 0.04, 14, 1, false, -Math.PI * 0.55, Math.PI * 1.1);
    sill.scale(len / Math.max(0.1, wid * 2), 1, 1);
    addMesh(root, sill, getMat('metalDark'), x, y - hgt * 0.18, z);

    const arch = new THREE.CylinderGeometry(wid * 0.96, wid * 1.04, 0.048, 14, 1, false, -Math.PI * 0.55, Math.PI * 1.1);
    arch.scale(1, 1, hgt / Math.max(0.05, wid));
    addMesh(root, arch, frameMat, x + len * 0.16, y - hgt * 0.08, z);

    const rearArch = new THREE.CylinderGeometry(wid * 0.92, wid, 0.042, 14, 1, false, -Math.PI * 0.55, Math.PI * 1.1);
    rearArch.scale(1, 1, hgt / Math.max(0.05, wid));
    addMesh(root, rearArch, frameMat, x - len * 0.18, y - hgt * 0.1, z);

    // HUD frame + ejection seat headrest(s)
    addMesh(root, new THREE.BoxGeometry(0.11, 0.055, wid * 0.65), getMat('blackCone'), x + len * 0.24, y + 0.01, z);
    if (twoSeat) {
      addMesh(root, new THREE.BoxGeometry(0.08, 0.11, 0.09), getMat('metalDark'), x + len * 0.05, y + 0.01, z - wid * 0.34);
      addMesh(root, new THREE.BoxGeometry(0.08, 0.11, 0.09), getMat('metalDark'), x + len * 0.05, y + 0.01, z + wid * 0.34);
    } else {
      addMesh(root, new THREE.BoxGeometry(0.08, 0.11, 0.095), getMat('metalDark'), x - len * 0.02, y + 0.01, z);
    }
  };

  const addWingDetailPod = (
    side: number,
    x: number,
    y: number,
    z: number,
    skinMat: THREE.Material,
    tipX?: number,
    tipZ?: number,
  ) => {
    // Twin flap-track actuator canoes + wingtip nav light housing (Port -Z RED, Starboard +Z GREEN)
    for (const offset of [0.82, 1.24]) {
      const canoe = new THREE.CylinderGeometry(0.026, 0.036, 0.38, 10);
      canoe.rotateZ(-Math.PI / 2);
      addMesh(root, canoe, skinMat, x - (offset - 1) * 0.18, y - 0.032, side * z * offset * 0.92);
    }
    if (tipX !== undefined && tipZ !== undefined) {
      addMesh(root, new THREE.CylinderGeometry(0.028, 0.028, 0.16, 8).rotateZ(-Math.PI / 2), getMat('metalDark'), tipX, y, side * tipZ);
      addMesh(
        root,
        new THREE.SphereGeometry(0.028, 10, 8),
        side < 0 ? getMat('navRedGlow') : getMat('navGreenGlow'),
        tipX + 0.04,
        y,
        side * tipZ,
      );
    }
  };

  const addAircraftAntennas = (topX: number, topY: number, botX: number, botY: number) => {
    addMesh(root, makeSweptWingGeo(0.16, 0.06, 0.15, 0.07, 0.018), getMat('stealthGrey'), topX, topY, 0, Math.PI / 2, 0, 0);
    addMesh(root, makeSweptWingGeo(0.13, 0.05, 0.11, 0.05, 0.016), getMat('metalDark'), botX, botY, 0, -Math.PI / 2, 0, 0);
  };

  const addDetailedPylonMissile = (
    x: number,
    y: number,
    z: number,
    wingY: number,
    len: number,
    rad: number,
    bodyMat: THREE.Material,
    noseMat: THREE.Material,
    finMat: THREE.Material,
    variant: 'standard' | 'r77' | 'aim9' = 'standard',
  ) => {
    const pylonH = Math.max(0.05, wingY - y);
    addMesh(root, new THREE.BoxGeometry(len * 0.48, pylonH, rad * 0.95), getMat('stealthGrey'), x, y + pylonH * 0.5, z);
    // Sway brace & ejector rack lugs
    for (const bx of [len * 0.14, -len * 0.14]) {
      addMesh(root, new THREE.BoxGeometry(0.045, 0.03, rad * 1.4), getMat('brassMetal'), x + bx, y + rad * 1.05, z);
    }
    const mBody = new THREE.CylinderGeometry(rad, rad, len, 14);
    mBody.rotateZ(-Math.PI / 2);
    addMesh(root, mBody, bodyMat, x, y, z);
    // Mid-body warhead clamp collar + Ti aft nozzle
    const collar = new THREE.CylinderGeometry(rad * 1.05, rad * 1.05, len * 0.05, 12);
    collar.rotateZ(-Math.PI / 2);
    addMesh(root, collar, getMat('metalDark'), x + len * 0.28, y, z);
    const tailNoz = new THREE.CylinderGeometry(rad * 0.72, rad * 0.92, len * 0.1, 12);
    tailNoz.rotateZ(-Math.PI / 2);
    addMesh(root, tailNoz, getMat('samNozzleTi'), x - len * 0.54, y, z);

    const mNose = new THREE.ConeGeometry(rad, len * 0.28, 14);
    mNose.rotateZ(-Math.PI / 2);
    addMesh(root, mNose, variant === 'aim9' ? bodyMat : noseMat, x + len * 0.5 + len * 0.14, y, z);
    if (variant === 'aim9') {
      addMesh(root, new THREE.SphereGeometry(rad * 0.92, 10, 8), getMat('uavEoLens'), x + len * 0.5 + len * 0.22, y, z);
    }

    const finG = makeSweptWingGeo(len * 0.16, len * 0.07, rad * 2.1, len * 0.08, 0.014);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      if (variant === 'r77') {
        // Mini R-77 waffle grid frame tail
        const gPivot = new THREE.Group();
        gPivot.position.set(x - len * 0.42, y, z);
        gPivot.rotation.x = rx;
        addMesh(gPivot, new THREE.BoxGeometry(len * 0.1, rad * 1.8, 0.012), finMat, 0, 0, rad * 1.8);
        addMesh(gPivot, new THREE.BoxGeometry(len * 0.1, 0.012, rad * 1.4), finMat, 0, rad * 0.85, rad * 1.3);
        addMesh(gPivot, new THREE.BoxGeometry(len * 0.1, 0.012, rad * 1.4), finMat, 0, -rad * 0.85, rad * 1.3);
        root.add(gPivot);
      } else {
        addMesh(root, finG, finMat, x - len * 0.4, y, z, rx, 0, 0);
        if (variant === 'aim9') {
          const canard = makeSweptWingGeo(len * 0.1, len * 0.04, rad * 1.7, len * 0.05, 0.012);
          addMesh(root, canard, getMat('metalDark'), x + len * 0.36, y, z, rx, 0, 0);
        }
      }
    }
  };

  if (id === 'su24m') {
    // Su-24M Fencer
    const camo = getMat('su24Camo');
    const fuse = new THREE.BoxGeometry(2.55, 0.42, 0.62);
    addMesh(root, fuse, camo, -0.1, 0, 0);
    // Dorsal avionics spine hump, APU exhaust & VHF/UHF blade aerials
    addMesh(root, new THREE.BoxGeometry(1.72, 0.11, 0.28), camo, -0.25, 0.24, 0);
    addMesh(root, new THREE.BoxGeometry(0.18, 0.04, 0.2), getMat('uavRadiatorPerf'), -0.82, 0.3, 0);
    addAircraftAntennas(0.22, 0.3, 0.55, -0.21);

    // Sleek white conical radome, pitot needle & retractable refueling probe
    const nose = new THREE.ConeGeometry(0.26, 1.05, 20);
    nose.rotateZ(-Math.PI / 2);
    nose.scale(1, 0.78, 1.05);
    addMesh(root, nose, getMat('tu160White'), 1.65, -0.02, 0);
    addMesh(root, new THREE.CylinderGeometry(0.01, 0.016, 0.38, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 2.32, -0.02, 0);
    addMesh(root, new THREE.CylinderGeometry(0.015, 0.02, 0.36, 8).rotateZ(-Math.PI / 2), getMat('metalDark'), 1.34, 0.15, 0.08);
    // Under-nose Kaira-24M laser/TV window pod
    addMesh(root, new THREE.BoxGeometry(0.24, 0.08, 0.16), getMat('uavEoTurret'), 1.05, -0.22, 0);
    addMesh(root, new THREE.SphereGeometry(0.045, 10, 8), getMat('uavEoLens'), 1.15, -0.23, 0);

    // Wide side-by-side twin-seat canopy with center windshield mullion & twin ejector headrests
    const canopy = new THREE.SphereGeometry(0.26, 18, 12);
    canopy.scale(1.9, 0.65, 0.92);
    addMesh(root, canopy, getMat('canopy'), 0.96, 0.22, 0);
    addMesh(root, new THREE.BoxGeometry(0.56, 0.028, 0.03), camo, 1.02, 0.35, 0);
    addCanopyArch(0.96, 0.24, 0, 0.65, 0.24, 0.17, camo, true);

    // Boxy rectangular side engine intakes + splitter plates + auxiliary bleed grilles
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.95, 0.34, 0.22), camo, 0.45, -0.02, side * 0.38);
      addMesh(root, new THREE.BoxGeometry(0.06, 0.28, 0.18), getMat('blackCone'), 0.92, -0.02, side * 0.38);
      addMesh(root, new THREE.BoxGeometry(0.16, 0.36, 0.03), getMat('silverMetal'), 0.95, -0.02, side * 0.27);
      addMesh(root, new THREE.BoxGeometry(0.22, 0.12, 0.02), getMat('uavRadiatorPerf'), 0.36, 0.04, side * 0.49);
    }

    // Fixed wing gloves + wing fences + high variable-sweep main wings
    for (const side of [-1, 1]) {
      const glove = makeSweptWingGeo(1.05, 0.62, 0.38, 0.36, 0.05);
      if (side < 0) glove.scale(1, 1, -1);
      addMesh(root, glove, camo, 0.35, 0.14, side * 0.24);
      const wing = makeSweptWingGeo(0.74, 0.28, 1.58, 0.68, 0.042);
      if (side < 0) wing.scale(1, 1, -1);
      addMesh(root, wing, camo, 0.02, 0.15, side * 0.48);

      // Wing boundary-layer fence + detail flap canoes + nav lights + underwing Storm Shadow / Kh-29 missiles
      addMesh(root, new THREE.BoxGeometry(0.52, 0.07, 0.02), camo, -0.06, 0.18, side * 0.88);
      addWingDetailPod(side, -0.38, 0.14, 1.15, camo, -0.82, 2.04);
      addDetailedPylonMissile(-0.02, -0.04, side * 0.72, 0.13, 0.88, 0.062, getMat('stormShadowWing'), getMat('brassMetal'), getMat('stormShadowWing'));
      addDetailedPylonMissile(-0.2, -0.04, side * 1.16, 0.13, 0.82, 0.055, getMat('kalibrGrey'), getMat('crimsonNose'), getMat('kalibrGrey'));

      const tp = makeSweptWingGeo(0.56, 0.18, 0.84, 0.38, 0.032);
      if (side < 0) tp.scale(1, 1, -1);
      addMesh(root, tp, camo, -1.25, 0.04, side * 0.28);
    }

    for (const ez of [-0.18, 0.18]) {
      addJetNozzle(-1.44, -0.02, ez, 0.135, 0.32);
    }

    // Tall swept vertical tailfin, dorsal ECM cone & UA blue/yellow flash
    const vFin = makeSweptWingGeo(0.76, 0.26, 0.78, 0.38, 0.042);
    addMesh(root, vFin, camo, -1.16, 0.18, 0, Math.PI / 2, 0, 0);
    addMesh(root, new THREE.CylinderGeometry(0.05, 0.07, 0.42, 10).rotateZ(-Math.PI / 2), getMat('stealthGrey'), -1.56, 0.24, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.08, 0.07), getMat('uaFlagBlue'), -1.42, 0.72, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.08, 0.07), getMat('uaFlagYellow'), -1.42, 0.64, 0);
    return root;
  }

  if (id === 'mirage2000-cap') {
    // Mirage 2000-5F
    const camo = getMat('mirageCamo');
    const fuse = new THREE.CylinderGeometry(0.22, 0.28, 2.25, 18);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.85, 0.94);
    addMesh(root, fuse, camo, -0.15, 0, 0);

    addMesh(root, new THREE.BoxGeometry(1.38, 0.1, 0.16), camo, -0.28, 0.22, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.04, 0.12), getMat('uavRadiatorPerf'), -0.68, 0.26, 0);
    addAircraftAntennas(0.1, 0.28, 0.38, -0.22);

    // Pointed slate radome + metallic collar + offset refueling probe + pitot
    const nose = new THREE.ConeGeometry(0.22, 1.05, 20);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('stealthGrey'), 1.48, -0.02, 0);
    addMesh(root, new THREE.CylinderGeometry(0.222, 0.222, 0.04, 18).rotateZ(-Math.PI / 2), getMat('metalDark'), 0.96, -0.02, 0);
    addMesh(root, new THREE.CylinderGeometry(0.01, 0.014, 0.28, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 2.1, -0.02, 0);
    addMesh(root, new THREE.CylinderGeometry(0.015, 0.02, 0.44, 8).rotateZ(-Math.PI / 2), getMat('metalDark'), 1.38, 0.14, 0.12);

    // Bubble canopy + cockpit arch + ejection seat
    const canopy = new THREE.SphereGeometry(0.21, 18, 12);
    canopy.scale(2.45, 0.78, 0.68);
    addMesh(root, canopy, getMat('canopy'), 0.76, 0.16, 0);
    addCanopyArch(0.76, 0.18, 0, 0.75, 0.15, 0.16, camo);

    for (const side of [-1, 1]) {
      const intake = new THREE.CylinderGeometry(0.15, 0.16, 0.76, 14);
      intake.rotateZ(-Math.PI / 2);
      addMesh(root, intake, camo, 0.34, -0.04, side * 0.27);
      addMesh(root, new THREE.CylinderGeometry(0.125, 0.125, 0.05, 12).rotateZ(-Math.PI / 2), getMat('blackCone'), 0.71, -0.04, side * 0.27);
      const cone = new THREE.ConeGeometry(0.08, 0.24, 12);
      cone.rotateZ(-Math.PI / 2);
      addMesh(root, cone, getMat('stealthGrey'), 0.74, -0.04, side * 0.27);

      const dw = makeDeltaWingGeo(1.16, 1.62, 0.24, 0.042);
      if (side < 0) dw.scale(1, 1, -1);
      addMesh(root, dw, camo, -0.22, -0.03, side * 0.16);

      addWingDetailPod(side, -1.25, -0.03, 0.92, camo, -1.32, 1.78);
      addDetailedPylonMissile(-0.42, -0.12, side * 0.96, -0.03, 0.86, 0.046, getMat('meteorBody'), getMat('meteorWhite'), getMat('meteorWhite'));

      // Wing roundel decal
      const disc = new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14);
      addMesh(root, disc, getMat('uaFlagBlue'), -0.52, 0.02, side * 0.86);
      const inner = new THREE.CylinderGeometry(0.075, 0.075, 0.025, 12);
      addMesh(root, inner, getMat('uaFlagYellow'), -0.52, 0.02, side * 0.86);
    }

    addJetNozzle(-1.42, -0.01, 0, 0.18, 0.34);
    // Tail drag-chute fairing + Spirale RWR pod
    addMesh(root, new THREE.CylinderGeometry(0.045, 0.06, 0.36, 10).rotateZ(-Math.PI / 2), camo, -1.42, 0.2, 0);
    const vFin = makeSweptWingGeo(0.78, 0.24, 0.82, 0.42, 0.04);
    addMesh(root, vFin, camo, -1.04, 0.12, 0, Math.PI / 2, 0, 0);
    addMesh(root, new THREE.BoxGeometry(0.28, 0.06, 0.06), getMat('uaFlagYellow'), -1.36, 0.92, 0);
    return root;
  }

  if (id === 'mig29ua') {
    // MiG-29 UA
    const camo = getMat('mig29UaCamo');
    const fuse = new THREE.CylinderGeometry(0.22, 0.28, 2.05, 18);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.72, 1.05);
    addMesh(root, fuse, camo, -0.08, 0.02, 0);
    addMesh(root, new THREE.BoxGeometry(1.18, 0.12, 0.24), camo, -0.25, 0.21, 0);
    addMesh(root, new THREE.SphereGeometry(0.056, 12, 10), getMat('uavEoLens'), 1.12, 0.17, 0.04);
    addAircraftAntennas(-0.18, 0.28, 0.45, -0.18);

    // Crisp white radome + pitot
    const nose = new THREE.ConeGeometry(0.21, 0.95, 20);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('tu160White'), 1.38, -0.01, 0);
    addMesh(root, new THREE.CylinderGeometry(0.01, 0.015, 0.34, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 1.98, -0.01, 0);

    const canopy = new THREE.SphereGeometry(0.22, 18, 12);
    canopy.scale(2.3, 0.86, 0.68);
    addMesh(root, canopy, getMat('canopy'), 0.66, 0.18, 0);
    addCanopyArch(0.66, 0.2, 0, 0.75, 0.16, 0.18, camo);

    for (const side of [-1, 1]) {
      const lerx = makeSweptWingGeo(0.92, 0.14, 0.24, 0.42, 0.036);
      if (side < 0) lerx.scale(1, 1, -1);
      addMesh(root, lerx, camo, 0.64, 0.03, side * 0.15);
      // Auxiliary LERX louver vents (perforated metal)
      addMesh(root, new THREE.BoxGeometry(0.28, 0.022, 0.12), getMat('uavRadiatorPerf'), 0.42, 0.06, side * 0.24);

      // Sloped chin RD-33 intakes + recessed dark compressor duct
      addMesh(root, new THREE.BoxGeometry(0.75, 0.22, 0.24), camo, 0.14, -0.14, side * 0.28);
      addMesh(root, new THREE.BoxGeometry(0.05, 0.17, 0.2), getMat('blackCone'), 0.52, -0.14, side * 0.28);

      const w = makeSweptWingGeo(1.12, 0.34, 1.48, 0.68, 0.042);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, camo, 0.12, -0.01, side * 0.2);

      const rOuter = new THREE.CylinderGeometry(0.15, 0.15, 0.02, 14);
      addMesh(root, rOuter, getMat('uaFlagBlue'), -0.25, 0.03, side * 1.05);
      const rInner = new THREE.CylinderGeometry(0.08, 0.08, 0.026, 12);
      addMesh(root, rInner, getMat('uaFlagYellow'), -0.25, 0.03, side * 1.05);

      addWingDetailPod(side, -0.45, -0.01, 0.92, camo, -0.78, 1.68);
      addDetailedPylonMissile(0.02, -0.11, side * 0.72, -0.01, 0.78, 0.058, getMat('aasmBody'), getMat('aasmOlive'), getMat('blackCone'));

      const nac = new THREE.CylinderGeometry(0.15, 0.17, 1.45, 16);
      nac.rotateZ(-Math.PI / 2);
      addMesh(root, nac, camo, -0.68, -0.04, side * 0.28);
      addJetNozzle(-1.46, -0.04, side * 0.28, 0.142, 0.3);

      const h = makeSweptWingGeo(0.5, 0.18, 0.82, 0.32, 0.032);
      if (side < 0) h.scale(1, 1, -1);
      addMesh(root, h, camo, -1.12, -0.01, side * 0.22);

      const vFin = makeSweptWingGeo(0.66, 0.24, 0.68, 0.34, 0.036);
      addMesh(root, vFin, camo, -1.04, 0.08, side * 0.32, Math.PI / 2 + (side > 0 ? -0.22 : 0.22), 0, 0);
      addMesh(root, new THREE.BoxGeometry(0.24, 0.06, 0.05), getMat('tu160White'), -1.26, 0.74, side * 0.44);
      addMesh(root, new THREE.BoxGeometry(0.14, 0.16, 0.06), getMat('uaFlagYellow'), -1.1, 0.42, side * 0.39);
    }
    return root;
  }

  if (id === 'f16am' || id === 'f16-cap') {
    // F-16AM Fighting Falcon
    const hullMat = getMat('f16Grey');
    const noseMat = getMat('f16NoseGrey');
    const fuse = new THREE.CylinderGeometry(0.22, 0.27, 2.25, 18);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.8, 1.06);
    addMesh(root, fuse, hullMat, -0.15, 0, 0);
    // Dorsal spine fairing + forward AN/APX-113 IFF bird-slicer blades + UHF blade antennas
    addMesh(root, new THREE.BoxGeometry(1.42, 0.09, 0.18), noseMat, -0.45, 0.21, 0);
    for (const bz of [-0.075, -0.025, 0.025, 0.075]) {
      addMesh(root, new THREE.BoxGeometry(0.08, 0.048, 0.012), getMat('blackCone'), 1.24, 0.14, bz);
    }
    addAircraftAntennas(-0.22, 0.27, -0.42, -0.21);

    // Lighter grey radome & nose pitot needle
    const nose = new THREE.ConeGeometry(0.22, 0.96, 20);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, noseMat, 1.42, -0.02, 0);
    addMesh(root, new THREE.CylinderGeometry(0.008, 0.014, 0.36, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 2.02, -0.02, 0);

    // Golden-tinted teardrop frameless bubble canopy + rear frame
    const canopy = new THREE.SphereGeometry(0.22, 18, 14);
    canopy.scale(2.45, 0.82, 0.66);
    addMesh(root, canopy, getMat('f16Canopy'), 0.78, 0.16, 0);
    addCanopyArch(0.62, 0.18, 0, 0.65, 0.145, 0.16, hullMat);

    // Signature ventral chin oval air intake + metallic shock lip + Sniper targeting pod on f16am
    const chin = new THREE.CylinderGeometry(0.16, 0.18, 0.76, 14);
    chin.rotateZ(-Math.PI / 2);
    chin.scale(1, 0.68, 1.15);
    addMesh(root, chin, hullMat, 0.56, -0.2, 0);
    addMesh(root, new THREE.BoxGeometry(0.04, 0.18, 0.3), getMat('silverMetal'), 0.93, -0.2, 0);
    addMesh(root, new THREE.BoxGeometry(0.06, 0.14, 0.25), getMat('blackCone'), 0.94, -0.2, 0);
    if (id === 'f16am') {
      addMesh(root, new THREE.CylinderGeometry(0.042, 0.042, 0.48, 10).rotateZ(-Math.PI / 2), getMat('uavEoTurret'), 0.66, -0.22, 0.22);
      addMesh(root, new THREE.SphereGeometry(0.04, 8, 8), getMat('uavEoLens'), 0.9, -0.22, 0.22);
    }

    for (const side of [-1, 1]) {
      const lerx = makeSweptWingGeo(0.84, 0.14, 0.22, 0.36, 0.032);
      if (side < 0) lerx.scale(1, 1, -1);
      addMesh(root, lerx, hullMat, 0.68, 0.01, side * 0.14);

      const wing = makeSweptWingGeo(1.06, 0.32, 1.46, 0.58, 0.04);
      if (side < 0) wing.scale(1, 1, -1);
      addMesh(root, wing, hullMat, 0.08, -0.02, side * 0.18);

      // Wingtip rail + AIM-9L Sidewinder w/ IR seeker dome & canards + nav light
      addMesh(root, new THREE.BoxGeometry(0.56, 0.05, 0.04), noseMat, -0.45, -0.02, side * 1.66);
      addDetailedPylonMissile(-0.35, -0.02, side * 1.72, -0.02, 0.76, 0.035, getMat('sapsanWhite'), getMat('irSeekerDark'), getMat('stealthGrey'), 'aim9');
      addWingDetailPod(side, -0.46, -0.02, 0.98, hullMat, -0.78, 1.66);

      // Underwing external fuel drop tank + tail strake
      const tank = new THREE.CylinderGeometry(0.095, 0.095, 1.02, 12);
      tank.rotateZ(-Math.PI / 2);
      addMesh(root, tank, noseMat, -0.05, -0.14, side * 0.56);
      const tankNose = new THREE.ConeGeometry(0.095, 0.28, 12);
      tankNose.rotateZ(-Math.PI / 2);
      addMesh(root, tankNose, noseMat, 0.58, -0.14, side * 0.56);

      addDetailedPylonMissile(
        -0.24,
        -0.12,
        side * 0.98,
        -0.02,
        0.78,
        0.048,
        id === 'f16am' ? getMat('stormShadowWing') : getMat('sapsanWhite'),
        id === 'f16am' ? getMat('brassMetal') : getMat('blackCone'),
        getMat('sapsanWhite'),
      );

      const h = makeSweptWingGeo(0.46, 0.18, 0.76, 0.28, 0.03);
      if (side < 0) h.scale(1, 1, -1);
      addMesh(root, h, hullMat, -1.15, -0.02, side * 0.18);
      // Ventral fins under aft fuselage
      addMesh(root, makeSweptWingGeo(0.36, 0.12, 0.16, 0.15, 0.018), hullMat, -1.04, -0.14, side * 0.14, -Math.PI * 0.65, 0, 0);
    }

    addJetNozzle(-1.42, -0.02, 0, 0.17, 0.36);
    const vFin = makeSweptWingGeo(0.76, 0.26, 0.82, 0.38, 0.042);
    addMesh(root, vFin, noseMat, -1.08, 0.1, 0, Math.PI / 2, 0, 0);
    // Tail brake parachute / ECM pod fairing at fin base
    addMesh(root, new THREE.CylinderGeometry(0.055, 0.075, 0.44, 10).rotateZ(-Math.PI / 2), hullMat, -1.38, 0.14, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.07, 0.06), getMat('uaFlagBlue'), -1.36, 0.72, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.07, 0.06), getMat('uaFlagYellow'), -1.36, 0.65, 0);
    return root;
  }

  if (id === 'su34') {
    // Su-34 Fullback ("Duckbill") Frontline Bomber: eggplant upper camo + light sky-blue belly, flattened duckbill radome,
    // wide side-by-side cockpit canopy, forward canard foreplanes, splitter intakes, long dorsal APU tailcone sting & tandem munitions
    const topM = getMat('su34Eggplant');
    const bellyM = getMat('su34BellyBlue');
    const fuse = new THREE.CylinderGeometry(0.25, 0.31, 2.32, 18);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.74, 1.18);
    addMesh(root, fuse, topM, -0.05, 0.03, 0);

    const belly = new THREE.CylinderGeometry(0.23, 0.29, 2.24, 16);
    belly.rotateZ(-Math.PI / 2);
    belly.scale(1, 0.42, 1.12);
    addMesh(root, belly, bellyM, -0.05, -0.08, 0);

    // Flattened chined "Duckbill" dark slate nose radome + Pitot needle
    const duckNose = new THREE.ConeGeometry(0.28, 1.14, 18);
    duckNose.rotateZ(-Math.PI / 2);
    duckNose.scale(1, 0.46, 1.24);
    addMesh(root, duckNose, getMat('stealthGrey'), 1.62, 0.0, 0);
    addMesh(root, new THREE.CylinderGeometry(0.01, 0.015, 0.34, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 2.28, 0.0, 0);

    // Side-by-side armored twin-seat canopy w/ center bow frame & Platan EO belly dome
    const canopy = new THREE.SphereGeometry(0.26, 18, 12);
    canopy.scale(1.98, 0.68, 0.94);
    addMesh(root, canopy, getMat('canopy'), 0.9, 0.21, 0);
    addMesh(root, new THREE.BoxGeometry(0.62, 0.03, 0.032), topM, 0.95, 0.33, 0);
    addCanopyArch(0.9, 0.22, 0, 0.7, 0.24, 0.17, topM, true);
    addMesh(root, new THREE.BoxGeometry(0.22, 0.07, 0.14), getMat('uavEoTurret'), 1.02, -0.16, 0);
    addMesh(root, new THREE.SphereGeometry(0.042, 8, 8), getMat('uavEoLens'), 1.1, -0.17, 0);
    addAircraftAntennas(-0.18, 0.26, 0.38, -0.19);

    // Signature long dorsal "stinger" tailcone boom (APU + rear radar)
    const sting = new THREE.CylinderGeometry(0.038, 0.13, 1.28, 14);
    sting.rotateZ(-Math.PI / 2);
    addMesh(root, sting, topM, -1.68, 0.04, 0);
    addMesh(root, new THREE.ConeGeometry(0.038, 0.16, 10).rotateZ(Math.PI / 2), getMat('stealthGrey'), -2.38, 0.04, 0);

    for (const side of [-1, 1]) {
      // Forward canard foreplanes & sweeping LERX strakes
      const canard = makeSweptWingGeo(0.42, 0.12, 0.42, 0.24, 0.026);
      if (side < 0) canard.scale(1, 1, -1);
      addMesh(root, canard, topM, 0.78, 0.06, side * 0.28);

      const lerx = makeSweptWingGeo(0.96, 0.18, 0.24, 0.42, 0.036);
      if (side < 0) lerx.scale(1, 1, -1);
      addMesh(root, lerx, topM, 0.56, 0.03, side * 0.22);

      // Wide rectangular AL-31FM underwing intakes + perforated auxiliary bleed vents
      addMesh(root, new THREE.BoxGeometry(0.76, 0.22, 0.24), bellyM, 0.22, -0.12, side * 0.3);
      addMesh(root, new THREE.BoxGeometry(0.05, 0.17, 0.2), getMat('blackCone'), 0.6, -0.12, side * 0.3);
      addMesh(root, new THREE.BoxGeometry(0.24, 0.02, 0.12), getMat('uavRadiatorPerf'), 0.24, -0.23, side * 0.3);

      const w = makeSweptWingGeo(1.18, 0.34, 1.56, 0.72, 0.042);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, topM, 0.08, 0.02, side * 0.24);
      // Wingtip Khibiny ECM pods + nav lights
      addMesh(root, new THREE.CylinderGeometry(0.042, 0.042, 0.76, 10).rotateZ(-Math.PI / 2), topM, -0.58, 0.02, side * 1.82);
      addWingDetailPod(side, -0.52, 0.02, 0.98, bellyM, -0.7, 1.86);

      // Underwing KAB glide bombs + Kh-31/R-77 missiles
      addDetailedPylonMissile(0.04, -0.12, side * 0.72, 0.0, 0.88, 0.062, getMat('kabBody'), getMat('stealthGrey'), getMat('stealthGrey'));
      addDetailedPylonMissile(-0.18, -0.12, side * 1.18, 0.0, 0.78, 0.044, getMat('r77Body'), getMat('blackCone'), getMat('stealthGrey'), 'r77');

      const nac = new THREE.CylinderGeometry(0.155, 0.175, 1.48, 16);
      nac.rotateZ(-Math.PI / 2);
      addMesh(root, nac, topM, -0.74, -0.02, side * 0.3);
      addJetNozzle(-1.54, -0.02, side * 0.3, 0.145, 0.32);

      const h = makeSweptWingGeo(0.5, 0.18, 0.86, 0.34, 0.032);
      if (side < 0) h.scale(1, 1, -1);
      addMesh(root, h, topM, -1.16, 0.0, side * 0.24);

      const vFin = makeSweptWingGeo(0.68, 0.24, 0.72, 0.34, 0.036);
      addMesh(root, vFin, topM, -1.08, 0.08, side * 0.34, Math.PI / 2 + (side > 0 ? -0.16 : 0.16), 0, 0);
      addMesh(root, new THREE.BoxGeometry(0.14, 0.14, 0.05), getMat('redCap'), -1.18, 0.44, side * 0.39);
    }
    return root;
  }

  if (id === 'su35-cap') {
    // Su-35S
    const camo = getMat('su35Camo');
    const fuse = new THREE.CylinderGeometry(0.22, 0.28, 2.25, 18);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.72, 1.04);
    addMesh(root, fuse, camo, -0.05, 0.02, 0);
    addMesh(root, new THREE.BoxGeometry(1.36, 0.11, 0.22), camo, -0.35, 0.2, 0);
    addMesh(root, new THREE.SphereGeometry(0.055, 12, 10), getMat('uavEoLens'), 1.15, 0.16, 0.04);
    addMesh(root, new THREE.CylinderGeometry(0.04, 0.085, 0.82, 12).rotateZ(-Math.PI / 2), camo, -1.44, 0.02, 0);
    addAircraftAntennas(-0.22, 0.27, 0.42, -0.18);

    const nose = new THREE.ConeGeometry(0.21, 1.02, 20);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('stealthGrey'), 1.54, -0.01, 0);
    addMesh(root, new THREE.CylinderGeometry(0.01, 0.015, 0.36, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 2.18, -0.01, 0);

    const canopy = new THREE.SphereGeometry(0.22, 18, 12);
    canopy.scale(2.35, 0.82, 0.66);
    addMesh(root, canopy, getMat('canopy'), 0.74, 0.17, 0);
    addCanopyArch(0.74, 0.19, 0, 0.78, 0.15, 0.16, camo);

    for (const side of [-1, 1]) {
      const lerx = makeSweptWingGeo(0.98, 0.16, 0.24, 0.44, 0.036);
      if (side < 0) lerx.scale(1, 1, -1);
      addMesh(root, lerx, camo, 0.68, 0.02, side * 0.15);

      // Undercut AL-41F1S intakes + dark compressor mouths + auxiliary louvers
      addMesh(root, new THREE.BoxGeometry(0.78, 0.22, 0.24), camo, 0.22, -0.14, side * 0.28);
      addMesh(root, new THREE.BoxGeometry(0.05, 0.17, 0.2), getMat('blackCone'), 0.61, -0.14, side * 0.28);
      addMesh(root, new THREE.BoxGeometry(0.24, 0.022, 0.12), getMat('uavRadiatorPerf'), 0.22, -0.25, side * 0.28);

      const w = makeSweptWingGeo(1.18, 0.32, 1.58, 0.7, 0.042);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, camo, 0.1, -0.01, side * 0.2);

      // Wingtip Khibiny-M ECM pods + nav lights + grid-finned R-77-1 underwing missiles
      const pod = new THREE.CylinderGeometry(0.042, 0.042, 0.78, 10);
      pod.rotateZ(-Math.PI / 2);
      addMesh(root, pod, camo, -0.56, -0.01, side * 1.78);
      addWingDetailPod(side, -0.52, -0.01, 0.96, camo, -0.68, 1.82);
      addDetailedPylonMissile(0.02, -0.11, side * 0.78, -0.01, 0.86, 0.048, getMat('r77Body'), getMat('blackCone'), getMat('stealthGrey'), 'r77');

      const nac = new THREE.CylinderGeometry(0.15, 0.17, 1.48, 16);
      nac.rotateZ(-Math.PI / 2);
      addMesh(root, nac, camo, -0.74, -0.04, side * 0.28);
      addJetNozzle(-1.54, -0.04, side * 0.28, 0.145, 0.32);

      const h = makeSweptWingGeo(0.5, 0.18, 0.86, 0.34, 0.032);
      if (side < 0) h.scale(1, 1, -1);
      addMesh(root, h, camo, -1.16, -0.01, side * 0.22);

      const vFin = makeSweptWingGeo(0.68, 0.24, 0.72, 0.34, 0.036);
      addMesh(root, vFin, camo, -1.08, 0.08, side * 0.32, Math.PI / 2 + (side > 0 ? -0.18 : 0.18), 0, 0);
      addMesh(root, new THREE.BoxGeometry(0.14, 0.14, 0.05), getMat('redCap'), -1.18, 0.44, side * 0.37);
    }
    return root;
  }

  if (id === 'mig31k' || id === 'mig31bm-cap') {
    // MiG-31K / MiG-31BM Foxhound
    const isK = id === 'mig31k';
    const bodyM = isK ? getMat('airframeGrey') : getMat('mig31Grey');
    const fuse = new THREE.BoxGeometry(2.58, 0.44, 0.64);
    addMesh(root, fuse, bodyM, -0.12, 0.02, 0);
    addMesh(root, new THREE.BoxGeometry(1.62, 0.11, 0.26), bodyM, -0.35, 0.26, 0);
    addMesh(root, new THREE.SphereGeometry(0.068, 12, 10), getMat('uavEoTurret'), 1.24, -0.18, 0);
    addMesh(root, new THREE.SphereGeometry(0.042, 8, 8), getMat('uavEoLens'), 1.29, -0.19, 0);
    addAircraftAntennas(-0.22, 0.32, 0.56, -0.22);

    const nose = new THREE.ConeGeometry(0.24, 1.08, 20);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, isK ? getMat('stealthGrey') : getMat('blackCone'), 1.66, -0.01, 0);
    addMesh(root, new THREE.CylinderGeometry(0.242, 0.242, 0.045, 18).rotateZ(-Math.PI / 2), getMat('silverMetal'), 1.12, -0.01, 0);
    addMesh(root, new THREE.CylinderGeometry(0.01, 0.016, 0.36, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 2.32, -0.01, 0);
    // Retractable refueling probe housing on port nose
    addMesh(root, new THREE.CylinderGeometry(0.016, 0.02, 0.32, 8).rotateZ(-Math.PI / 2), getMat('metalDark'), 1.38, 0.14, -0.14);

    // Tandem twin cockpits + dual arches + periscope frame
    const canopy = new THREE.SphereGeometry(0.21, 18, 12);
    canopy.scale(2.8, 0.76, 0.66);
    addMesh(root, canopy, getMat('canopy'), 0.82, 0.22, 0);
    addCanopyArch(0.98, 0.23, 0, 0.55, 0.15, 0.16, bodyM);
    addCanopyArch(0.62, 0.23, 0, 0.55, 0.15, 0.16, bodyM);
    addMesh(root, new THREE.BoxGeometry(0.38, 0.025, 0.18), getMat('blackCone'), 1.24, 0.22, 0);

    for (const side of [-1, 1]) {
      // Wide boxy variable-ramp side intakes + perforated bleed grills + boundary splitter
      addMesh(root, new THREE.BoxGeometry(1.18, 0.38, 0.24), bodyM, 0.34, 0.0, side * 0.42);
      addMesh(root, new THREE.BoxGeometry(0.06, 0.32, 0.2), getMat('blackCone'), 0.94, 0.0, side * 0.42);
      addMesh(root, new THREE.BoxGeometry(0.22, 0.38, 0.025), getMat('silverMetal'), 0.94, 0.0, side * 0.31);
      addMesh(root, new THREE.BoxGeometry(0.26, 0.12, 0.02), getMat('uavRadiatorPerf'), 0.28, 0.08, side * 0.54);

      const w = makeSweptWingGeo(1.02, 0.34, 1.38, 0.68, 0.042);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, bodyM, -0.08, 0.12, side * 0.34);
      addWingDetailPod(side, -0.58, 0.12, 0.96, bodyM, -0.78, 1.72);

      const h = makeSweptWingGeo(0.56, 0.2, 0.86, 0.38, 0.032);
      if (side < 0) h.scale(1, 1, -1);
      addMesh(root, h, bodyM, -1.24, -0.02, side * 0.24);

      const vFin = makeSweptWingGeo(0.76, 0.34, 0.82, 0.32, 0.04);
      addMesh(root, vFin, bodyM, -1.16, 0.16, side * 0.36, Math.PI / 2 + (side > 0 ? -0.14 : 0.14), 0, 0);
      addMesh(root, new THREE.BoxGeometry(0.32, 0.07, 0.05), getMat('blackCone'), -1.32, 0.94, side * 0.44);

      addJetNozzle(-1.5, -0.02, side * 0.2, 0.165, 0.36);

      if (!isK) {
        addDetailedPylonMissile(-0.08, 0.0, side * 0.82, 0.12, 0.92, 0.046, getMat('r77Body'), getMat('blackCone'), getMat('stealthGrey'), 'r77');
        // Semi-recessed centerline R-33/R-37M belly missiles
        addDetailedPylonMissile(-0.18, -0.24, side * 0.18, -0.18, 1.05, 0.052, getMat('kinzhalWhite'), getMat('stealthGrey'), getMat('stealthGrey'));
      }
    }

    if (isK) {
      // Heavy centerline BD-47-31K pylon + detailed Kh-47M2 Kinzhal aero-ballistic missile
      addDetailedPylonMissile(0.02, -0.3, 0, -0.18, 1.52, 0.115, getMat('kinzhalBody'), getMat('kinzhalWhite'), getMat('stealthGrey'));
    }
    return root;
  }

  if (id === 'tu160') {
    // Tu-160M "White Swan"
    const white = getMat('tu160White');
    const fuse = new THREE.CylinderGeometry(0.24, 0.3, 2.85, 20);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.68, 1.15);
    addMesh(root, fuse, white, -0.1, 0.02, 0);

    const nose = new THREE.ConeGeometry(0.24, 1.28, 20);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, white, 1.92, -0.01, 0);
    addMesh(root, new THREE.CylinderGeometry(0.012, 0.016, 0.32, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 2.62, -0.01, 0);
    addMesh(root, new THREE.BoxGeometry(0.26, 0.05, 0.06), getMat('metalDark'), 1.56, 0.11, 0);
    const canopy = new THREE.SphereGeometry(0.22, 18, 12);
    canopy.scale(2.1, 0.66, 0.82);
    addMesh(root, canopy, getMat('canopy'), 1.22, 0.16, 0);
    addCanopyArch(1.22, 0.18, 0, 0.62, 0.18, 0.14, white, true);
    // Dorsal SATCOM hump + flush bomb-bay seam strakes
    addMesh(root, new THREE.BoxGeometry(0.85, 0.08, 0.18), white, 0.25, 0.22, 0);
    addMesh(root, new THREE.BoxGeometry(1.2, 0.025, 0.24), getMat('metalDark'), 0.12, -0.2, 0);
    addAircraftAntennas(-0.22, 0.26, 0.72, -0.19);

    for (const side of [-1, 1]) {
      const chine = makeSweptWingGeo(1.15, 0.22, 0.3, 0.52, 0.04);
      if (side < 0) chine.scale(1, 1, -1);
      addMesh(root, chine, white, 0.72, 0.02, side * 0.2);

      // Wide underwing NK-32 nacelle trunks + splitter plate + bleed grille + paired Ti nozzles
      addMesh(root, new THREE.BoxGeometry(1.45, 0.24, 0.32), white, -0.45, -0.12, side * 0.46);
      addMesh(root, new THREE.BoxGeometry(0.06, 0.18, 0.26), getMat('blackCone'), 0.28, -0.12, side * 0.46);
      addMesh(root, new THREE.BoxGeometry(0.14, 0.22, 0.025), getMat('silverMetal'), 0.3, -0.12, side * 0.36);
      addMesh(root, new THREE.BoxGeometry(0.24, 0.024, 0.2), getMat('uavRadiatorPerf'), -0.18, -0.24, side * 0.46);
      addJetNozzle(-1.24, -0.12, side * 0.38, 0.092, 0.24);
      addJetNozzle(-1.24, -0.12, side * 0.54, 0.092, 0.24);

      const w = makeSweptWingGeo(0.95, 0.26, 2.28, 1.05, 0.044);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, white, 0.12, 0.02, side * 0.24);
      addWingDetailPod(side, -0.62, 0.02, 1.38, white, -1.04, 2.5);

      const ht = makeSweptWingGeo(0.5, 0.16, 0.88, 0.38, 0.03);
      if (side < 0) ht.scale(1, 1, -1);
      addMesh(root, ht, white, -1.48, 0.62, side * 0.04);
    }

    const vFin = makeSweptWingGeo(0.86, 0.26, 0.96, 0.48, 0.045);
    addMesh(root, vFin, white, -1.25, 0.1, 0, Math.PI / 2, 0, 0);
    // Tail ECM / warning radar cone
    addMesh(root, new THREE.CylinderGeometry(0.045, 0.07, 0.48, 10).rotateZ(-Math.PI / 2), getMat('stealthGrey'), -1.66, 0.06, 0);
    return root;
  }

  if (id === 'tu95') {
    // Tu-95MS Bear-H
    const silver = getMat('tu95Silver');
    const fuse = new THREE.CylinderGeometry(0.22, 0.26, 3.05, 20);
    fuse.rotateZ(-Math.PI / 2);
    addMesh(root, fuse, silver, -0.12, 0.02, 0);

    const noseGlass = new THREE.SphereGeometry(0.22, 18, 12);
    noseGlass.scale(1.65, 0.85, 0.85);
    addMesh(root, noseGlass, getMat('canopy'), 1.48, 0.04, 0);
    addMesh(root, new THREE.CylinderGeometry(0.014, 0.018, 0.38, 8).rotateZ(-Math.PI / 2), getMat('metalDark'), 1.88, 0.1, 0); // refueling probe
    addCanopyArch(1.18, 0.2, 0, 0.46, 0.17, 0.12, silver, true);
    const chinRadome = new THREE.SphereGeometry(0.15, 12, 10);
    chinRadome.scale(1.5, 0.65, 0.82);
    addMesh(root, chinRadome, getMat('tu160White'), 1.42, -0.11, 0);

    // Astro-dome + dorsal/ventral 23mm defensive barbettes + tail turret radome & twin barrels
    addMesh(root, new THREE.SphereGeometry(0.08, 10, 8), getMat('canopy'), 0.48, 0.25, 0);
    addMesh(root, new THREE.SphereGeometry(0.11, 12, 10), silver, -0.12, 0.26, 0);
    addMesh(root, new THREE.SphereGeometry(0.11, 12, 10), getMat('tu160White'), -1.66, 0.04, 0);
    addMesh(root, new THREE.CylinderGeometry(0.012, 0.014, 0.22, 6).rotateZ(-Math.PI / 2), getMat('metalDark'), -1.78, -0.02, 0.04);
    addMesh(root, new THREE.CylinderGeometry(0.012, 0.014, 0.22, 6).rotateZ(-Math.PI / 2), getMat('metalDark'), -1.78, -0.02, -0.04);
    addAircraftAntennas(0.15, 0.28, 0.28, -0.2);

    for (const side of [-1, 1]) {
      const w = makeSweptWingGeo(0.84, 0.24, 2.35, 1.32, 0.042);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, silver, 0.24, 0.08, side * 0.18);
      addWingDetailPod(side, -0.68, 0.08, 1.56, silver, -1.22, 2.52);

      const h = makeSweptWingGeo(0.46, 0.16, 0.86, 0.42, 0.03);
      if (side < 0) h.scale(1, 1, -1);
      addMesh(root, h, silver, -1.48, 0.06, side * 0.14);
    }

    const vFin = makeSweptWingGeo(0.76, 0.24, 0.86, 0.44, 0.042);
    addMesh(root, vFin, silver, -1.38, 0.1, 0, Math.PI / 2, 0, 0);

    for (const [px, pz] of [
      [0.34, -0.78],
      [-0.22, -1.48],
      [0.34, 0.78],
      [-0.22, 1.48],
    ]) {
      const pod = new THREE.CylinderGeometry(0.105, 0.12, 0.82, 14);
      pod.rotateZ(-Math.PI / 2);
      addMesh(root, pod, silver, px, 0.02, pz);
      // Perforated NK-12 chin oil-cooler scoop & titanium tail exhaust
      addMesh(root, new THREE.BoxGeometry(0.16, 0.06, 0.1), getMat('uavRadiatorPerf'), px + 0.12, -0.09, pz);
      addMesh(root, new THREE.CylinderGeometry(0.055, 0.07, 0.14, 10).rotateZ(-Math.PI / 2), getMat('samNozzleTi'), px - 0.44, 0.02, pz);

      const spinner = new THREE.ConeGeometry(0.085, 0.24, 14);
      spinner.rotateZ(-Math.PI / 2);
      addMesh(root, spinner, getMat('silverMetal'), px + 0.48, 0.02, pz);
      addMesh(root, new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12).rotateZ(-Math.PI / 2), getMat('blackCone'), px + 0.36, 0.02, pz);
      if (!isTopDown) {
        addMesh(root, new THREE.BoxGeometry(0.03, 0.7, 0.07), getMat('metalDark'), px + 0.36, 0.02, pz);
        addMesh(root, new THREE.BoxGeometry(0.03, 0.07, 0.7), getMat('metalDark'), px + 0.36, 0.02, pz);
      }
    }
    return root;
  }

  // Remaining Russian aircraft: Tu-22M3 (Backfire) & Su-57 (digital blue-grey camo)
  const isSu57 = id === 'su57-x69';
  const skinMat = isSu57 ? getMat('su57Camo') : getMat('airframeGrey');

  const fuse = new THREE.CylinderGeometry(0.22, 0.3, isSu57 ? 2.15 : 2.55, 18);
  fuse.rotateZ(-Math.PI / 2);
  fuse.scale(1, isSu57 ? 0.54 : 0.78, isSu57 ? 1.38 : 0.96);
  addMesh(root, fuse, skinMat, -0.15, 0, 0);

  const nose = new THREE.ConeGeometry(isSu57 ? 0.28 : 0.23, 1.08, 20);
  nose.rotateZ(-Math.PI / 2);
  nose.scale(1, isSu57 ? 0.54 : 0.8, isSu57 ? 1.24 : 0.96);
  addMesh(root, nose, isSu57 ? getMat('tu160White') : skinMat, isSu57 ? 1.38 : 1.56, -0.02, 0);
  addMesh(root, new THREE.CylinderGeometry(0.01, 0.015, 0.34, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), isSu57 ? 2.02 : 2.18, -0.02, 0);

  const canopy = new THREE.SphereGeometry(0.21, 18, 12);
  canopy.scale(2.55, 0.75, 0.66);
  addMesh(root, canopy, getMat('canopy'), isSu57 ? 0.72 : 0.94, 0.16, 0);
  addCanopyArch(isSu57 ? 0.72 : 0.94, 0.18, 0, 0.75, 0.145, 0.15, skinMat, !isSu57);
  addAircraftAntennas(-0.22, 0.26, 0.44, -0.18);

  if (isSu57) {
    // 101KS IRST optical glass ball & 101KS-O belly/dorsal DIRCM pods + aft radar sting
    addMesh(root, new THREE.SphereGeometry(0.054, 12, 10), getMat('uavEoLens'), 1.15, 0.15, 0.04);
    addMesh(root, new THREE.SphereGeometry(0.042, 10, 8), getMat('uavEoLens'), -0.82, 0.11, 0);
    addMesh(root, new THREE.BoxGeometry(0.88, 0.1, 0.2), skinMat, -0.95, 0.04, 0);
    addMesh(root, new THREE.ConeGeometry(0.08, 0.32, 10).rotateZ(Math.PI / 2), getMat('stealthGrey'), -1.52, 0.04, 0);
  } else {
    // Tu-22M3 refueling probe, dorsal spine fairing & twin-gun PRS-4 tail turret w/ dome
    addMesh(root, new THREE.BoxGeometry(1.56, 0.1, 0.24), skinMat, -0.25, 0.23, 0);
    addMesh(root, new THREE.CylinderGeometry(0.014, 0.018, 0.36, 8).rotateZ(-Math.PI / 2), getMat('metalDark'), 1.54, 0.12, 0);
    addMesh(root, new THREE.SphereGeometry(0.11, 12, 10), getMat('tu160White'), -1.58, 0.06, 0);
    addMesh(root, new THREE.CylinderGeometry(0.012, 0.015, 0.24, 6).rotateZ(-Math.PI / 2), getMat('metalDark'), -1.72, 0.02, 0.04);
    addMesh(root, new THREE.CylinderGeometry(0.012, 0.015, 0.24, 6).rotateZ(-Math.PI / 2), getMat('metalDark'), -1.72, 0.02, -0.04);
  }

  const wingSpan = isSu57 ? 1.66 : 1.88;
  const wingSweep = isSu57 ? 0.68 : 0.92;
  const wL = makeSweptWingGeo(isSu57 ? 1.08 : 0.92, 0.3, wingSpan, wingSweep, 0.044);
  addMesh(root, wL, skinMat, 0.1, -0.02, 0.2);
  const wR = makeSweptWingGeo(isSu57 ? 1.08 : 0.92, 0.3, wingSpan, wingSweep, 0.044);
  wR.scale(1, 1, -1);
  addMesh(root, wR, skinMat, 0.1, -0.02, -0.2);

  for (const side of [-1, 1]) {
    if (isSu57) {
      const levcon = makeSweptWingGeo(0.82, 0.18, 0.26, 0.38, 0.032);
      if (side < 0) levcon.scale(1, 1, -1);
      addMesh(root, levcon, skinMat, 0.68, 0.01, side * 0.18);
      // S-duct stealth intakes w/ recessed dark compressor mouths
      addMesh(root, new THREE.BoxGeometry(0.72, 0.18, 0.24), skinMat, 0.28, -0.1, side * 0.28);
      addMesh(root, new THREE.BoxGeometry(0.05, 0.14, 0.2), getMat('blackCone'), 0.64, -0.1, side * 0.28);
    }
    addWingDetailPod(side, -0.52, -0.02, 1.04, skinMat, -0.66, isSu57 ? 1.84 : 2.04);
  }

  for (const nz of [-0.26, 0.26]) {
    if (!isSu57) {
      addMesh(root, new THREE.BoxGeometry(0.92, 0.3, 0.22), skinMat, 0.38, 0.02, nz * 1.45);
      addMesh(root, new THREE.BoxGeometry(0.05, 0.24, 0.18), getMat('blackCone'), 0.84, 0.02, nz * 1.45);
      addMesh(root, new THREE.BoxGeometry(0.18, 0.3, 0.025), getMat('silverMetal'), 0.85, 0.02, nz * 1.15);
      addMesh(root, new THREE.BoxGeometry(0.22, 0.12, 0.02), getMat('uavRadiatorPerf'), 0.28, 0.06, nz * 1.85);
    }
    const nac = new THREE.CylinderGeometry(0.145, 0.165, 1.4, 16);
    nac.rotateZ(-Math.PI / 2);
    addMesh(root, nac, isSu57 ? getMat('stealthGrey') : skinMat, -0.78, -0.04, nz);
    addJetNozzle(-1.54, -0.04, nz, 0.142, 0.32);
  }

  for (const side of [-1, 1]) {
    const h = makeSweptWingGeo(0.48, 0.18, 0.84, 0.34, 0.032);
    if (side < 0) h.scale(1, 1, -1);
    addMesh(root, h, skinMat, -1.2, 0.0, side * 0.18);
  }

  if (isSu57) {
    for (const tz of [-0.34, 0.34]) {
      const vFin = makeSweptWingGeo(0.58, 0.2, 0.64, 0.32, 0.035);
      addMesh(root, vFin, skinMat, -1.16, 0.08, tz, Math.PI / 2 + (tz > 0 ? -0.34 : 0.34), 0, 0);
      addMesh(root, new THREE.BoxGeometry(0.14, 0.14, 0.05), getMat('redCap'), -1.22, 0.42, tz * 1.18);
    }
    // Underwing Kh-69 stealth cruise missiles
    for (const pz of [-0.74, 0.74]) {
      addDetailedPylonMissile(0.0, -0.14, pz, -0.02, 0.94, 0.06, getMat('kh69Grey'), getMat('stealthGrey'), getMat('stealthGrey'));
    }
  } else {
    // Tu-22M3 tall swept vertical fin + twin detailed underwing red-nosed Kh-22 missiles
    const vFin = makeSweptWingGeo(0.76, 0.24, 0.84, 0.4, 0.042);
    addMesh(root, vFin, skinMat, -1.24, 0.1, 0, Math.PI / 2, 0, 0);
    for (const pz of [-0.72, 0.72]) {
      addDetailedPylonMissile(-0.02, -0.12, pz, -0.02, 0.96, 0.068, getMat('kh22Body'), getMat('redCap'), getMat('kinzhalWhite'));
    }
  }

  return root;
}

/**
 * Builds high-detail top-down/profile 3D SAM interceptor missile meshes for Patriot,
 * S-300/S-400, IRIS-T SLM, NASAMS AMRAAM, Buk-M3, Tor-M2, and Pantsir-S1 57E6.
 * Oriented nose +X, exhaust nozzle -X.
 */
export function buildSamInterceptor3DGroup(airDefenseId?: AirDefenseId): THREE.Group {
  const family = getSamInterceptorFamily(airDefenseId);
  const root = new THREE.Group();
  const bodyMat = getMat(`samBody_${family}`);
  const noseDark = getMat('blackCone');
  const finMat = getMat('silverMetal');
  const finDark = getMat('samDartSlate');
  const nozzleMat = getMat('samNozzleTi');
  const tipSilver = getMat('silverMetal');

  // Helper to attach cruciform (+Z, -Z, +Y, -Y) clipped delta/trapezoidal fins
  const addCruciformFins = (
    rootChord: number,
    tipChord: number,
    span: number,
    sweep: number,
    xPos: number,
    radiusOffset: number,
    matChoice: THREE.Material,
    thickness = 0.03,
  ) => {
    for (const side of [-1, 1]) {
      const hFin = makeSweptWingGeo(rootChord, tipChord, span, sweep, thickness);
      if (side < 0) hFin.scale(1, 1, -1);
      addMesh(root, hFin, matChoice, xPos, 0, side * radiusOffset);

      const vFin = makeSweptWingGeo(rootChord, tipChord, span, sweep, thickness);
      addMesh(root, vFin, matChoice, xPos, side * radiusOffset, 0, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0);
    }
  };

  if (family === 'pantsir') {
    // 57E6M Two-Stage Hypervelocity Missile (wide white booster + stepped collar + dark biconic dart)
    const booster = new THREE.CylinderGeometry(0.145, 0.145, 1.05, 18);
    booster.rotateZ(-Math.PI / 2);
    addMesh(root, booster, bodyMat, -0.78, 0, 0);

    const stepCone = new THREE.CylinderGeometry(0.088, 0.145, 0.22, 18);
    stepCone.rotateZ(-Math.PI / 2);
    addMesh(root, stepCone, nozzleMat, -0.15, 0, 0);

    const dart = new THREE.CylinderGeometry(0.088, 0.088, 1.24, 16);
    dart.rotateZ(-Math.PI / 2);
    addMesh(root, dart, finDark, 0.58, 0, 0);

    const dartNose = new THREE.ConeGeometry(0.088, 0.5, 16);
    dartNose.rotateZ(-Math.PI / 2);
    addMesh(root, dartNose, tipSilver, 1.45, 0, 0);

    const noz = new THREE.CylinderGeometry(0.11, 0.138, 0.2, 16);
    noz.rotateZ(-Math.PI / 2);
    addMesh(root, noz, nozzleMat, -1.4, 0, 0);

    addCruciformFins(0.32, 0.14, 0.22, 0.12, -1.12, 0.13, finMat, 0.026);
    addCruciformFins(0.24, 0.08, 0.16, 0.1, 0.28, 0.08, finDark, 0.022);
    return root;
  }

  const isHeavySam = family === 's300';
  const isPatriot = family === 'patriot' || family === 'default';
  const isIris = family === 'iris-t';
  const isBuk = family === 'buk';
  const isTor = family === 'tor';

  const bodyRadius = isHeavySam ? 0.175 : isBuk ? 0.155 : isPatriot ? 0.142 : 0.13;
  const bodyLen = isHeavySam ? 2.48 : isTor ? 1.98 : 2.28;
  const noseLen = isIris ? 0.34 : isHeavySam ? 0.58 : 0.62;

  const fuse = new THREE.CylinderGeometry(bodyRadius, bodyRadius, bodyLen, 20);
  fuse.rotateZ(-Math.PI / 2);
  addMesh(root, fuse, bodyMat, -0.12, 0, 0);

  // Nose radome / IR seeker dome
  const bodyFrontX = -0.12 + bodyLen * 0.5;
  if (isIris) {
    const collar = new THREE.CylinderGeometry(bodyRadius * 0.96, bodyRadius, 0.18, 18);
    collar.rotateZ(-Math.PI / 2);
    addMesh(root, collar, finDark, bodyFrontX + 0.09, 0, 0);
    const dome = new THREE.SphereGeometry(bodyRadius * 0.95, 18, 14);
    dome.scale(1.65, 1, 1);
    addMesh(root, dome, getMat('irSeekerDark'), bodyFrontX + 0.18, 0, 0);
  } else {
    const noseMat = isPatriot || isTor ? noseDark : isHeavySam ? finDark : getMat('stealthGrey');
    const nose = new THREE.ConeGeometry(bodyRadius, noseLen, 20);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, noseMat, bodyFrontX + noseLen * 0.5, 0, 0);

    // Metallic pitot / fuse cap at very tip
    const tip = new THREE.ConeGeometry(bodyRadius * 0.24, 0.13, 12);
    tip.rotateZ(-Math.PI / 2);
    addMesh(root, tip, tipSilver, bodyFrontX + noseLen + 0.03, 0, 0);
  }

  // Stepped titanium rocket nozzle + aft boat-tail collar
  const bodyRearX = -0.12 - bodyLen * 0.5;
  const boatTail = new THREE.CylinderGeometry(bodyRadius, bodyRadius * 0.84, 0.16, 18);
  boatTail.rotateZ(-Math.PI / 2);
  addMesh(root, boatTail, nozzleMat, bodyRearX - 0.08, 0, 0);

  const nozzleBell = new THREE.CylinderGeometry(bodyRadius * 0.66, bodyRadius * 0.88, 0.18, 18);
  nozzleBell.rotateZ(-Math.PI / 2);
  addMesh(root, nozzleBell, getMat('metalDark'), bodyRearX - 0.24, 0, 0);

  // Cruciform wings & control fins authentic to each SAM class
  if (isPatriot) {
    // 4 cropped delta tail stabilizer fins + small mid guidance strake collars
    addCruciformFins(0.46, 0.16, 0.29, 0.2, bodyRearX + 0.25, bodyRadius * 0.92, finMat, 0.028);
  } else if (isHeavySam) {
    // 48N6 / 40N6 large clipped delta tail fins
    addCruciformFins(0.54, 0.22, 0.34, 0.22, bodyRearX + 0.3, bodyRadius * 0.92, finMat, 0.032);
  } else if (isIris) {
    // Signature long low-aspect cruciform strake wings + rear control fins
    addCruciformFins(1.22, 0.44, 0.26, 0.52, -0.05, bodyRadius * 0.9, finMat, 0.024);
    addCruciformFins(0.28, 0.1, 0.24, 0.12, bodyRearX + 0.18, bodyRadius * 0.9, finDark, 0.024);
  } else if (isBuk) {
    // 9M317M long swept mid-body delta wings + rear steering fins
    addCruciformFins(0.95, 0.28, 0.3, 0.42, 0.06, bodyRadius * 0.9, finMat, 0.026);
    addCruciformFins(0.3, 0.14, 0.25, 0.1, bodyRearX + 0.2, bodyRadius * 0.9, finMat, 0.026);
  } else if (isTor) {
    // Nose canards + aft cruciform wings
    addCruciformFins(0.22, 0.09, 0.2, 0.1, bodyFrontX - 0.16, bodyRadius * 0.9, finDark, 0.022);
    addCruciformFins(0.44, 0.16, 0.28, 0.2, bodyRearX + 0.26, bodyRadius * 0.9, finMat, 0.026);
  } else {
    // NASAMS AMRAAM double-cruciform delta fins
    addCruciformFins(0.38, 0.12, 0.28, 0.2, 0.05, bodyRadius * 0.92, finMat, 0.024);
    addCruciformFins(0.42, 0.14, 0.32, 0.2, bodyRearX + 0.22, bodyRadius * 0.92, finMat, 0.025);
  }

  return root;
}
