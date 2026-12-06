import * as THREE from 'three';
import type { RussianAircraftId } from '../data/airfields';
import type { MunitionId } from '../data/munitions';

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
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 32; i < 256; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }
  su57CamoTex = makeColorTexture(c);
  su57CamoTex.wrapS = THREE.RepeatWrapping;
  su57CamoTex.wrapT = THREE.RepeatWrapping;
  return su57CamoTex;
}

// Procedural sand-ochre / olive-green / charcoal splinter camo for Su-35S (matching Су-35.jpg)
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
  su35CamoTex = makeColorTexture(c);
  su35CamoTex.wrapS = THREE.RepeatWrapping;
  su35CamoTex.wrapT = THREE.RepeatWrapping;
  return su35CamoTex;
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
  ctx.fillStyle = '#cbd2da';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(71, 85, 105, 0.34)';
  ctx.lineWidth = 1.5;
  for (const sx of [75, 190, 320, 415]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }

  // Crisp "069" flank tactical numbers & rivet dots
  ctx.fillStyle = '#1e242b';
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
  ctx.fillStyle = '#d4dbe3';
  ctx.fillRect(0, 0, 512, 256);

  // Darker rear cowling ring & forward payload hatch contour
  ctx.fillStyle = '#5c646e';
  ctx.fillRect(0, 0, 48, 256);
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
  ctx.lineWidth = 1.8;
  for (const sx of [52, 175, 285, 395]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.fillRect(290, 96, 115, 64);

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
  switch (name) {
    case 'iskanderBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getIskanderBodyTexture(), roughness: 0.64, metalness: 0.24 }));
    case 'oliveDark':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x39432d, roughness: 0.66, metalness: 0.25 }));
    case 'oliveLight':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x5d694b, roughness: 0.58, metalness: 0.22 }));
    case 'blackCone':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x191c20, roughness: 0.44, metalness: 0.28 }));
    case 'metalDark':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.36, metalness: 0.82 }));
    case 'silverMetal':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xc2ccd6, roughness: 0.26, metalness: 0.88 }));
    case 'brassMetal':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xc8a45c, roughness: 0.3, metalness: 0.84 }));
    case 'shahedWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.46, metalness: 0.14 }));
    case 'shahedBlue':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x23318b, roughness: 0.42, metalness: 0.18 }));
    case 'carbonBlack':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.52, metalness: 0.28 }));
    case 'stealthGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x7c8691, roughness: 0.48, metalness: 0.32 }));
    case 'kh69Grey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x525a64, roughness: 0.54, metalness: 0.28 }));
    case 'glassSeeker':
      return mat(name, () => new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.08, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.72 }));
    case 'irSeekerDark':
      return mat(name, () => new THREE.MeshPhysicalMaterial({ color: 0x141b24, roughness: 0.06, metalness: 0.35, clearcoat: 1.0 }));
    case 'redCap':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xc82828, roughness: 0.42, metalness: 0.22 }));
    case 'crimsonNose':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x8b2323, roughness: 0.4, metalness: 0.25 }));
    case 'kalibrGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xbec8d2, roughness: 0.38, metalness: 0.35 }));
    case 'kinzhalWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.25 }));
    case 'canopy':
      return mat(name, () => new THREE.MeshPhysicalMaterial({ color: 0x1e293b, emissive: 0x451a03, emissiveIntensity: 0.22, roughness: 0.08, metalness: 0.72, clearcoat: 1.0 }));
    case 'f16Canopy':
      return mat(name, () => new THREE.MeshPhysicalMaterial({ color: 0x3b3520, emissive: 0x854d0e, emissiveIntensity: 0.26, roughness: 0.06, metalness: 0.78, clearcoat: 1.0 }));
    case 'su57Camo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getSu57CamoTexture(), roughness: 0.46, metalness: 0.34 }));
    case 'su24Camo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getSu24CamoTexture(), roughness: 0.44, metalness: 0.3 }));
    case 'mig29UaCamo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getMig29UaCamoTexture(), roughness: 0.42, metalness: 0.28 }));
    case 'mirageCamo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getMirageCamoTexture(), roughness: 0.45, metalness: 0.3 }));
    case 'mi8Camo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getMi8CamoTexture(), roughness: 0.56, metalness: 0.22 }));
    case 'f16Grey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x626b76, roughness: 0.38, metalness: 0.46 }));
    case 'f16NoseGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x7e8792, roughness: 0.4, metalness: 0.38 }));
    case 'airframeGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x6e7b8a, roughness: 0.44, metalness: 0.42 }));
    case 'tu95Silver':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xaab4be, roughness: 0.32, metalness: 0.75 }));
    case 'tu160White':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.34, metalness: 0.22 }));
    case 'heliOlive':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x3b4436, roughness: 0.58, metalness: 0.26 }));
    case 'mi8BellyBlue':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45, metalness: 0.2 }));
    case 'uaFlagBlue':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.15 }));
    case 'uaFlagYellow':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.15 }));
    case 'neptuneBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getNeptuneBodyTexture(), roughness: 0.36, metalness: 0.16 }));
    case 'neptuneNose':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.44, metalness: 0.22 }));
    case 'pekloBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getPekloBodyTexture(), roughness: 0.38, metalness: 0.18 }));
    case 'pekloLightGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.38, metalness: 0.18 }));
    case 'palyanytsyaSlate':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x434951, roughness: 0.48, metalness: 0.28 }));
    case 'palyanytsyaWing':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.46, metalness: 0.24 }));
    case 'palyanytsyaNose':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x8f97a1, roughness: 0.42, metalness: 0.26 }));
    case 'flamingoBlack':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.46, metalness: 0.32 }));
    case 'boberGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.44, metalness: 0.18 }));
    case 'lyutyiBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getLyutyiBodyTexture(), roughness: 0.4, metalness: 0.16 }));
    case 'lyutyiWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xd8dfe7, roughness: 0.42, metalness: 0.14 }));
    case 'sapsanBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getSapsanBodyTexture(), roughness: 0.34, metalness: 0.18 }));
    case 'sapsanWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.34, metalness: 0.18 }));
    case 'stormShadowBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getStormShadowTexture(), roughness: 0.44, metalness: 0.3 }));
    case 'stormShadowWing':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x7a838f, roughness: 0.44, metalness: 0.3 }));
    case 'aasmBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAasmHammerTexture(), roughness: 0.54, metalness: 0.22 }));
    case 'aasmOlive':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x5e6f52, roughness: 0.54, metalness: 0.22 }));
    case 'meteorBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getMeteorBodyTexture(), roughness: 0.36, metalness: 0.2 }));
    case 'meteorWhite':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xeaf0f6, roughness: 0.34, metalness: 0.16 }));
    case 'aim9Body':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getAim9BodyTexture(), roughness: 0.34, metalness: 0.22 }));
    case 'aim9Olive':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x676b56, roughness: 0.42, metalness: 0.32 }));
    case 'su35Camo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getSu35CamoTexture(), roughness: 0.48, metalness: 0.28 }));
    case 'mi28Camo':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getMi28CamoTexture(), roughness: 0.56, metalness: 0.22 }));
    case 'mastRadarSand':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xd0c27d, roughness: 0.46, metalness: 0.18 }));
    case 'ka52Hull':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x2c3237, roughness: 0.54, metalness: 0.28 }));
    case 'mig31Grey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x8d97a2, roughness: 0.42, metalness: 0.38 }));
    case 'kh101Body':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getKh101BodyTexture(), roughness: 0.38, metalness: 0.22 }));
    case 'kinzhalBody':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getKinzhalBodyTexture(), roughness: 0.36, metalness: 0.25 }));
    case 'kh22Body':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getKh22BodyTexture(), roughness: 0.38, metalness: 0.18 }));
    case 'kh69LightGrey':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0xa6aeb7, roughness: 0.44, metalness: 0.22 }));
    case 'r77Body':
      return mat(name, () => new THREE.MeshStandardMaterial({ map: getR77BodyTexture(), roughness: 0.38, metalness: 0.42 }));
    case 'tireRubber':
      return mat(name, () => new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.88, metalness: 0.05 }));
    default:
      return mat('defaultGrey', () => new THREE.MeshStandardMaterial({ color: 0x808a94, roughness: 0.5, metalness: 0.3 }));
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
    const bodyMat = isJet ? getMat('carbonBlack') : getMat('shahedWhite');
    const wingMat = isJet ? getMat('carbonBlack') : getMat('shahedWhite');

    // Delta wings (+Z and -Z)
    const wingL = makeDeltaWingGeo(1.38, 1.55, 0.56, 0.055);
    addMesh(root, wingL, wingMat, -0.1, -0.025, 0);
    const wingR = makeDeltaWingGeo(1.38, 1.55, 0.56, 0.055);
    wingR.scale(1, 1, -1);
    addMesh(root, wingR, wingMat, -0.1, -0.025, 0);

    // Blended central fuselage spine
    const fusePts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 1.85),
      new THREE.Vector2(0.16, 1.55),
      new THREE.Vector2(0.24, 1.05),
      new THREE.Vector2(0.25, -0.6),
      new THREE.Vector2(0.21, -1.45),
      new THREE.Vector2(0.14, -1.65),
    ];
    const fuseGeo = new THREE.LatheGeometry(fusePts, 20);
    fuseGeo.rotateZ(-Math.PI / 2);
    fuseGeo.scale(1, 0.78, 1);
    addMesh(root, fuseGeo, bodyMat, 0, 0.02, 0);

    if (isJet) {
      // Weathered pale-silver nose tip + silver rear turbojet housing (matching jet Shahed-238 photo)
      const noseGeo = new THREE.SphereGeometry(0.165, 16, 12);
      noseGeo.scale(1.65, 0.85, 0.92);
      addMesh(root, noseGeo, getMat('silverMetal'), 1.56, 0.02, 0);

      // Dorsal intake scoop
      addMesh(root, new THREE.BoxGeometry(0.62, 0.14, 0.2), getMat('metalDark'), -0.45, 0.21, 0);

      // Brushed silver rear turbojet cowling & dark exhaust nozzle
      const jetCowling = new THREE.CylinderGeometry(0.18, 0.22, 0.56, 18);
      jetCowling.rotateZ(-Math.PI / 2);
      addMesh(root, jetCowling, getMat('silverMetal'), -1.56, 0.02, 0);
      const exhaust = new THREE.CylinderGeometry(0.13, 0.16, 0.18, 16);
      exhaust.rotateZ(-Math.PI / 2);
      addMesh(root, exhaust, getMat('metalDark'), -1.86, 0.02, 0);
    } else {
      // Signature blue circumferential band behind Shahed-136 nose
      const blueRing = new THREE.CylinderGeometry(0.225, 0.238, 0.14, 20);
      blueRing.rotateZ(-Math.PI / 2);
      blueRing.scale(1, 0.8, 1);
      addMesh(root, blueRing, getMat('shahedBlue'), 1.18, 0.02, 0);

      // Rear piston exhaust stubs & 2-blade wooden/dark composite pusher propeller
      const hub = new THREE.CylinderGeometry(0.08, 0.1, 0.16, 12);
      hub.rotateZ(-Math.PI / 2);
      addMesh(root, hub, getMat('metalDark'), -1.72, 0.02, 0);
      const blade = new THREE.BoxGeometry(0.04, 0.92, 0.1);
      addMesh(root, blade, getMat('metalDark'), -1.82, 0.02, 0, 0.35, 0, 0);
    }

    // Cropped wingtip vertical stabilizer endplates
    const tipFinShape = new THREE.Shape();
    tipFinShape.moveTo(0.28, -0.18);
    tipFinShape.lineTo(-0.36, -0.18);
    tipFinShape.lineTo(-0.46, 0.42);
    tipFinShape.lineTo(-0.08, 0.42);
    tipFinShape.closePath();
    const tipGeo = new THREE.ExtrudeGeometry(tipFinShape, { depth: 0.032, bevelEnabled: false });
    tipGeo.translate(0, 0, -0.016);
    addMesh(root, tipGeo, wingMat, -1.16, 0.02, 1.54);
    addMesh(root, tipGeo, wingMat, -1.16, 0.02, -1.54);
    return root;
  }

  if (id === 'geran-5') {
    // Geran-5 (Karrar-derived jet drone, matching NV infographic: matte carbon-black cylindrical fuselage, pointed ogive nose, long straight mid-wings 5.5m, twin-fin H-tail, silver-white dorsal pod on rear tail, and underslung Telefly turbojet)
    const r = 0.19;
    const blackMat = getMat('carbonBlack');
    const darkMat = getMat('metalDark');
    const silverMat = getMat('silverMetal');
    const lightPodMat = getMat('sapsanWhite');

    // Cylindrical carbon-black main body
    const bodyCyl = new THREE.CylinderGeometry(r, r, 2.25, 24);
    bodyCyl.rotateZ(-Math.PI / 2);
    addMesh(root, bodyCyl, blackMat, -0.22, 0.02, 0);

    // Subtle fuselage panel rings along the cylinder
    for (const rx of [-0.95, -0.35, 0.28, 0.78]) {
      const ring = new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.022, 22);
      ring.rotateZ(-Math.PI / 2);
      addMesh(root, ring, darkMat, rx, 0.02, 0);
    }

    // Smooth pointed ogive nosecone
    const nosePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * 0.86;
      const rad = r * Math.pow(1 - t, 0.68);
      nosePts.push(new THREE.Vector2(Math.max(0.012, rad), y));
    }
    const noseGeo = new THREE.LatheGeometry(nosePts, 24);
    noseGeo.rotateZ(-Math.PI / 2);
    addMesh(root, noseGeo, blackMat, 0.90, 0.02, 0);

    // Tail cap fairing behind horizontal stabilizer
    const tailCap = new THREE.SphereGeometry(r * 0.98, 18, 12);
    tailCap.scale(1.45, 0.95, 0.96);
    addMesh(root, tailCap, blackMat, -1.34, 0.02, 0);

    // Long straight/slightly-swept mid-mounted wings (5.5 m span vs 6 m fuselage)
    const wingL = makeSweptWingGeo(0.36, 0.25, 1.52, 0.06, 0.036);
    addMesh(root, wingL, blackMat, 0.12, 0.02, 0.14);
    const wingR = makeSweptWingGeo(0.36, 0.25, 1.52, 0.06, 0.036);
    wingR.scale(1, 1, -1);
    addMesh(root, wingR, blackMat, 0.12, 0.02, -0.14);

    // Short horizontal tailplane at rear
    const hTailL = makeSweptWingGeo(0.24, 0.17, 0.36, 0.03, 0.028);
    addMesh(root, hTailL, blackMat, -1.24, 0.02, 0.12);
    const hTailR = makeSweptWingGeo(0.24, 0.17, 0.36, 0.03, 0.028);
    hTailR.scale(1, 1, -1);
    addMesh(root, hTailR, blackMat, -1.24, 0.02, -0.12);

    // Twin vertical rectangular/trapezoidal endplate tail fins at tailplane tips
    const endFinShape = new THREE.Shape();
    endFinShape.moveTo(0.14, -0.12);
    endFinShape.lineTo(-0.18, -0.12);
    endFinShape.lineTo(-0.22, 0.36);
    endFinShape.lineTo(0.06, 0.36);
    endFinShape.closePath();
    const endFinGeo = new THREE.ExtrudeGeometry(endFinShape, { depth: 0.028, bevelEnabled: false });
    endFinGeo.translate(0, 0, -0.014);
    addMesh(root, endFinGeo, blackMat, -1.28, 0.02, 0.47);
    addMesh(root, endFinGeo, blackMat, -1.28, 0.02, -0.47);

    // Signature light silver/off-white dorsal pod atop the rear tail (from Karrar/Geran-5 photo)
    const dorsalPod = new THREE.CylinderGeometry(0.115, 0.115, 0.44, 16);
    dorsalPod.rotateZ(-Math.PI / 2);
    addMesh(root, dorsalPod, lightPodMat, -1.04, 0.25, 0);
    const dorsalNose = new THREE.SphereGeometry(0.115, 14, 10);
    addMesh(root, dorsalNose, silverMat, -0.82, 0.25, 0);
    addMesh(root, new THREE.BoxGeometry(0.12, 0.09, 0.22), silverMat, -1.2, 0.24, 0);

    // Underslung Telefly turbojet pod & brushed metallic exhaust pipe under rear fuselage
    const bellyPod = new THREE.CylinderGeometry(0.125, 0.145, 0.62, 18);
    bellyPod.rotateZ(-Math.PI / 2);
    addMesh(root, bellyPod, lightPodMat, -1.04, -0.16, 0);
    const bellyLip = new THREE.CylinderGeometry(0.11, 0.125, 0.12, 16);
    bellyLip.rotateZ(-Math.PI / 2);
    addMesh(root, bellyLip, darkMat, -0.7, -0.16, 0);
    const jetPipe = new THREE.CylinderGeometry(0.095, 0.115, 0.34, 16);
    jetPipe.rotateZ(-Math.PI / 2);
    addMesh(root, jetPipe, silverMat, -1.48, -0.16, 0);
    const jetCore = new THREE.CylinderGeometry(0.072, 0.08, 0.08, 14);
    jetCore.rotateZ(-Math.PI / 2);
    addMesh(root, jetCore, darkMat, -1.66, -0.16, 0);
    return root;
  }

  if (id === 'kh69') {
    // Kh-69 Stealth Cruise Missile (matching Ракета для су-57.jpg: matte light tactical grey square fuselage, smooth rounded radome nose, orange-red circular dorsal sensor port & black vent, short cropped wings & compact tail fins)
    const bodyM = getMat('kh69LightGrey');
    const hullGeo = new THREE.BoxGeometry(2.65, 0.34, 0.36);
    addMesh(root, hullGeo, bodyM, -0.08, 0, 0);

    // Smooth rounded light-grey radome nose
    const nose = new THREE.SphereGeometry(0.21, 18, 14);
    nose.scale(1.85, 0.82, 0.86);
    addMesh(root, nose, bodyM, 1.36, 0, 0);

    // Signature red circular dorsal port + black rectangular intake/sensor vent + lugs
    const redPort = new THREE.CylinderGeometry(0.068, 0.068, 0.035, 16);
    addMesh(root, redPort, getMat('redCap'), 0.42, 0.18, -0.04);
    addMesh(root, new THREE.BoxGeometry(0.18, 0.04, 0.12), getMat('blackCone'), 0.18, 0.175, 0);
    for (const lx of [-0.08, -0.44]) {
      addMesh(root, new THREE.BoxGeometry(0.05, 0.07, 0.04), getMat('metalDark'), lx, 0.2, 0);
    }

    // Short cropped mid-wings
    const wL = makeSweptWingGeo(0.36, 0.22, 0.92, 0.26, 0.03);
    addMesh(root, wL, bodyM, -0.1, 0.06, 0.16);
    const wR = makeSweptWingGeo(0.36, 0.22, 0.92, 0.26, 0.03);
    wR.scale(1, 1, -1);
    addMesh(root, wR, bodyM, -0.1, 0.06, -0.16);

    // 4 compact rear fins + aft nozzle shroud
    const tf = makeSweptWingGeo(0.28, 0.16, 0.36, 0.16, 0.026);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, tf, bodyM, -1.26, 0, 0, rx, 0, 0);
    }
    const tail = new THREE.CylinderGeometry(0.13, 0.17, 0.26, 10);
    tail.rotateZ(-Math.PI / 2);
    addMesh(root, tail, getMat('metalDark'), -1.5, 0, 0);
    return root;
  }

  if (id === 'kh101' || id === 'banderol') {
    // Kh-101 / Banderol (matching Х-101 photo: satin silver-white hull with twin dark bands, swept white wings, underslung jet pod)
    const bodyMat = id === 'kh101' ? getMat('kh101Body') : getMat('kalibrGrey');
    const wingMat = id === 'kh101' ? getMat('kinzhalWhite') : getMat('kalibrGrey');
    const noseGeo = new THREE.ConeGeometry(0.21, 0.76, 14);
    noseGeo.rotateZ(-Math.PI / 2);
    noseGeo.scale(1, 0.84, 1.05);
    addMesh(root, noseGeo, wingMat, 1.56, 0, 0);

    const mid = new THREE.CylinderGeometry(0.21, 0.21, 2.58, 16);
    mid.rotateZ(-Math.PI / 2);
    mid.rotateX(0.45);
    mid.scale(1, 0.86, 1.04);
    addMesh(root, mid, bodyMat, -0.05, 0, 0);

    const wSpan = id === 'kh101' ? 1.58 : 1.05;
    const wL = makeSweptWingGeo(0.28, 0.12, wSpan, 0.42, 0.03);
    addMesh(root, wL, wingMat, 0.08, -0.06, 0.14);
    const wR = makeSweptWingGeo(0.28, 0.12, wSpan, 0.42, 0.03);
    wR.scale(1, 1, -1);
    addMesh(root, wR, wingMat, 0.08, -0.06, -0.14);

    // Rear horizontal + vertical stabilizers
    const tf = makeSweptWingGeo(0.24, 0.11, 0.44, 0.2, 0.025);
    addMesh(root, tf, wingMat, -1.16, 0.02, 0.1);
    const tfR = makeSweptWingGeo(0.24, 0.11, 0.44, 0.2, 0.025);
    tfR.scale(1, 1, -1);
    addMesh(root, tfR, wingMat, -1.16, 0.02, -0.1);
    addMesh(root, tf, wingMat, -1.16, 0.1, 0, Math.PI / 2, 0, 0);

    // Signature drop-down cylindrical turbofan nacelle
    const pod = new THREE.CylinderGeometry(0.095, 0.095, 0.48, 14);
    pod.rotateZ(-Math.PI / 2);
    addMesh(root, pod, getMat('metalDark'), -1.04, -0.25, 0);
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

    const cyl = new THREE.CylinderGeometry(r, r, isKinzhal ? 2.45 : 2.5, 22);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.45);
    addMesh(root, cyl, bodyM, -0.15, 0, 0);

    const cone = new THREE.ConeGeometry(r, isKinzhal ? 1.18 : 0.72, 22);
    cone.rotateZ(-Math.PI / 2);
    addMesh(root, cone, noseM, isKinzhal ? 1.62 : 1.46, 0, 0);
    if (isKinzhal) {
      const tip = new THREE.ConeGeometry(0.11, 0.36, 18);
      tip.rotateZ(-Math.PI / 2);
      addMesh(root, tip, getMat('stealthGrey'), 2.04, 0, 0);
    }

    if (id === 'kalibr') {
      const wL = makeSweptWingGeo(0.26, 0.13, 1.02, 0.3, 0.03);
      addMesh(root, wL, bodyM, 0.05, 0, 0.12);
      const wR = makeSweptWingGeo(0.26, 0.13, 1.02, 0.3, 0.03);
      wR.scale(1, 1, -1);
      addMesh(root, wR, bodyM, 0.05, 0, -0.12);
    } else if (isKh22) {
      // Swept cruciform mid-fins matching white-and-red Kh-22 photo
      const mw = makeSweptWingGeo(0.46, 0.16, 0.62, 0.34, 0.03);
      for (const rx of [0, Math.PI, Math.PI * 0.5, -Math.PI * 0.5]) {
        addMesh(root, mw, wingM, 0.02, 0, 0, rx, 0, 0);
      }
    }

    const finG = makeSweptWingGeo(0.32, 0.14, 0.44, 0.18, 0.03);
    for (const rx of [0.78, 2.35, -0.78, -2.35]) {
      addMesh(root, finG, wingM, -1.25, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'kab') {
    // FAB-500 Olive Bomb + Metallic Steel UMPK Glide-Wing Kit
    const body = new THREE.CylinderGeometry(0.28, 0.24, 1.85, 20);
    body.rotateZ(-Math.PI / 2);
    addMesh(root, body, getMat('oliveLight'), -0.05, 0, 0);
    const nose = new THREE.SphereGeometry(0.28, 16, 12);
    nose.scale(1.45, 1, 1);
    addMesh(root, nose, getMat('oliveDark'), 0.85, 0, 0);
    // Steel UMPK wing pack saddle & deployed swept wings
    addMesh(root, new THREE.BoxGeometry(0.95, 0.12, 0.34), getMat('silverMetal'), 0.1, 0.28, 0);
    const uL = makeSweptWingGeo(0.24, 0.14, 1.28, 0.34, 0.028);
    addMesh(root, uL, getMat('silverMetal'), 0.22, 0.3, 0.08);
    const uR = makeSweptWingGeo(0.24, 0.14, 1.28, 0.34, 0.028);
    uR.scale(1, 1, -1);
    addMesh(root, uR, getMat('silverMetal'), 0.22, 0.3, -0.08);
    const tail = new THREE.BoxGeometry(0.35, 0.56, 0.03);
    addMesh(root, tail, getMat('oliveDark'), -0.92, 0, 0);
    addMesh(root, tail, getMat('oliveDark'), -0.92, 0, 0, Math.PI / 2, 0, 0);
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

    // Side cable raceway strakes
    addMesh(root, new THREE.BoxGeometry(1.55, 0.04, 0.04), getMat('lyutyiWhite'), -0.1, 0, r + 0.012);
    addMesh(root, new THREE.BoxGeometry(1.55, 0.04, 0.04), getMat('lyutyiWhite'), -0.1, 0, -(r + 0.012));

    // Cruciform swept X-mid-wings (4 wings at 45 deg)
    const wG = makeSweptWingGeo(0.28, 0.14, 0.68, 0.22, 0.025);
    for (const rx of [Math.PI * 0.22, Math.PI * 0.78, -Math.PI * 0.22, -Math.PI * 0.78]) {
      addMesh(root, wG, getMat('lyutyiWhite'), -0.35, 0, 0, rx, 0, 0);
    }

    // Rear solid-fuel booster stage collar + body + nozzle
    const boostRing = new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.07, 22);
    boostRing.rotateZ(-Math.PI / 2);
    addMesh(root, boostRing, getMat('neptuneNose'), -1.36, 0, 0);
    const boostCyl = new THREE.CylinderGeometry(r * 1.1, r * 1.1, 0.48, 22);
    boostCyl.rotateZ(-Math.PI / 2);
    addMesh(root, boostCyl, getMat('lyutyiWhite'), -1.62, 0, 0);
    const noz = new THREE.CylinderGeometry(r * 0.76, r * 0.94, 0.18, 20);
    noz.rotateZ(-Math.PI / 2);
    addMesh(root, noz, getMat('neptuneNose'), -1.94, 0, 0);

    // 4 splayed rear booster stabilizer fins
    const rf = makeSweptWingGeo(0.24, 0.09, 0.62, 0.26, 0.022);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, rf, getMat('lyutyiWhite'), -1.65, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'palyanytsya') {
    // Dark matte slate-grey straight-wing cruise missile with rounded pale-grey nose & 4 rear fins (matching Ракета-дрон паляниця.webp)
    const r = 0.245;
    const cyl = new THREE.CylinderGeometry(r, r, 2.38, 26);
    cyl.rotateZ(-Math.PI / 2);
    addMesh(root, cyl, getMat('palyanytsyaSlate'), -0.1, 0, 0);

    // Smooth rounded pale-grey nose dome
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

    // Circumferential seam rings & tiny side/top sensor probes (exact match to photo)
    for (const sx of [-1.05, -0.35, 0.58]) {
      const ring = new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.03, 24);
      ring.rotateZ(-Math.PI / 2);
      addMesh(root, ring, getMat('metalDark'), sx, 0, 0);
    }
    for (const [px, py, pz] of [
      [0.72, r + 0.03, 0],
      [0.72, -(r + 0.03), 0],
      [0.72, 0, r + 0.03],
      [-0.65, 0, r + 0.03],
    ]) {
      addMesh(root, new THREE.BoxGeometry(0.05, 0.04, 0.04), getMat('metalDark'), px, py, pz);
    }

    // Wide straight slightly swept-back tapered mid-wings with chamfered tips
    const wL = makeSweptWingGeo(0.56, 0.26, 1.34, 0.14, 0.038);
    addMesh(root, wL, getMat('palyanytsyaWing'), 0.42, 0.01, r * 0.85);
    const wR = makeSweptWingGeo(0.56, 0.26, 1.34, 0.14, 0.038);
    wR.scale(1, 1, -1);
    addMesh(root, wR, getMat('palyanytsyaWing'), 0.42, 0.01, -r * 0.85);

    // Tapered aft tail cone + exhaust nozzle
    const aft = new THREE.CylinderGeometry(r * 0.72, r, 0.36, 24);
    aft.rotateZ(-Math.PI / 2);
    addMesh(root, aft, getMat('palyanytsyaNose'), -1.46, 0, 0);
    const ex = new THREE.CylinderGeometry(r * 0.52, r * 0.64, 0.12, 20);
    ex.rotateZ(-Math.PI / 2);
    addMesh(root, ex, getMat('metalDark'), -1.66, 0, 0);

    // 4 cruciform rear stabilizer fins
    const rf = makeSweptWingGeo(0.38, 0.22, 0.46, 0.08, 0.028);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, rf, getMat('palyanytsyaWing'), -1.24, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'peklo') {
    // Peklo ("069" light grey streamlined fuselage, black pitot probe, small cockpit bump, dorsal rear turbojet pod with red front & rear rings!)
    const r = 0.21;
    const cyl = new THREE.CylinderGeometry(r, r, 2.45, 26);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.32);
    addMesh(root, cyl, getMat('pekloBody'), -0.05, 0, 0);

    // Ogive light-grey nose cone + black pitot boom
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

    const pitot = new THREE.CylinderGeometry(0.012, 0.02, 0.56, 8);
    pitot.rotateZ(-Math.PI / 2);
    addMesh(root, pitot, getMat('blackCone'), 1.98, 0, 0);

    // Small forward dorsal cockpit-like blister + rear tapered tail cone
    const blister = new THREE.SphereGeometry(0.14, 14, 10);
    blister.scale(2.1, 0.52, 0.78);
    addMesh(root, blister, getMat('pekloLightGrey'), 0.85, r * 0.92, 0);

    const tail = new THREE.CylinderGeometry(r * 0.25, r, 0.56, 22);
    tail.rotateZ(-Math.PI / 2);
    addMesh(root, tail, getMat('pekloLightGrey'), -1.55, 0, 0);

    // Wide swept-back tapered mid-wings
    const wL = makeSweptWingGeo(0.42, 0.2, 1.38, 0.34, 0.032);
    addMesh(root, wL, getMat('pekloLightGrey'), 0.08, -0.02, r * 0.85);
    const wR = makeSweptWingGeo(0.42, 0.2, 1.38, 0.34, 0.032);
    wR.scale(1, 1, -1);
    addMesh(root, wR, getMat('pekloLightGrey'), 0.08, -0.02, -r * 0.85);

    // Dorsal rear turbojet nacelle + pylon + twin black clamp bands + red intake & exhaust trim rings!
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
    const bullet = new THREE.ConeGeometry(0.055, 0.18, 12);
    bullet.rotateZ(-Math.PI / 2);
    addMesh(root, bullet, getMat('blackCone'), -0.49, r + 0.24, 0);
    const redBack = new THREE.CylinderGeometry(0.148, 0.132, 0.06, 18);
    redBack.rotateZ(-Math.PI / 2);
    addMesh(root, redBack, getMat('redCap'), -1.32, r + 0.24, 0);

    // Rear horizontal stabilizers + vertical tail fin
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
    // Flamingo FP-5 (matching Фламинго.jpg: matte charcoal-black sleek fuselage, nose pitot, straight mid-wings, long raised dorsal jet intake housing + brushed silver nozzle, cruciform aft fins)
    const r = 0.21;
    const cyl = new THREE.CylinderGeometry(r, r, 2.28, 24);
    cyl.rotateZ(-Math.PI / 2);
    addMesh(root, cyl, getMat('flamingoBlack'), 0.04, 0, 0);

    // Sleek ogive nosecone + thin pitot probe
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

    const pitot = new THREE.CylinderGeometry(0.01, 0.016, 0.36, 8);
    pitot.rotateZ(-Math.PI / 2);
    addMesh(root, pitot, getMat('metalDark'), 2.02, 0, 0);

    // Tapered aft cone
    const tail = new THREE.CylinderGeometry(r * 0.22, r, 0.72, 22);
    tail.rotateZ(-Math.PI / 2);
    addMesh(root, tail, getMat('flamingoBlack'), -1.46, 0, 0);

    // Straight rectangular mid-wings (exact match to MISSILE #015 photo)
    const wL = makeSweptWingGeo(0.46, 0.36, 1.12, 0.04, 0.036);
    addMesh(root, wL, getMat('flamingoBlack'), 0.22, 0.02, r * 0.85);
    const wR = makeSweptWingGeo(0.46, 0.36, 1.12, 0.04, 0.036);
    wR.scale(1, 1, -1);
    addMesh(root, wR, getMat('flamingoBlack'), 0.22, 0.02, -r * 0.85);

    // Long raised dorsal turbojet intake spine + rounded inlet lip + bright metallic silver exhaust nozzle
    const dorsalSpine = new THREE.CylinderGeometry(0.175, 0.185, 1.48, 18);
    dorsalSpine.rotateZ(-Math.PI / 2);
    dorsalSpine.scale(1, 1.12, 0.92);
    addMesh(root, dorsalSpine, getMat('flamingoBlack'), -0.58, r + 0.11, 0);
    const inletRim = new THREE.SphereGeometry(0.175, 16, 12);
    inletRim.scale(1.2, 1.08, 0.9);
    addMesh(root, inletRim, getMat('flamingoBlack'), 0.16, r + 0.11, 0);
    // Forward strake spline fairing ahead of dorsal intake
    addMesh(root, new THREE.BoxGeometry(0.78, 0.07, 0.1), getMat('flamingoBlack'), 0.65, r + 0.02, 0);

    const silverNoz = new THREE.CylinderGeometry(0.145, 0.17, 0.28, 20);
    silverNoz.rotateZ(-Math.PI / 2);
    addMesh(root, silverNoz, getMat('silverMetal'), -1.44, r + 0.11, 0);
    const darkCore = new THREE.CylinderGeometry(0.11, 0.12, 0.06, 16);
    darkCore.rotateZ(-Math.PI / 2);
    addMesh(root, darkCore, getMat('metalDark'), -1.58, r + 0.11, 0);

    // 4 cruciform/splayed rear fins
    const rf = makeSweptWingGeo(0.32, 0.16, 0.48, 0.18, 0.026);
    for (const rx of [Math.PI * 0.22, Math.PI * 0.78, -Math.PI * 0.22, -Math.PI * 0.78]) {
      addMesh(root, rf, getMat('flamingoBlack'), -1.32, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'bober') {
    // UJ-26 Bober (matching Бпла бобер.jpg: light grey canard-layout UAV, forward canards, swept rear main wings, tall vertical fin, exposed silver boxer engine + 2-blade dark pusher prop, small nosewheel)
    const fusePts: THREE.Vector2[] = [
      new THREE.Vector2(0.015, 1.48),
      new THREE.Vector2(0.14, 1.18),
      new THREE.Vector2(0.22, 0.68),
      new THREE.Vector2(0.23, -0.45),
      new THREE.Vector2(0.19, -1.12),
    ];
    const fuse = new THREE.LatheGeometry(fusePts, 20);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.88, 0.92);
    addMesh(root, fuse, getMat('boberGrey'), 0.1, 0.04, 0);

    // Nose pitot needle
    const pitot = new THREE.CylinderGeometry(0.008, 0.012, 0.22, 6);
    pitot.rotateZ(-Math.PI / 2);
    addMesh(root, pitot, getMat('metalDark'), 1.65, 0.04, 0);

    // Swept-back forward canard foreplanes
    const cL = makeSweptWingGeo(0.22, 0.11, 0.72, 0.24, 0.025);
    addMesh(root, cL, getMat('boberGrey'), 1.12, 0.08, 0.12);
    const cR = makeSweptWingGeo(0.22, 0.11, 0.72, 0.24, 0.025);
    cR.scale(1, 1, -1);
    addMesh(root, cR, getMat('boberGrey'), 1.12, 0.08, -0.12);

    // Large swept-back tapered rear main wings
    const wL = makeSweptWingGeo(0.56, 0.22, 1.56, 0.62, 0.036);
    addMesh(root, wL, getMat('boberGrey'), -0.25, -0.02, 0.16);
    const wR = makeSweptWingGeo(0.56, 0.22, 1.56, 0.62, 0.036);
    wR.scale(1, 1, -1);
    addMesh(root, wR, getMat('boberGrey'), -0.25, -0.02, -0.16);

    // Tall swept dorsal vertical stabilizer + smaller ventral fin
    const vTop = makeSweptWingGeo(0.56, 0.18, 0.56, 0.34, 0.028);
    addMesh(root, vTop, getMat('boberGrey'), -0.82, 0.1, 0, Math.PI / 2, 0, 0);
    const vBot = makeSweptWingGeo(0.38, 0.14, 0.34, 0.2, 0.024);
    addMesh(root, vBot, getMat('boberGrey'), -0.85, -0.06, 0, -Math.PI / 2, 0, 0);

    // Exposed metallic silver 2-cylinder boxer piston engine + cooling fins + vertical stacks + 2-blade dark pusher prop
    addMesh(root, new THREE.BoxGeometry(0.32, 0.24, 0.28), getMat('silverMetal'), -1.16, 0.04, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.16, 0.62), getMat('silverMetal'), -1.16, 0.02, 0);
    addMesh(root, new THREE.CylinderGeometry(0.055, 0.055, 0.2, 10), getMat('metalDark'), -1.14, 0.24, -0.07);
    addMesh(root, new THREE.CylinderGeometry(0.05, 0.05, 0.18, 10), getMat('silverMetal'), -1.18, 0.22, 0.09);

    const hub = new THREE.CylinderGeometry(0.065, 0.09, 0.16, 12);
    hub.rotateZ(-Math.PI / 2);
    addMesh(root, hub, getMat('metalDark'), -1.42, 0.04, 0);
    addMesh(root, new THREE.BoxGeometry(0.03, 0.96, 0.09), getMat('metalDark'), -1.48, 0.04, 0, 0.42, 0, 0);

    // Fixed small nosewheel strut & tire
    addMesh(root, new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), getMat('silverMetal'), 0.72, -0.18, 0);
    const nw = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12), getMat('tireRubber'));
    nw.rotation.x = Math.PI / 2;
    nw.position.set(0.72, -0.31, 0);
    root.add(nw);
    return root;
  }

  if (id === 'recon-drone' || id === 'orlan-recon') {
    const bandMat = id === 'orlan-recon' ? getMat('redCap') : getMat('glassCyan');
    // Sleek reconnaissance UAV (Leleka-100 / Orlan-10 style): slender white composite body, long high-aspect wings, EO/IR gimbal camera dome
    const body = new THREE.CylinderGeometry(0.11, 0.13, 1.55, 18);
    body.rotateZ(-Math.PI / 2);
    addMesh(root, body, getMat('lyutyiWhite'), 0.25, 0.04, 0);

    const nose = new THREE.ConeGeometry(0.11, 0.42, 16);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('metalDark'), 1.24, 0.04, 0);

    // Electro-optical / infrared reconnaissance turret dome under forward fuselage
    const optDome = new THREE.SphereGeometry(0.095, 14, 12);
    addMesh(root, optDome, bandMat, 0.72, -0.09, 0);

    // High-aspect glider reconnaissance wings with recon wingtip stripes
    const rwL = makeSweptWingGeo(0.34, 0.14, 1.85, 0.08, 0.025);
    addMesh(root, rwL, getMat('lyutyiWhite'), 0.3, 0.06, 0.08);
    const rwR = makeSweptWingGeo(0.34, 0.14, 1.85, 0.08, 0.025);
    rwR.scale(1, 1, -1);
    addMesh(root, rwR, getMat('lyutyiWhite'), 0.3, 0.06, -0.08);

    // Identification bands on wings
    for (const tz of [-1.45, 1.45]) {
      const band = new THREE.BoxGeometry(0.22, 0.032, 0.22);
      addMesh(root, band, bandMat, 0.24, 0.06, tz);
    }

    // Twin booms + crisp V-tail
    for (const bz of [-0.42, 0.42]) {
      const boom = new THREE.CylinderGeometry(0.024, 0.03, 1.4, 8);
      boom.rotateZ(-Math.PI / 2);
      addMesh(root, boom, getMat('silverMetal'), -0.58, 0.02, bz);
    }
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.022, 0.5), getMat('lyutyiWhite'));
      fin.position.set(-1.26, 0.15, side * 0.21);
      fin.rotation.x = side > 0 ? 0.55 : -0.55;
      root.add(fin);
    }

    // Aft pusher prop
    addMesh(root, new THREE.BoxGeometry(0.025, 0.68, 0.06), getMat('metalDark'), -0.54, 0.04, 0, 0.25, 0, 0);
    return root;
  }

  if (id === 'lyutyi') {
    // AN-196 Lyutyi (matching Бпла лютий.jpg: white/light-grey cylindrical fuselage pod, low straight-tapered wings with upturned winglets, twin tail booms to inverted-V tail, rear pusher prop, tricycle landing gear)
    const r = 0.21;
    const pod = new THREE.CylinderGeometry(r, r, 1.48, 22);
    pod.rotateZ(-Math.PI / 2);
    pod.rotateX(-Math.PI / 2);
    addMesh(root, pod, getMat('lyutyiBody'), 0.35, 0.04, 0);

    const nosePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const y = t * 0.56;
      const rad = r * Math.pow(1 - t, 0.65);
      nosePts.push(new THREE.Vector2(Math.max(0.012, rad), y));
    }
    const nose = new THREE.LatheGeometry(nosePts, 20);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('lyutyiWhite'), 1.09, 0.04, 0);

    // Pitot boom
    const pitot = new THREE.CylinderGeometry(0.008, 0.012, 0.22, 6);
    pitot.rotateZ(-Math.PI / 2);
    addMesh(root, pitot, getMat('metalDark'), 1.72, 0.04, 0);

    // Low-mounted straight tapered high-aspect wings + upturned winglets
    const wL = makeSweptWingGeo(0.46, 0.22, 1.62, 0.1, 0.032);
    addMesh(root, wL, getMat('lyutyiWhite'), 0.25, -0.05, 0.14);
    const wR = makeSweptWingGeo(0.46, 0.22, 1.62, 0.1, 0.032);
    wR.scale(1, 1, -1);
    addMesh(root, wR, getMat('lyutyiWhite'), 0.25, -0.05, -0.14);

    // Upturned triangular wingtip winglets
    const wl = makeSweptWingGeo(0.24, 0.1, 0.22, 0.1, 0.022);
    addMesh(root, wl, getMat('lyutyiWhite'), 0.14, -0.04, 1.76, Math.PI / 2 - 0.12, 0, 0);
    addMesh(root, wl, getMat('lyutyiWhite'), 0.14, -0.04, -1.76, Math.PI / 2 + 0.12, 0, 0);

    // Twin slender tail booms extending aft from wings
    for (const bz of [-0.52, 0.52]) {
      const boom = new THREE.CylinderGeometry(0.036, 0.044, 1.72, 10);
      boom.rotateZ(-Math.PI / 2);
      addMesh(root, boom, getMat('lyutyiWhite'), -0.78, -0.02, bz);
    }

    // Inverted-V tail stabilizer connecting twin booms at aft end
    for (const side of [-1, 1]) {
      const vWing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.62), getMat('lyutyiWhite'));
      vWing.position.set(-1.58, 0.16, side * 0.26);
      vWing.rotation.x = side > 0 ? 0.58 : -0.58;
      vWing.castShadow = true;
      root.add(vWing);
    }

    // Rear pusher propeller right behind fuselage pod
    const hub = new THREE.CylinderGeometry(0.06, 0.08, 0.14, 10);
    hub.rotateZ(-Math.PI / 2);
    addMesh(root, hub, getMat('metalDark'), -0.44, 0.04, 0);
    addMesh(root, new THREE.BoxGeometry(0.03, 0.86, 0.08), getMat('metalDark'), -0.5, 0.04, 0, 0.3, 0, 0);

    // Fixed tricycle landing gear
    addMesh(root, new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), getMat('silverMetal'), 1.15, -0.22, 0);
    addMesh(root, new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8), getMat('silverMetal'), 0.05, -0.22, 0.38, 0.32, 0, 0);
    addMesh(root, new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8), getMat('silverMetal'), 0.05, -0.22, -0.38, -0.32, 0, 0);
    for (const [gx, gz] of [
      [1.15, 0],
      [0.05, 0.44],
      [0.05, -0.44],
    ]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.055, 12), getMat('tireRubber'));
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

    // 4 cropped rear trapezoidal delta control fins in X-cross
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

    // Rear recessed motor nozzle
    const noz = new THREE.CylinderGeometry(r * 0.65, r * 0.82, 0.14, 20);
    noz.rotateZ(-Math.PI / 2);
    addMesh(root, noz, getMat('metalDark'), -1.58, 0, 0);
    return root;
  }

  if (id === 'storm-shadow') {
    // MBDA Storm Shadow / SCALP-EG (matching storm shadow photo: faceted stealth grey hull, gold nose tip, yellow forward stripe, top-mounted swept wings, brass lugs, twin tail fins)
    addMesh(root, new THREE.BoxGeometry(2.45, 0.34, 0.4), getMat('stormShadowBody'), -0.1, 0, 0);
    // Faceted tapered nose shroud + gold nose tip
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
    addMesh(root, nose, getMat('stormShadowWing'), 1.12, 0, 0);
    const goldTip = new THREE.ConeGeometry(0.065, 0.16, 12);
    goldTip.rotateZ(-Math.PI / 2);
    addMesh(root, goldTip, getMat('brassMetal'), 1.82, 0, 0);

    // Ventral chined air intake trough
    addMesh(root, new THREE.BoxGeometry(1.45, 0.14, 0.22), getMat('kh69Grey'), -0.18, -0.2, 0);

    // Dorsal wing saddle + 2 brass lugs
    addMesh(root, new THREE.BoxGeometry(0.92, 0.08, 0.36), getMat('stormShadowWing'), -0.05, 0.19, 0);
    for (const lx of [0.22, -0.34]) {
      addMesh(root, new THREE.BoxGeometry(0.06, 0.09, 0.06), getMat('brassMetal'), lx, 0.26, 0);
    }

    // Top-mounted swept cruise wings
    const wL = makeSweptWingGeo(0.32, 0.16, 1.24, 0.38, 0.03);
    addMesh(root, wL, getMat('stormShadowWing'), 0.02, 0.18, 0.14);
    const wR = makeSweptWingGeo(0.32, 0.16, 1.24, 0.38, 0.03);
    wR.scale(1, 1, -1);
    addMesh(root, wR, getMat('stormShadowWing'), 0.02, 0.18, -0.14);

    // Twin angled upper vertical fins + lower stabilizers + aft exhaust cowling
    const tf = makeSweptWingGeo(0.24, 0.11, 0.34, 0.16, 0.024);
    addMesh(root, tf, getMat('stormShadowWing'), -1.16, 0.15, 0.14, Math.PI / 2 - 0.25, 0, 0);
    addMesh(root, tf, getMat('stormShadowWing'), -1.16, 0.15, -0.14, Math.PI / 2 + 0.25, 0, 0);
    addMesh(root, tf, getMat('stormShadowWing'), -1.16, -0.12, 0.12, -Math.PI / 2 + 0.25, 0, 0);
    addMesh(root, tf, getMat('stormShadowWing'), -1.16, -0.12, -0.12, -Math.PI / 2 - 0.25, 0, 0);
    const aft = new THREE.CylinderGeometry(0.14, 0.2, 0.24, 12);
    aft.rotateZ(-Math.PI / 2);
    addMesh(root, aft, getMat('stormShadowWing'), -1.38, 0, 0);
    return root;
  }

  if (id === 'meteor') {
    // Meteor / MICA BVRAAM (matching ракета для самолета мираж 2000-5: white ogive nosecone, light grey body with dark sensor windows & brown band, side/ventral ramjet intake box, dorsal lugs, 4 white rear delta fins)
    const r = 0.18;
    const cyl = new THREE.CylinderGeometry(r, r, 2.38, 24);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.35);
    addMesh(root, cyl, getMat('meteorBody'), -0.05, 0, 0);

    // Pure white ogive nosecone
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

    // Side/lower ramjet air intake housing box + dark duct mouth
    addMesh(root, new THREE.BoxGeometry(1.18, 0.18, 0.16), getMat('meteorWhite'), -0.58, -0.16, 0.14);
    addMesh(root, new THREE.BoxGeometry(0.14, 0.14, 0.12), getMat('blackCone'), 0.04, -0.16, 0.14);
    addMesh(root, new THREE.BoxGeometry(1.18, 0.18, 0.16), getMat('meteorWhite'), -0.58, -0.16, -0.14);
    addMesh(root, new THREE.BoxGeometry(0.14, 0.14, 0.12), getMat('blackCone'), 0.04, -0.16, -0.14);

    // Dorsal suspension lugs
    for (const lx of [0.18, -0.45]) {
      addMesh(root, new THREE.BoxGeometry(0.08, 0.08, 0.05), getMat('meteorWhite'), lx, r + 0.03, 0);
    }

    // 4 white rear clipped delta control fins
    const rf = makeSweptWingGeo(0.34, 0.1, 0.44, 0.24, 0.022);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, rf, getMat('meteorWhite'), -1.16, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'aim9') {
    // AIM-9L Sidewinder (matching Ракета для ф-16 photo: glossy black spherical IR seeker dome, olive-bronze nose guidance with brown band & 4 dark triangular front canard fins, white fuselage with blue band, 4 rear delta fins)
    const r = 0.155;
    const cyl = new THREE.CylinderGeometry(r, r, 2.75, 24);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.32);
    addMesh(root, cyl, getMat('aim9Body'), -0.05, 0, 0);

    // Tapered olive guidance nose collar + glossy dark IR seeker dome
    const collar = new THREE.CylinderGeometry(r * 0.76, r, 0.24, 22);
    collar.rotateZ(-Math.PI / 2);
    addMesh(root, collar, getMat('aim9Olive'), 1.44, 0, 0);
    const dome = new THREE.SphereGeometry(r * 0.76, 18, 14);
    addMesh(root, dome, getMat('irSeekerDark'), 1.56, 0, 0);

    // 4 large swept dark-grey triangular front canard fins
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

    // Launcher rail hooks
    for (const lx of [0.22, -0.45]) {
      addMesh(root, new THREE.BoxGeometry(0.08, 0.08, 0.05), getMat('silverMetal'), lx, r + 0.03, 0);
    }

    // 4 white rear trapezoidal tail fins with small dark rolleron tabs
    const rf = makeSweptWingGeo(0.42, 0.18, 0.48, 0.22, 0.022);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, rf, getMat('sapsanWhite'), -1.18, 0, 0, rx, 0, 0);
    }
    return root;
  }

  if (id === 'r77') {
    // Dark graphite-charcoal A2A missile matching Су-35 missile photo (dark metallic body, silver collar ring, sharp nose, stubby mid-fins, large swept rear tail fins)
    const r = 0.175;
    const bodyM = getMat('r77Body');
    const cyl = new THREE.CylinderGeometry(r, r, 2.55, 22);
    cyl.rotateZ(-Math.PI / 2);
    cyl.rotateX(0.45);
    addMesh(root, cyl, bodyM, -0.08, 0, 0);
    const nose = new THREE.ConeGeometry(r, 0.72, 22);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('blackCone'), 1.54, 0, 0);
    const strake = makeSweptWingGeo(0.36, 0.14, 0.26, 0.16, 0.02);
    const rf = makeSweptWingGeo(0.42, 0.2, 0.48, 0.22, 0.022);
    for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      addMesh(root, strake, getMat('metalDark'), -0.58, 0, 0, rx, 0, 0);
      addMesh(root, rf, getMat('stealthGrey'), -1.24, 0, 0, rx, 0, 0);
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

  // AASM Hammer (matching ракета aasm hammer.webp: olive-green body, black guidance collar, 4 olive front strake fins, brass top lugs, 4 rear cruciform fins + dark trailing paddles)
  const r = 0.22;
  const cyl = new THREE.CylinderGeometry(r, r, 2.15, 24);
  cyl.rotateZ(-Math.PI / 2);
  cyl.rotateX(0.35);
  addMesh(root, cyl, getMat('aasmBody'), -0.08, 0, 0);

  // Curved olive nose dome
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

  // 2 brass dorsal suspension lugs
  for (const lx of [0.05, -0.35]) {
    addMesh(root, new THREE.BoxGeometry(0.06, 0.09, 0.05), getMat('brassMetal'), lx, r + 0.04, 0);
  }

  // Rear booster tail cone + 4 olive rear fins + dark trailing control paddles
  const tailCyl = new THREE.CylinderGeometry(r * 0.78, r, 0.42, 20);
  tailCyl.rotateZ(-Math.PI / 2);
  addMesh(root, tailCyl, getMat('aasmOlive'), -1.34, 0, 0);
  const rFin = makeSweptWingGeo(0.34, 0.2, 0.44, 0.1, 0.024);
  const paddle = makeSweptWingGeo(0.14, 0.08, 0.56, 0.16, 0.016);
  for (const rx of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
    addMesh(root, rFin, getMat('aasmOlive'), -1.24, 0, 0, rx, 0, 0);
    addMesh(root, paddle, getMat('blackCone'), -1.42, 0, 0, rx + 0.78, 0, 0);
  }
  return root;
}

export function buildAircraft3DGroup(
  id: RussianAircraftId | 'su34',
  isTopDown = false,
): THREE.Group {
  const root = new THREE.Group();

  if (id === 'orion') {
    // Orion (Inokhodets) UAV matching БПЛА Орион photo: slate grey body, silver blunt nose cap, yellow nose stripe, V-tail, aft pusher prop, fixed gear in menu
    const skin = getMat('stealthGrey');
    const fuse = new THREE.CylinderGeometry(0.145, 0.165, 2.55, 16);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.9, 0.96);
    addMesh(root, fuse, skin, -0.05, 0.04, 0);

    const nose = new THREE.ConeGeometry(0.145, 0.56, 16);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, skin, 1.48, 0.03, 0);
    const silverNoseTip = new THREE.ConeGeometry(0.08, 0.22, 14);
    silverNoseTip.rotateZ(-Math.PI / 2);
    addMesh(root, silverNoseTip, getMat('silverMetal'), 1.78, 0.03, 0);
    addMesh(root, new THREE.BoxGeometry(0.22, 0.06, 0.26), getMat('uaFlagYellow'), 1.15, 0.05, 0);
    addMesh(root, new THREE.SphereGeometry(0.15, 12, 10), skin, 0.85, 0.13, 0);
    addMesh(root, new THREE.SphereGeometry(0.11, 12, 10), getMat('metalDark'), 1.1, -0.14, 0);

    const wL = makeSweptWingGeo(0.42, 0.16, 2.38, 0.1, 0.03);
    addMesh(root, wL, skin, 0.12, 0.06, 0.1);
    const wR = makeSweptWingGeo(0.42, 0.16, 2.38, 0.1, 0.03);
    wR.scale(1, 1, -1);
    addMesh(root, wR, skin, 0.12, 0.06, -0.1);

    for (const side of [-1, 1]) {
      const vt = makeSweptWingGeo(0.32, 0.14, 0.58, 0.2, 0.025);
      addMesh(root, vt, skin, -1.16, 0.08, side * 0.08, side > 0 ? -0.68 : Math.PI + 0.68, 0, 0);
    }

    const hub = new THREE.ConeGeometry(0.085, 0.24, 12);
    hub.rotateZ(Math.PI / 2);
    addMesh(root, hub, getMat('silverMetal'), -1.44, 0.04, 0);
    if (!isTopDown) {
      addMesh(root, new THREE.BoxGeometry(0.03, 0.86, 0.07), getMat('metalDark'), -1.5, 0.04, 0, 0.4, 0, 0);
    }

    for (const pz of [-0.54, 0.54]) {
      const mBody = new THREE.CylinderGeometry(0.075, 0.075, 1.15, 10);
      mBody.rotateZ(-Math.PI / 2);
      addMesh(root, mBody, getMat('kalibrGrey'), 0.14, -0.1, pz);
      const mNose = new THREE.ConeGeometry(0.075, 0.24, 10);
      mNose.rotateZ(-Math.PI / 2);
      addMesh(root, mNose, getMat('kalibrGrey'), 0.82, -0.1, pz);
    }
    return root;
  }

  if (id === 'ka52-hunter' || id === 'mi8-hunter' || id === 'mi28nm') {
    const isKa52 = id === 'ka52-hunter';
    const isMi28 = id === 'mi28nm';
    const isMi8 = id === 'mi8-hunter';
    const bodyM = isMi8 ? getMat('mi8Camo') : isMi28 ? getMat('mi28Camo') : getMat('ka52Hull');

    if (isMi8) {
      // Mi-8MTV (matching Ми-8мтв.jpg: wide olive-camo transport cabin with light blue lower belly, multi-pane greenhouse nose glazing, twin dorsal turbine nacelles, side outrigger trusses with silver UB-32 rocket pods + fuel tank, tricycle gear, 5-blade main rotor)
      const cabin = new THREE.CylinderGeometry(0.42, 0.44, 1.95, 18);
      cabin.rotateZ(-Math.PI / 2);
      cabin.scale(1, 0.96, 0.86);
      addMesh(root, cabin, bodyM, 0.22, 0.16, 0);

      // Light-blue lower belly trim strip
      const belly = new THREE.BoxGeometry(1.75, 0.1, 0.58);
      addMesh(root, belly, getMat('mi8BellyBlue'), 0.22, -0.22, 0);

      // Rounded greenhouse nose & dark cockpit glazing
      const nose = new THREE.SphereGeometry(0.39, 16, 12);
      nose.scale(1.55, 0.88, 0.82);
      addMesh(root, nose, bodyM, 1.24, 0.04, 0);
      const glass = new THREE.SphereGeometry(0.35, 14, 10);
      glass.scale(1.1, 0.72, 0.84);
      addMesh(root, glass, getMat('canopy'), 1.32, 0.16, 0);

      // Twin dorsal TV3-117 turbine nacelles + dark side exhaust ports
      for (const ez of [-0.14, 0.14]) {
        const eng = new THREE.CylinderGeometry(0.14, 0.15, 1.15, 12);
        eng.rotateZ(-Math.PI / 2);
        addMesh(root, eng, bodyM, 0.35, 0.56, ez);
        const exhaust = new THREE.CylinderGeometry(0.1, 0.11, 0.22, 10);
        exhaust.rotateZ(-Math.PI / 2);
        addMesh(root, exhaust, getMat('metalDark'), -0.25, 0.54, ez * 1.35, 0, ez > 0 ? -0.35 : 0.35, 0);
      }

      // Side weapon outrigger pylons carrying twin silver UB-32 rocket pods (per side) & olive fuel tank
      addMesh(root, new THREE.BoxGeometry(0.28, 0.06, 1.72), bodyM, 0.22, 0.05, 0);
      for (const side of [-1, 1]) {
        const tank = new THREE.CylinderGeometry(0.11, 0.11, 0.75, 12);
        tank.rotateZ(-Math.PI / 2);
        addMesh(root, tank, bodyM, 0.24, -0.04, side * 0.46);
        const pod = new THREE.CylinderGeometry(0.115, 0.115, 0.88, 14);
        pod.rotateZ(-Math.PI / 2);
        addMesh(root, pod, getMat('silverMetal'), 0.28, -0.05, side * 0.78);
        addMesh(root, new THREE.CylinderGeometry(0.1, 0.1, 0.04, 12).rotateZ(-Math.PI / 2), getMat('blackCone'), 0.72, -0.05, side * 0.78);
      }

      // Slender tail boom, UA tail flash & angled tail rotor fin
      const boom = new THREE.CylinderGeometry(0.1, 0.19, 1.65, 12);
      boom.rotateZ(-Math.PI / 2);
      addMesh(root, boom, bodyM, -1.45, 0.26, 0);
      const tFin = makeSweptWingGeo(0.32, 0.18, 0.54, 0.22, 0.045);
      addMesh(root, tFin, bodyM, -2.18, 0.28, 0, Math.PI / 2, 0, 0);
      addMesh(root, new THREE.BoxGeometry(0.24, 0.06, 0.08), getMat('uaFlagBlue'), -2.15, 0.55, 0);
      addMesh(root, new THREE.BoxGeometry(0.24, 0.06, 0.08), getMat('uaFlagYellow'), -2.15, 0.49, 0);
      addMesh(root, new THREE.BoxGeometry(0.06, 0.04, 0.62), bodyM, -1.96, 0.28, 0);

      // Fixed tricycle landing gear
      for (const [gx, gz] of [[1.32, 0], [-0.15, 0.44], [-0.15, -0.44]]) {
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), getMat('tireRubber'));
        tire.rotation.x = Math.PI / 2;
        tire.position.set(gx, -0.34, gz);
        root.add(tire);
      }

      // Main rotor mast hub (+ 5 rotor blades for 3D menu showcase)
      addMesh(root, new THREE.CylinderGeometry(0.08, 0.1, 0.28, 12), getMat('silverMetal'), 0.22, 0.66, 0);
      if (!isTopDown) {
        for (let b = 0; b < 5; b++) {
          const ang = (b * Math.PI * 2) / 5 + 0.25;
          const blade = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.02, 0.1), getMat('metalDark'));
          blade.position.set(0.22 + Math.cos(ang) * 0.84, 0.78, Math.sin(ang) * 0.84);
          blade.rotation.y = -ang;
          root.add(blade);
        }
      }
      return root;
    }

    // Ka-52M (dark charcoal hull, wide side-by-side canopy, coaxial twin rotors) & Mi-28NM (sand-olive camo, tandem canopy, sand spherical mast radar)
    const hull = new THREE.CylinderGeometry(0.28, 0.36, 1.92, 16);
    hull.rotateZ(-Math.PI / 2);
    hull.scale(1, isMi28 ? 0.86 : 0.92, isMi28 ? 0.72 : 0.92);
    addMesh(root, hull, bodyM, 0.15, 0.18, 0);
    const nose = new THREE.SphereGeometry(0.32, 14, 12);
    nose.scale(1.65, 0.78, isMi28 ? 0.68 : 0.92);
    addMesh(root, nose, bodyM, 1.24, 0.12, 0);
    const cap = new THREE.SphereGeometry(isMi28 ? 0.24 : 0.27, 14, 10);
    cap.scale(isMi28 ? 2.1 : 1.7, 0.68, isMi28 ? 0.66 : 0.95);
    addMesh(root, cap, getMat('canopy'), 0.88, 0.34, 0);
    if (isKa52) {
      // Chin GOES-451 EO ball + 30mm starboard cannon + stub wings with rocket/AAM pylons
      addMesh(root, new THREE.SphereGeometry(0.13, 12, 10), getMat('stealthGrey'), 1.32, -0.06, 0);
      addMesh(root, new THREE.CylinderGeometry(0.022, 0.028, 0.68, 8).rotateZ(-Math.PI / 2), getMat('metalDark'), 1.05, 0.02, 0.34);
      addMesh(root, new THREE.BoxGeometry(0.18, 0.06, 0.08), getMat('redCap'), -2.06, 0.56, 0);
    }
    if (isMi28) {
      addMesh(root, new THREE.SphereGeometry(0.14, 10, 8), getMat('metalDark'), 1.56, 0.06, 0);
      const cannon = new THREE.CylinderGeometry(0.025, 0.03, 0.62, 8);
      cannon.rotateZ(-Math.PI / 2);
      addMesh(root, cannon, getMat('metalDark'), 1.38, -0.12, 0);
      // Fixed tricycle landing gear visible in Mi-28NM photo
      for (const [gx, gz] of [[-1.78, 0], [0.58, 0.36], [0.58, -0.36]]) {
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), getMat('tireRubber'));
        tire.rotation.x = Math.PI / 2;
        tire.position.set(gx, -0.16, gz);
        root.add(tire);
      }
    }
    addMesh(root, new THREE.BoxGeometry(0.45, 0.07, isMi28 ? 1.65 : 1.58), bodyM, 0.15, 0.16, 0);
    if (isMi28) {
      for (const pz of [-0.62, 0.62]) {
        const mb = new THREE.CylinderGeometry(0.07, 0.07, 1.15, 10);
        mb.rotateZ(-Math.PI / 2);
        addMesh(root, mb, getMat('kalibrGrey'), 0.2, 0.04, pz);
      }
    }
    const boom = new THREE.CylinderGeometry(0.11, 0.2, 1.45, 10);
    boom.rotateZ(-Math.PI / 2);
    addMesh(root, boom, bodyM, -1.45, 0.26, 0);
    const vTail = makeSweptWingGeo(0.42, 0.22, 0.58, 0.2, 0.04);
    addMesh(root, vTail, bodyM, -2.02, 0.26, 0, Math.PI / 2, 0, 0);

    addMesh(root, new THREE.CylinderGeometry(0.07, 0.09, 0.44, 10), getMat('metalDark'), 0.2, 0.56, 0);
    if (!isTopDown) {
      const rotorCount = isKa52 ? 2 : 1;
      for (let r = 0; r < rotorCount; r++) {
        const yOff = 0.62 + r * 0.2;
        const blades = isKa52 ? 3 : 5;
        for (let b = 0; b < blades; b++) {
          const ang = (b * Math.PI * 2) / blades + r * 0.52;
          const blade = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.02, 0.11), getMat('metalDark'));
          blade.position.set(0.2 + Math.cos(ang) * 0.76, yOff, Math.sin(ang) * 0.76);
          blade.rotation.y = -ang;
          root.add(blade);
        }
      }
    }
    if (isMi28) {
      const mastRadar = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), getMat('mastRadarSand'));
      mastRadar.scale.set(1, 0.86, 1);
      mastRadar.position.set(0.2, 0.8, 0);
      root.add(mastRadar);
    }
    return root;
  }

  // ---- Specific Realistic Fighter & Bomber Airframes ----

  if (id === 'su24m') {
    // Su-24M Fencer (matching Су-24м.jpg: digital pixel blue-grey/white camo, white radome + pitot, wide twin-seat canopy, boxy side intakes, high variable-sweep wings + glove strakes, single tall swept tail, twin nozzles, underwing missiles/pods)
    const camo = getMat('su24Camo');
    const fuse = new THREE.BoxGeometry(2.55, 0.42, 0.62);
    addMesh(root, fuse, camo, -0.1, 0, 0);

    // Sleek white conical radome & pitot boom
    const nose = new THREE.ConeGeometry(0.26, 1.05, 16);
    nose.rotateZ(-Math.PI / 2);
    nose.scale(1, 0.78, 1.05);
    addMesh(root, nose, getMat('tu160White'), 1.65, -0.02, 0);
    const pitot = new THREE.CylinderGeometry(0.01, 0.016, 0.36, 8);
    pitot.rotateZ(-Math.PI / 2);
    addMesh(root, pitot, getMat('metalDark'), 2.3, -0.02, 0);

    // Wide side-by-side twin-seat canopy
    const canopy = new THREE.SphereGeometry(0.26, 16, 12);
    canopy.scale(1.9, 0.65, 0.92);
    addMesh(root, canopy, getMat('canopy'), 0.96, 0.22, 0);

    // Boxy rectangular side engine intakes
    for (const side of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.95, 0.34, 0.22), camo, 0.45, -0.02, side * 0.38);
      addMesh(root, new THREE.BoxGeometry(0.06, 0.28, 0.18), getMat('blackCone'), 0.92, -0.02, side * 0.38);
    }

    // Fixed wing gloves + high variable-sweep main wings
    for (const side of [-1, 1]) {
      const glove = makeSweptWingGeo(1.05, 0.62, 0.38, 0.36, 0.05);
      if (side < 0) glove.scale(1, 1, -1);
      addMesh(root, glove, camo, 0.35, 0.14, side * 0.24);
      const wing = makeSweptWingGeo(0.74, 0.28, 1.56, 0.68, 0.042);
      if (side < 0) wing.scale(1, 1, -1);
      addMesh(root, wing, camo, 0.02, 0.15, side * 0.48);

      // Underwing Storm Shadow + rocket pod ordnance
      const m = new THREE.CylinderGeometry(0.06, 0.06, 0.88, 10);
      m.rotateZ(-Math.PI / 2);
      addMesh(root, m, getMat('stormShadowWing'), -0.05, -0.02, side * 0.72);
      addMesh(root, m, getMat('kalibrGrey'), -0.22, -0.02, side * 1.15);

      // Swept all-moving tailplane
      const tp = makeSweptWingGeo(0.56, 0.18, 0.84, 0.38, 0.032);
      if (side < 0) tp.scale(1, 1, -1);
      addMesh(root, tp, camo, -1.25, 0.04, side * 0.28);
    }

    // Twin recessed rear exhaust nozzles
    for (const ez of [-0.18, 0.18]) {
      const noz = new THREE.CylinderGeometry(0.12, 0.14, 0.28, 12);
      noz.rotateZ(-Math.PI / 2);
      addMesh(root, noz, getMat('metalDark'), -1.46, -0.02, ez);
    }

    // Single tall swept vertical tailfin + UA blue/yellow flash
    const vFin = makeSweptWingGeo(0.76, 0.26, 0.78, 0.38, 0.042);
    addMesh(root, vFin, camo, -1.16, 0.18, 0, Math.PI / 2, 0, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.08, 0.07), getMat('uaFlagBlue'), -1.42, 0.72, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.08, 0.07), getMat('uaFlagYellow'), -1.42, 0.64, 0);
    return root;
  }

  if (id === 'mirage2000-cap') {
    // Mirage 2000-5 (matching мираж 2000-5.webp: mottled blue-grey camo, slate pointed nose + offset refueling probe, semicircle shock intakes, pure tailless delta wing, tall single fin with yellow tip, underwing A2A missiles)
    const camo = getMat('mirageCamo');
    const fuse = new THREE.CylinderGeometry(0.22, 0.28, 2.25, 18);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.85, 0.94);
    addMesh(root, fuse, camo, -0.15, 0, 0);

    // Pointed slate radome + offset aerial refueling probe
    const nose = new THREE.ConeGeometry(0.22, 1.05, 18);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('stealthGrey'), 1.48, -0.02, 0);
    addMesh(root, new THREE.CylinderGeometry(0.015, 0.02, 0.42, 8).rotateZ(-Math.PI / 2), getMat('metalDark'), 1.38, 0.14, 0.12);

    // Sleek bubble canopy
    const canopy = new THREE.SphereGeometry(0.21, 16, 12);
    canopy.scale(2.45, 0.78, 0.68);
    addMesh(root, canopy, getMat('canopy'), 0.76, 0.16, 0);

    // Semicircular side intakes with shock cones
    for (const side of [-1, 1]) {
      const intake = new THREE.CylinderGeometry(0.15, 0.16, 0.76, 12);
      intake.rotateZ(-Math.PI / 2);
      addMesh(root, intake, camo, 0.34, -0.04, side * 0.27);
      const cone = new THREE.ConeGeometry(0.08, 0.24, 10);
      cone.rotateZ(-Math.PI / 2);
      addMesh(root, cone, getMat('stealthGrey'), 0.74, -0.04, side * 0.27);

      // Pure tailless delta wing spanning to aft fuselage
      const dw = makeDeltaWingGeo(1.16, 1.62, 0.24, 0.042);
      if (side < 0) dw.scale(1, 1, -1);
      addMesh(root, dw, camo, -0.22, -0.03, side * 0.16);

      // Underwing Meteor/MICA A2A missile
      const m = new THREE.CylinderGeometry(0.045, 0.045, 0.86, 10);
      m.rotateZ(-Math.PI / 2);
      addMesh(root, m, getMat('meteorWhite'), -0.35, -0.1, side * 0.96);

      // Wing roundel decal
      const disc = new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14);
      addMesh(root, disc, getMat('uaFlagBlue'), -0.52, 0.02, side * 0.86);
      const inner = new THREE.CylinderGeometry(0.075, 0.075, 0.025, 12);
      addMesh(root, inner, getMat('uaFlagYellow'), -0.52, 0.02, side * 0.86);
    }

    // Single aft nozzle + tall swept vertical tailfin with yellow tip stripe
    const noz = new THREE.CylinderGeometry(0.17, 0.19, 0.32, 16);
    noz.rotateZ(-Math.PI / 2);
    addMesh(root, noz, getMat('metalDark'), -1.42, -0.01, 0);
    const vFin = makeSweptWingGeo(0.78, 0.24, 0.82, 0.42, 0.04);
    addMesh(root, vFin, camo, -1.04, 0.12, 0, Math.PI / 2, 0, 0);
    addMesh(root, new THREE.BoxGeometry(0.28, 0.06, 0.06), getMat('uaFlagYellow'), -1.36, 0.92, 0);
    return root;
  }

  if (id === 'mig29ua') {
    // MiG-29 UA (matching Миг-29.jpg: vibrant 3-tone Ukrainian blue/cyan/charcoal camo, white radome + pitot, raised bubble canopy, LERX strakes + trapezoidal wings + yellow-blue roundels, twin spaced nozzles, twin canted vertical tails with golden trident)
    const camo = getMat('mig29UaCamo');
    const fuse = new THREE.CylinderGeometry(0.22, 0.28, 2.05, 16);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.72, 1.05);
    addMesh(root, fuse, camo, -0.08, 0.02, 0);

    // Crisp white radome + pitot
    const nose = new THREE.ConeGeometry(0.21, 0.95, 18);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('tu160White'), 1.38, -0.01, 0);
    addMesh(root, new THREE.CylinderGeometry(0.01, 0.015, 0.32, 6).rotateZ(-Math.PI / 2), getMat('metalDark'), 1.98, -0.01, 0);

    // High-visibility bubble canopy
    const canopy = new THREE.SphereGeometry(0.22, 16, 12);
    canopy.scale(2.3, 0.86, 0.68);
    addMesh(root, canopy, getMat('canopy'), 0.66, 0.18, 0);

    for (const side of [-1, 1]) {
      // Swept trapezoidal main wings + LERX wing roots
      const w = makeSweptWingGeo(1.12, 0.34, 1.48, 0.68, 0.042);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, camo, 0.12, -0.01, side * 0.2);

      // Wing UA yellow-blue roundel
      const rOuter = new THREE.CylinderGeometry(0.15, 0.15, 0.02, 14);
      addMesh(root, rOuter, getMat('uaFlagBlue'), -0.25, 0.03, side * 1.05);
      const rInner = new THREE.CylinderGeometry(0.08, 0.08, 0.026, 12);
      addMesh(root, rInner, getMat('uaFlagYellow'), -0.25, 0.03, side * 1.05);

      // Underwing AASM Hammer ordnance
      const m = new THREE.CylinderGeometry(0.055, 0.055, 0.76, 10);
      m.rotateZ(-Math.PI / 2);
      addMesh(root, m, getMat('aasmOlive'), 0.05, -0.09, side * 0.72);

      // Twin widely spaced engine nacelles & dark nozzles
      const nac = new THREE.CylinderGeometry(0.15, 0.17, 1.45, 14);
      nac.rotateZ(-Math.PI / 2);
      addMesh(root, nac, camo, -0.68, -0.04, side * 0.28);
      const noz = new THREE.CylinderGeometry(0.13, 0.145, 0.28, 14);
      noz.rotateZ(-Math.PI / 2);
      addMesh(root, noz, getMat('metalDark'), -1.48, -0.04, side * 0.28);

      // Swept horizontal tailplane
      const h = makeSweptWingGeo(0.5, 0.18, 0.82, 0.32, 0.032);
      if (side < 0) h.scale(1, 1, -1);
      addMesh(root, h, camo, -1.12, -0.01, side * 0.22);

      // Twin outward-canted vertical tails + white tip + golden trident badge
      const vFin = makeSweptWingGeo(0.66, 0.24, 0.68, 0.34, 0.036);
      addMesh(root, vFin, camo, -1.04, 0.08, side * 0.32, Math.PI / 2 + (side > 0 ? -0.22 : 0.22), 0, 0);
      addMesh(root, new THREE.BoxGeometry(0.24, 0.06, 0.05), getMat('tu160White'), -1.26, 0.74, side * 0.44);
      addMesh(root, new THREE.BoxGeometry(0.14, 0.16, 0.06), getMat('uaFlagYellow'), -1.1, 0.42, side * 0.39);
    }
    return root;
  }

  if (id === 'f16am' || id === 'f16-cap') {
    // F-16AM Fighting Falcon (matching Ф-16.jpg: Have Glass slate grey finish, lighter grey radome + pitot, golden-tinted frameless bubble canopy, chin intake, cropped delta wings with wingtip AIM-9 rails, twin drop tanks + underwing ordnance, tall single vertical fin)
    const hullMat = getMat('f16Grey');
    const noseMat = getMat('f16NoseGrey');
    const fuse = new THREE.CylinderGeometry(0.22, 0.27, 2.25, 18);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.8, 1.06);
    addMesh(root, fuse, hullMat, -0.15, 0, 0);

    // Lighter grey radome & nose pitot needle
    const nose = new THREE.ConeGeometry(0.22, 0.96, 18);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, noseMat, 1.42, -0.02, 0);
    addMesh(root, new THREE.CylinderGeometry(0.008, 0.014, 0.34, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 2.02, -0.02, 0);

    // Golden-tinted teardrop frameless bubble canopy
    const canopy = new THREE.SphereGeometry(0.22, 18, 14);
    canopy.scale(2.45, 0.82, 0.66);
    addMesh(root, canopy, getMat('f16Canopy'), 0.78, 0.16, 0);

    // Signature ventral chin oval air intake
    const chin = new THREE.CylinderGeometry(0.16, 0.18, 0.76, 14);
    chin.rotateZ(-Math.PI / 2);
    chin.scale(1, 0.68, 1.15);
    addMesh(root, chin, hullMat, 0.56, -0.2, 0);
    addMesh(root, new THREE.BoxGeometry(0.06, 0.16, 0.28), getMat('blackCone'), 0.94, -0.2, 0);

    // Cropped delta wings + wingtip missile rails & white AIM-9L missiles + underwing drop tanks
    for (const side of [-1, 1]) {
      const wing = makeSweptWingGeo(1.06, 0.32, 1.46, 0.58, 0.04);
      if (side < 0) wing.scale(1, 1, -1);
      addMesh(root, wing, hullMat, 0.08, -0.02, side * 0.18);

      // Wingtip launcher rail + white AIM-9L Sidewinder
      addMesh(root, new THREE.BoxGeometry(0.56, 0.05, 0.04), getMat('f16NoseGrey'), -0.45, -0.02, side * 1.66);
      const tipM = new THREE.CylinderGeometry(0.036, 0.036, 0.78, 10);
      tipM.rotateZ(-Math.PI / 2);
      addMesh(root, tipM, getMat('sapsanWhite'), -0.35, -0.02, side * 1.7);

      // Underwing external fuel drop tank (silver-grey)
      const tank = new THREE.CylinderGeometry(0.095, 0.095, 1.02, 12);
      tank.rotateZ(-Math.PI / 2);
      addMesh(root, tank, getMat('f16NoseGrey'), -0.05, -0.14, side * 0.56);
      const tankNose = new THREE.ConeGeometry(0.095, 0.28, 12);
      tankNose.rotateZ(-Math.PI / 2);
      addMesh(root, tankNose, getMat('f16NoseGrey'), 0.58, -0.14, side * 0.56);

      // Underwing strike/interceptor ordnance
      const ord = new THREE.CylinderGeometry(0.05, 0.05, 0.74, 10);
      ord.rotateZ(-Math.PI / 2);
      addMesh(root, ord, id === 'f16am' ? getMat('stormShadowWing') : getMat('sapsanWhite'), -0.24, -0.11, side * 0.96);

      // Horizontal tailplane
      const h = makeSweptWingGeo(0.46, 0.18, 0.76, 0.28, 0.03);
      if (side < 0) h.scale(1, 1, -1);
      addMesh(root, h, hullMat, -1.15, -0.02, side * 0.18);
    }

    // Single metallic exhaust nozzle + tall swept vertical tailfin
    const noz = new THREE.CylinderGeometry(0.16, 0.18, 0.34, 16);
    noz.rotateZ(-Math.PI / 2);
    addMesh(root, noz, getMat('metalDark'), -1.42, -0.02, 0);
    const vFin = makeSweptWingGeo(0.76, 0.26, 0.82, 0.38, 0.042);
    addMesh(root, vFin, noseMat, -1.08, 0.1, 0, Math.PI / 2, 0, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.07, 0.06), getMat('uaFlagBlue'), -1.36, 0.72, 0);
    addMesh(root, new THREE.BoxGeometry(0.24, 0.07, 0.06), getMat('uaFlagYellow'), -1.36, 0.65, 0);
    return root;
  }

  if (id === 'su35-cap') {
    // Su-35S (matching Су-35.jpg: sand-ochre / olive-green / charcoal splinter camo, dark nosecone + pitot, bubble canopy, LERX + swept trapezoidal wings + wingtip ECM pods, twin spaced nozzles, twin tall vertical tails)
    const camo = getMat('su35Camo');
    const fuse = new THREE.CylinderGeometry(0.22, 0.28, 2.25, 16);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.72, 1.04);
    addMesh(root, fuse, camo, -0.05, 0.02, 0);

    const nose = new THREE.ConeGeometry(0.21, 1.02, 18);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, getMat('stealthGrey'), 1.54, -0.01, 0);
    addMesh(root, new THREE.CylinderGeometry(0.01, 0.015, 0.34, 8).rotateZ(-Math.PI / 2), getMat('metalDark'), 2.18, -0.01, 0);

    const canopy = new THREE.SphereGeometry(0.22, 16, 12);
    canopy.scale(2.35, 0.82, 0.66);
    addMesh(root, canopy, getMat('canopy'), 0.74, 0.17, 0);

    for (const side of [-1, 1]) {
      const w = makeSweptWingGeo(1.18, 0.32, 1.58, 0.7, 0.042);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, camo, 0.1, -0.01, side * 0.2);

      // Wingtip Sorption-S ECM pods + underwing dark R-77 missiles
      const pod = new THREE.CylinderGeometry(0.04, 0.04, 0.74, 10);
      pod.rotateZ(-Math.PI / 2);
      addMesh(root, pod, camo, -0.56, -0.01, side * 1.78);
      const rBody = new THREE.CylinderGeometry(0.048, 0.048, 0.88, 10);
      rBody.rotateZ(-Math.PI / 2);
      addMesh(root, rBody, getMat('r77Body'), 0.02, -0.1, side * 0.78);

      const nac = new THREE.CylinderGeometry(0.15, 0.17, 1.48, 14);
      nac.rotateZ(-Math.PI / 2);
      addMesh(root, nac, camo, -0.74, -0.04, side * 0.28);
      const noz = new THREE.CylinderGeometry(0.13, 0.15, 0.3, 14);
      noz.rotateZ(-Math.PI / 2);
      addMesh(root, noz, getMat('metalDark'), -1.56, -0.04, side * 0.28);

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
    // MiG-31K / MiG-31BM (matching Миг-31к.jpg & Миг-31БМ.jpg: boxy wide twin intakes, tandem 2-seat cockpit, refueling probe, tall straight twin fins, belly Kinzhal on K / A2A pylons on BM)
    const isK = id === 'mig31k';
    const bodyM = isK ? getMat('airframeGrey') : getMat('mig31Grey');
    const fuse = new THREE.BoxGeometry(2.58, 0.44, 0.64);
    addMesh(root, fuse, bodyM, -0.12, 0.02, 0);

    const nose = new THREE.ConeGeometry(0.24, 1.08, 18);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, isK ? getMat('stealthGrey') : getMat('blackCone'), 1.66, -0.01, 0);
    addMesh(root, new THREE.CylinderGeometry(0.01, 0.016, 0.34, 8).rotateZ(-Math.PI / 2), getMat('silverMetal'), 2.32, -0.01, 0);

    // 2-seat tandem cockpit & refueling probe
    const canopy = new THREE.SphereGeometry(0.21, 16, 12);
    canopy.scale(2.8, 0.76, 0.66);
    addMesh(root, canopy, getMat('canopy'), 0.82, 0.22, 0);
    addMesh(root, new THREE.BoxGeometry(0.38, 0.025, 0.18), getMat('blackCone'), 1.24, 0.22, 0);

    for (const side of [-1, 1]) {
      // Signature wide boxy MiG-31 side intakes
      addMesh(root, new THREE.BoxGeometry(1.18, 0.38, 0.24), bodyM, 0.34, 0.0, side * 0.42);
      addMesh(root, new THREE.BoxGeometry(0.06, 0.32, 0.2), getMat('blackCone'), 0.94, 0.0, side * 0.42);

      // Shoulder-mounted cropped swept wings
      const w = makeSweptWingGeo(1.02, 0.34, 1.38, 0.68, 0.042);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, bodyM, -0.08, 0.12, side * 0.34);

      const h = makeSweptWingGeo(0.56, 0.2, 0.86, 0.38, 0.032);
      if (side < 0) h.scale(1, 1, -1);
      addMesh(root, h, bodyM, -1.24, -0.02, side * 0.24);

      // Tall straight vertical tailfins with dark tip cap
      const vFin = makeSweptWingGeo(0.76, 0.34, 0.82, 0.32, 0.04);
      addMesh(root, vFin, bodyM, -1.16, 0.16, side * 0.36, Math.PI / 2 + (side > 0 ? -0.14 : 0.14), 0, 0);
      addMesh(root, new THREE.BoxGeometry(0.32, 0.07, 0.05), getMat('blackCone'), -1.32, 0.94, side * 0.44);

      // Twin large rear nozzles
      const noz = new THREE.CylinderGeometry(0.15, 0.17, 0.34, 14);
      noz.rotateZ(-Math.PI / 2);
      addMesh(root, noz, getMat('metalDark'), -1.52, -0.02, side * 0.2);

      if (!isK) {
        const rBody = new THREE.CylinderGeometry(0.045, 0.045, 0.92, 10);
        rBody.rotateZ(-Math.PI / 2);
        addMesh(root, rBody, getMat('r77Body'), -0.08, 0.02, side * 0.82);
      }
    }

    if (isK) {
      // Ventral white Kh-47M2 Kinzhal missile matching Кинжал photo
      const kBody = new THREE.CylinderGeometry(0.115, 0.115, 1.42, 14);
      kBody.rotateZ(-Math.PI / 2);
      addMesh(root, kBody, getMat('kinzhalBody'), 0.02, -0.27, 0);
      const kNose = new THREE.ConeGeometry(0.115, 0.46, 14);
      kNose.rotateZ(-Math.PI / 2);
      addMesh(root, kNose, getMat('kinzhalWhite'), 0.92, -0.27, 0);
    }
    return root;
  }

  if (id === 'tu160') {
    // Tu-160 "White Swan" (matching Ту-160.jpg: anti-flash white blended body, long pointed nosecone + chine strakes, wide twin underwing nacelle boxes, long swept wings, T-tail horizontal stabilizer mid-fin)
    const white = getMat('tu160White');
    const fuse = new THREE.CylinderGeometry(0.24, 0.3, 2.85, 18);
    fuse.rotateZ(-Math.PI / 2);
    fuse.scale(1, 0.68, 1.15);
    addMesh(root, fuse, white, -0.1, 0.02, 0);

    const nose = new THREE.ConeGeometry(0.24, 1.28, 18);
    nose.rotateZ(-Math.PI / 2);
    addMesh(root, nose, white, 1.92, -0.01, 0);
    const canopy = new THREE.SphereGeometry(0.22, 16, 12);
    canopy.scale(2.1, 0.66, 0.82);
    addMesh(root, canopy, getMat('canopy'), 1.22, 0.16, 0);

    for (const side of [-1, 1]) {
      // Wide underwing rectangular engine nacelle trunks
      addMesh(root, new THREE.BoxGeometry(1.45, 0.24, 0.32), white, -0.45, -0.12, side * 0.46);
      addMesh(root, new THREE.BoxGeometry(0.06, 0.18, 0.26), getMat('blackCone'), 0.28, -0.12, side * 0.46);
      addMesh(root, new THREE.CylinderGeometry(0.11, 0.12, 0.26, 12).rotateZ(-Math.PI / 2), getMat('metalDark'), -1.24, -0.12, side * 0.46);

      // Long swept-back variable-geometry wings
      const w = makeSweptWingGeo(0.95, 0.26, 2.28, 1.05, 0.044);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, white, 0.12, 0.02, side * 0.24);

      // Signature high-mounted T-tail horizontal stabilizer halfway up the fin
      const ht = makeSweptWingGeo(0.5, 0.16, 0.88, 0.38, 0.03);
      if (side < 0) ht.scale(1, 1, -1);
      addMesh(root, ht, white, -1.48, 0.62, side * 0.04);
    }

    const vFin = makeSweptWingGeo(0.86, 0.26, 0.96, 0.48, 0.045);
    addMesh(root, vFin, white, -1.25, 0.1, 0, Math.PI / 2, 0, 0);
    return root;
  }

  if (id === 'tu95') {
    // Tu-95MS Bear (matching Ту-95мс.webp: brushed aluminium silver fuselage, glass bomber nose + white radome, 35-deg swept high wings, 4 turboprop pods extending forward with contra-rotating black props)
    const silver = getMat('tu95Silver');
    const fuse = new THREE.CylinderGeometry(0.22, 0.26, 3.05, 18);
    fuse.rotateZ(-Math.PI / 2);
    addMesh(root, fuse, silver, -0.12, 0.02, 0);

    const noseGlass = new THREE.SphereGeometry(0.22, 16, 12);
    noseGlass.scale(1.65, 0.85, 0.85);
    addMesh(root, noseGlass, getMat('canopy'), 1.48, 0.04, 0);
    const chinRadome = new THREE.SphereGeometry(0.15, 12, 10);
    chinRadome.scale(1.5, 0.65, 0.82);
    addMesh(root, chinRadome, getMat('tu160White'), 1.42, -0.11, 0);

    for (const side of [-1, 1]) {
      const w = makeSweptWingGeo(0.84, 0.24, 2.35, 1.32, 0.042);
      if (side < 0) w.scale(1, 1, -1);
      addMesh(root, w, silver, 0.24, 0.08, side * 0.18);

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
      const pod = new THREE.CylinderGeometry(0.105, 0.12, 0.76, 12);
      pod.rotateZ(-Math.PI / 2);
      addMesh(root, pod, silver, px, 0.02, pz);
      const spinner = new THREE.ConeGeometry(0.085, 0.22, 12);
      spinner.rotateZ(-Math.PI / 2);
      addMesh(root, spinner, getMat('silverMetal'), px + 0.46, 0.02, pz);
      if (!isTopDown) {
        addMesh(root, new THREE.BoxGeometry(0.03, 0.68, 0.07), getMat('metalDark'), px + 0.36, 0.02, pz);
        addMesh(root, new THREE.BoxGeometry(0.03, 0.07, 0.68), getMat('metalDark'), px + 0.36, 0.02, pz);
      }
    }
    return root;
  }

  // Remaining Russian aircraft: Tu-22M3 (Backfire) & Su-57 (digital blue-grey camo)
  const isSu57 = id === 'su57-x69';
  const skinMat = isSu57 ? getMat('su57Camo') : getMat('airframeGrey');

  const fuse = new THREE.CylinderGeometry(0.22, 0.3, isSu57 ? 2.15 : 2.55, 16);
  fuse.rotateZ(-Math.PI / 2);
  fuse.scale(1, isSu57 ? 0.54 : 0.78, isSu57 ? 1.38 : 0.96);
  addMesh(root, fuse, skinMat, -0.15, 0, 0);

  const nose = new THREE.ConeGeometry(isSu57 ? 0.28 : 0.23, 1.08, 16);
  nose.rotateZ(-Math.PI / 2);
  nose.scale(1, isSu57 ? 0.54 : 0.8, isSu57 ? 1.24 : 0.96);
  addMesh(root, nose, isSu57 ? getMat('tu160White') : skinMat, isSu57 ? 1.38 : 1.56, -0.02, 0);

  const canopy = new THREE.SphereGeometry(0.21, 16, 12);
  canopy.scale(2.55, 0.75, 0.66);
  addMesh(root, canopy, getMat('canopy'), isSu57 ? 0.72 : 0.94, 0.16, 0);

  const wingSpan = isSu57 ? 1.66 : 1.88;
  const wingSweep = isSu57 ? 0.68 : 0.92;
  const wL = makeSweptWingGeo(isSu57 ? 1.08 : 0.92, 0.3, wingSpan, wingSweep, 0.044);
  addMesh(root, wL, skinMat, 0.1, -0.02, 0.2);
  const wR = makeSweptWingGeo(isSu57 ? 1.08 : 0.92, 0.3, wingSpan, wingSweep, 0.044);
  wR.scale(1, 1, -1);
  addMesh(root, wR, skinMat, 0.1, -0.02, -0.2);

  for (const nz of [-0.26, 0.26]) {
    if (!isSu57) {
      // Tu-22M3 large side wedge air intakes
      addMesh(root, new THREE.BoxGeometry(0.92, 0.3, 0.22), skinMat, 0.38, 0.02, nz * 1.45);
      addMesh(root, new THREE.BoxGeometry(0.05, 0.24, 0.18), getMat('blackCone'), 0.84, 0.02, nz * 1.45);
    }
    const nac = new THREE.CylinderGeometry(0.145, 0.165, 1.4, 14);
    nac.rotateZ(-Math.PI / 2);
    addMesh(root, nac, isSu57 ? getMat('stealthGrey') : skinMat, -0.78, -0.04, nz);
    const noz = new THREE.CylinderGeometry(0.125, 0.145, 0.28, 14);
    noz.rotateZ(-Math.PI / 2);
    addMesh(root, noz, getMat('metalDark'), -1.56, -0.04, nz);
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
  } else {
    // Tu-22M3 single tall swept vertical fin + twin underwing red-nosed Kh-22 missiles
    const vFin = makeSweptWingGeo(0.76, 0.24, 0.84, 0.4, 0.042);
    addMesh(root, vFin, skinMat, -1.24, 0.1, 0, Math.PI / 2, 0, 0);
    for (const pz of [-0.72, 0.72]) {
      const mBody = new THREE.CylinderGeometry(0.065, 0.065, 0.92, 10);
      mBody.rotateZ(-Math.PI / 2);
      addMesh(root, mBody, getMat('kh22Body'), -0.05, -0.11, pz);
      const mNose = new THREE.ConeGeometry(0.065, 0.24, 10);
      mNose.rotateZ(-Math.PI / 2);
      addMesh(root, mNose, getMat('redCap'), 0.53, -0.11, pz);
    }
  }

  return root;
}
