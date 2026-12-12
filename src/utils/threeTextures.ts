import * as THREE from 'three';

let cachedAnisotropy = 4;

export function setTextureMaxAnisotropy(maxAniso: number) {
  cachedAnisotropy = Math.max(1, Math.min(8, maxAniso));
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = cachedAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  // Data maps stay in linear space (NoColorSpace)
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = cachedAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function seededRand(seedInit: number) {
  let s = seedInit % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface PbrTextureSet {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  runwayMap: THREE.CanvasTexture;
  runwayBump: THREE.CanvasTexture;
  longRunwayMap: THREE.CanvasTexture;
  longRunwayBump: THREE.CanvasTexture;
  windowFacadeMap: THREE.CanvasTexture;
  windowFacadeBump: THREE.CanvasTexture;
  sovietPanelMap: THREE.CanvasTexture;
  sovietPanelBump: THREE.CanvasTexture;
  corrugatedMap: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
  sootMetalMap: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  roofGravelMap: THREE.CanvasTexture;
  solarMap: THREE.CanvasTexture;
  natoOliveMap: THREE.CanvasTexture;
  uaPixelCamoMap: THREE.CanvasTexture;
  hazardMap: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  railTrackMap: THREE.CanvasTexture;
  po2FenceMap: THREE.CanvasTexture;
  po2FenceBump: THREE.CanvasTexture;
  chainLinkMap: THREE.CanvasTexture;
  turfMap: THREE.CanvasTexture;
  gravelYardMap: THREE.CanvasTexture;
  tankWeatherMap: THREE.CanvasTexture;
  tankWeatherBump: THREE.CanvasTexture;
  smokestackMap: THREE.CanvasTexture;
  camoNetMap: THREE.CanvasTexture;
  camoWoodlandAltMap: THREE.CanvasTexture;
  camoWoodlandCanisterMap: THREE.CanvasTexture;
  uaPixelCamoAltMap: THREE.CanvasTexture;
  vehicleArmorBump: THREE.CanvasTexture;
  tireTreadMap: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  perfMetalMap: THREE.CanvasTexture;
  perfMetalBump: THREE.CanvasTexture;
}

let cachedSet: PbrTextureSet | null = null;

export function getPbrTextureSet(): PbrTextureSet {
  if (cachedSet) return cachedSet;

  // 1. Weathered reinforced concrete apron & slabs (512px w/ tar expansion joints, cracks & dust weathering)
  const [concC, concCtx] = makeCanvas(512, 512);
  const [concBumpC, concBumpCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(101);
    concCtx.fillStyle = '#8b8e8f';
    concCtx.fillRect(0, 0, 512, 512);
    concBumpCtx.fillStyle = '#808080';
    concBumpCtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 6800; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 1 + rng() * 4.5;
      const shade = Math.floor(112 + rng() * 48);
      concCtx.fillStyle = `rgba(${shade + 1}, ${shade}, ${shade - 2}, 0.24)`;
      concCtx.fillRect(x, y, r, r);
      const b = Math.floor(96 + rng() * 64);
      concBumpCtx.fillStyle = `rgba(${b}, ${b}, ${b}, 0.34)`;
      concBumpCtx.fillRect(x, y, r, r);
    }

    // Subtle dusty soil & oil weathering patches
    for (let i = 0; i < 20; i++) {
      const ox = rng() * 512;
      const oy = rng() * 512;
      const or = 12 + rng() * 30;
      const og = concCtx.createRadialGradient(ox, oy, 1, ox, oy, or);
      og.addColorStop(0, i % 2 === 0 ? 'rgba(58, 54, 48, 0.16)' : 'rgba(98, 92, 82, 0.16)');
      og.addColorStop(1, 'rgba(58, 54, 48, 0)');
      concCtx.fillStyle = og;
      concCtx.beginPath();
      concCtx.arc(ox, oy, or, 0, Math.PI * 2);
      concCtx.fill();
    }

    // Bitumen tar expansion seams & hairline cracks
    concCtx.strokeStyle = 'rgba(42, 43, 45, 0.5)';
    concCtx.lineWidth = 2.0;
    concBumpCtx.strokeStyle = '#2c2c2c';
    concBumpCtx.lineWidth = 2.8;
    for (let g = 128; g < 512; g += 128) {
      concCtx.beginPath();
      concCtx.moveTo(g, 0);
      concCtx.lineTo(g, 512);
      concCtx.moveTo(0, g);
      concCtx.lineTo(512, g);
      concCtx.stroke();

      concBumpCtx.beginPath();
      concBumpCtx.moveTo(g, 0);
      concBumpCtx.lineTo(g, 512);
      concBumpCtx.moveTo(0, g);
      concBumpCtx.lineTo(512, g);
      concBumpCtx.stroke();
    }
  }

  // 2. Weathered post-Soviet matte gray asphalt with aggregate grain & cracks
  const [aspC, aspCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(202);
    aspCtx.fillStyle = '#3c4045';
    aspCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8600; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const v = Math.floor(42 + rng() * 44);
      aspCtx.fillStyle = `rgba(${v + 1}, ${v + 1}, ${v}, 0.42)`;
      aspCtx.fillRect(x, y, 1.9, 1.9);
    }
    // Dusty tire & weathered patch stains
    for (let p = 0; p < 10; p++) {
      const px = rng() * 512;
      const py = rng() * 512;
      const pr = 16 + rng() * 34;
      const pg = aspCtx.createRadialGradient(px, py, 2, px, py, pr);
      pg.addColorStop(0, 'rgba(72, 74, 72, 0.22)');
      pg.addColorStop(1, 'rgba(72, 74, 72, 0)');
      aspCtx.fillStyle = pg;
      aspCtx.beginPath();
      aspCtx.arc(px, py, pr, 0, Math.PI * 2);
      aspCtx.fill();
    }
    // Hairline cracks + bitumen repair seams
    aspCtx.strokeStyle = 'rgba(20, 22, 24, 0.65)';
    aspCtx.lineWidth = 1.4;
    for (let c = 0; c < 14; c++) {
      let cx = rng() * 512;
      let cy = rng() * 512;
      aspCtx.beginPath();
      aspCtx.moveTo(cx, cy);
      for (let s = 0; s < 7; s++) {
        cx += (rng() - 0.5) * 42;
        cy += (rng() - 0.5) * 42;
        aspCtx.lineTo(cx, cy);
      }
      aspCtx.stroke();
    }
  }

  // 3. Eastern-European PAG ribbed gray concrete slab runway with black bitumen seams, worn markings & launch/starter line
  const [rwC, rwCtx] = makeCanvas(512, 256);
  const [rwBumpC, rwBumpCtx] = makeCanvas(512, 256);
  {
    const rng = seededRand(303);
    rwCtx.fillStyle = '#828582';
    rwCtx.fillRect(0, 0, 512, 256);
    rwBumpCtx.fillStyle = '#a8a8a8';
    rwBumpCtx.fillRect(0, 0, 512, 256);

    // Individual PAG-14 concrete slab variation & aggregate weathering
    const cols = 16;
    const rows = 8;
    const cw = 512 / cols;
    const ch = 256 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const shade = Math.floor(118 + rng() * 24);
        rwCtx.fillStyle = `rgb(${shade + 1}, ${shade + 1}, ${shade - 2})`;
        rwCtx.fillRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
      }
    }
    // Fine corrugated ribbing across PAG concrete slabs
    for (let y = 0; y < 256; y += 4) {
      rwCtx.fillStyle = y % 8 === 0 ? 'rgba(40, 42, 40, 0.08)' : 'rgba(220, 222, 218, 0.06)';
      rwCtx.fillRect(0, y, 512, 2);
      rwBumpCtx.fillStyle = y % 8 === 0 ? '#747474' : '#cccccc';
      rwBumpCtx.fillRect(0, y, 512, 2);
    }
    // Dust & concrete patina noise
    for (let i = 0; i < 4200; i++) {
      const v = Math.floor(88 + rng() * 58);
      rwCtx.fillStyle = `rgba(${v}, ${v}, ${v - 3}, 0.25)`;
      rwCtx.fillRect(rng() * 512, rng() * 256, 2.2, 2.2);
    }
    // Crisp black bitumen tar expansion seams between PAG slabs
    rwCtx.strokeStyle = 'rgba(22, 23, 24, 0.85)';
    rwCtx.lineWidth = 2;
    rwBumpCtx.strokeStyle = '#242424';
    rwBumpCtx.lineWidth = 2.6;
    for (let x = 0; x <= 512; x += cw) {
      rwCtx.beginPath();
      rwCtx.moveTo(x, 0);
      rwCtx.lineTo(x, 256);
      rwCtx.stroke();
      rwBumpCtx.beginPath();
      rwBumpCtx.moveTo(x, 0);
      rwBumpCtx.lineTo(x, 256);
      rwBumpCtx.stroke();
    }
    for (let y = 0; y <= 256; y += ch) {
      rwCtx.beginPath();
      rwCtx.moveTo(0, y);
      rwCtx.lineTo(512, y);
      rwCtx.stroke();
      rwBumpCtx.beginPath();
      rwBumpCtx.moveTo(0, y);
      rwBumpCtx.lineTo(512, y);
      rwBumpCtx.stroke();
    }

    // Worn faded white side boundary strips & threshold piano keys
    rwCtx.fillStyle = 'rgba(218, 218, 210, 0.68)';
    rwCtx.fillRect(6, 12, 500, 5);
    rwCtx.fillRect(6, 239, 500, 5);
    for (const tx of [14, 470]) {
      for (let y = 26; y <= 214; y += 22) {
        rwCtx.fillRect(tx, y, 26, 11);
      }
    }
    // Worn runway numbers 08 / 26
    rwCtx.save();
    rwCtx.fillStyle = 'rgba(214, 215, 208, 0.66)';
    rwCtx.font = '800 30px "JetBrains Mono", monospace';
    rwCtx.textAlign = 'center';
    rwCtx.textBaseline = 'middle';
    rwCtx.translate(64, 128);
    rwCtx.rotate(-Math.PI / 2);
    rwCtx.fillText('08', 0, 0);
    rwCtx.restore();
    rwCtx.save();
    rwCtx.fillStyle = 'rgba(214, 215, 208, 0.66)';
    rwCtx.font = '800 30px "JetBrains Mono", monospace';
    rwCtx.textAlign = 'center';
    rwCtx.textBaseline = 'middle';
    rwCtx.translate(448, 128);
    rwCtx.rotate(Math.PI / 2);
    rwCtx.fillText('26', 0, 0);
    rwCtx.restore();

    // Стартовая / пусковая линия (muted ochre-yellow launch centerline & threshold starter bar)
    rwCtx.fillStyle = 'rgba(196, 152, 56, 0.85)';
    rwCtx.fillRect(88, 28, 6, 200); // стартовая линия у порога 08
    rwCtx.fillRect(418, 28, 6, 200); // стартовая линия у порога 26
    for (let x = 96; x <= 406; x += 34) {
      rwCtx.fillStyle = 'rgba(216, 216, 208, 0.72)';
      rwCtx.fillRect(x, 124, 20, 7);
    }
    // Continuous muted-ochre launch/takeoff guidance line along centerline
    rwCtx.fillStyle = 'rgba(192, 146, 52, 0.75)';
    rwCtx.fillRect(94, 126.5, 324, 3);

    // Rubber touchdown tire skid streaks & exhaust soot wear
    rwCtx.fillStyle = 'rgba(24, 25, 26, 0.34)';
    rwCtx.fillRect(68, 96, 118, 14);
    rwCtx.fillRect(68, 146, 118, 14);
    rwCtx.fillRect(326, 96, 118, 14);
    rwCtx.fillRect(326, 146, 118, 14);
    // Scattered chipped wear speckles over paint lines
    for (let i = 0; i < 600; i++) {
      rwCtx.fillStyle = 'rgba(130, 133, 130, 0.42)';
      rwCtx.fillRect(rng() * 512, rng() * 256, 3, 2);
    }
  }

  // 3b. Long-aspect (1024×160) PAG ribbed concrete slab runway for the tactical map airfield
  const [lrwC, lrwCtx] = makeCanvas(1024, 160);
  const [lrwBumpC, lrwBumpCtx] = makeCanvas(1024, 160);
  {
    const rng = seededRand(313);
    lrwCtx.fillStyle = '#7e817e';
    lrwCtx.fillRect(0, 0, 1024, 160);
    lrwBumpCtx.fillStyle = '#a8a8a8';
    lrwBumpCtx.fillRect(0, 0, 1024, 160);

    const cols = 32;
    const rows = 5;
    const cw = 1024 / cols;
    const ch = 160 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const shade = Math.floor(114 + rng() * 24);
        lrwCtx.fillStyle = `rgb(${shade + 1}, ${shade + 1}, ${shade - 2})`;
        lrwCtx.fillRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
      }
    }
    for (let y = 0; y < 160; y += 3) {
      lrwCtx.fillStyle = y % 6 === 0 ? 'rgba(38, 40, 38, 0.08)' : 'rgba(220, 222, 218, 0.05)';
      lrwCtx.fillRect(0, y, 1024, 1.5);
      lrwBumpCtx.fillStyle = y % 6 === 0 ? '#767676' : '#cccccc';
      lrwBumpCtx.fillRect(0, y, 1024, 1.5);
    }
    for (let i = 0; i < 5200; i++) {
      const v = Math.floor(86 + rng() * 56);
      lrwCtx.fillStyle = `rgba(${v}, ${v}, ${v - 3}, 0.24)`;
      lrwCtx.fillRect(rng() * 1024, rng() * 160, 2, 2);
    }
    // Black bitumen tar expansion seams between PAG slabs
    lrwCtx.strokeStyle = 'rgba(20, 22, 23, 0.86)';
    lrwCtx.lineWidth = 1.8;
    lrwBumpCtx.strokeStyle = '#222222';
    lrwBumpCtx.lineWidth = 2.2;
    for (let x = 0; x <= 1024; x += cw) {
      lrwCtx.beginPath();
      lrwCtx.moveTo(x, 0);
      lrwCtx.lineTo(x, 160);
      lrwCtx.stroke();
      lrwBumpCtx.beginPath();
      lrwBumpCtx.moveTo(x, 0);
      lrwBumpCtx.lineTo(x, 160);
      lrwBumpCtx.stroke();
    }
    for (let y = 0; y <= 160; y += ch) {
      lrwCtx.beginPath();
      lrwCtx.moveTo(0, y);
      lrwCtx.lineTo(1024, y);
      lrwCtx.stroke();
      lrwBumpCtx.beginPath();
      lrwBumpCtx.moveTo(0, y);
      lrwBumpCtx.lineTo(1024, y);
      lrwBumpCtx.stroke();
    }

    // Worn faded white side edges & threshold piano keys
    lrwCtx.fillStyle = 'rgba(222, 224, 216, 0.72)';
    lrwCtx.fillRect(8, 8, 1008, 4.5);
    lrwCtx.fillRect(8, 147.5, 1008, 4.5);
    for (const tx of [14, 978]) {
      for (let y = 18; y <= 134; y += 16) {
        lrwCtx.fillRect(tx, y, 32, 8);
      }
    }

    // Runway numbers 08 / 26
    lrwCtx.save();
    lrwCtx.fillStyle = 'rgba(222, 224, 218, 0.74)';
    lrwCtx.font = '800 28px "JetBrains Mono", monospace';
    lrwCtx.textAlign = 'center';
    lrwCtx.textBaseline = 'middle';
    lrwCtx.translate(74, 80);
    lrwCtx.rotate(-Math.PI / 2);
    lrwCtx.fillText('08', 0, 0);
    lrwCtx.restore();
    lrwCtx.save();
    lrwCtx.fillStyle = 'rgba(222, 224, 218, 0.74)';
    lrwCtx.font = '800 28px "JetBrains Mono", monospace';
    lrwCtx.textAlign = 'center';
    lrwCtx.textBaseline = 'middle';
    lrwCtx.translate(950, 80);
    lrwCtx.rotate(Math.PI / 2);
    lrwCtx.fillText('26', 0, 0);
    lrwCtx.restore();

    // Aiming point blocks
    lrwCtx.fillStyle = 'rgba(222, 224, 218, 0.68)';
    for (const ax of [136, 864]) {
      lrwCtx.fillRect(ax, 36, 24, 12);
      lrwCtx.fillRect(ax, 112, 24, 12);
    }

    // Starter / launch threshold bars & muted ochre takeoff guidance line
    lrwCtx.fillStyle = 'rgba(196, 152, 56, 0.88)';
    lrwCtx.fillRect(102, 18, 6, 124);
    lrwCtx.fillRect(916, 18, 6, 124);
    lrwCtx.fillStyle = 'rgba(194, 148, 52, 0.82)';
    lrwCtx.fillRect(108, 78.5, 808, 3);

    // Centerline dashed white markings
    for (let x = 114; x <= 892; x += 34) {
      lrwCtx.fillStyle = 'rgba(224, 226, 220, 0.78)';
      lrwCtx.fillRect(x, 77, 19, 6);
    }

    // Touchdown rubber skid streaks
    lrwCtx.fillStyle = 'rgba(22, 23, 25, 0.36)';
    lrwCtx.fillRect(94, 56, 145, 11);
    lrwCtx.fillRect(94, 93, 145, 11);
    lrwCtx.fillRect(785, 56, 145, 11);
    lrwCtx.fillRect(785, 93, 145, 11);

    // Paint wear speckles
    for (let i = 0; i < 900; i++) {
      lrwCtx.fillStyle = 'rgba(128, 131, 128, 0.38)';
      lrwCtx.fillRect(rng() * 1024, rng() * 160, 2.8, 2);
    }
  }

  // 4. Industrial / Admin muted architectural window facade (natural daylight, zero neon saturation)
  const [winC, winCtx] = makeCanvas(512, 512);
  const [winBumpC, winBumpCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(404);
    winCtx.fillStyle = '#9ca1a4';
    winCtx.fillRect(0, 0, 512, 512);
    winBumpCtx.fillStyle = '#dcdcdc';
    winBumpCtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 2400; i++) {
      const sh = Math.floor(136 + rng() * 34);
      winCtx.fillStyle = `rgba(${sh},${sh + 1},${sh + 2},0.22)`;
      winCtx.fillRect(rng() * 512, rng() * 512, 3, 3);
    }

    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      winCtx.fillStyle = '#858a8e';
      winCtx.fillRect(0, y, 512, 8);
      winCtx.fillStyle = '#686d72';
      winCtx.fillRect(0, y + 58, 512, 6);
      winBumpCtx.fillStyle = '#a0a0a0';
      winBumpCtx.fillRect(0, y + 59, 512, 4);

      for (let col = 0; col < 8; col++) {
        const x = col * 64 + 10;
        const wy = y + 14;
        winCtx.fillStyle = 'rgba(54, 58, 62, 0.42)';
        winCtx.fillRect(col * 64, y, 2, 64);

        const grad = winCtx.createLinearGradient(x, wy, x + 44, wy + 38);
        if (rng() > 0.65) {
          grad.addColorStop(0, '#5a6872');
          grad.addColorStop(1, '#364149');
        } else {
          grad.addColorStop(0, '#445058');
          grad.addColorStop(1, '#262e34');
        }
        winCtx.fillStyle = grad;
        winCtx.fillRect(x, wy, 44, 38);

        if (rng() > 0.45) {
          winCtx.fillStyle = 'rgba(216, 214, 206, 0.16)';
          winCtx.fillRect(x + 2, wy + 2, 13, 34);
        }

        const isWood = rng() > 0.7;
        winCtx.strokeStyle = isWood ? '#6b4e38' : '#c8ccd0';
        winCtx.lineWidth = 2.4;
        winCtx.strokeRect(x + 1, wy + 1, 42, 36);
        winCtx.fillStyle = isWood ? '#6b4e38' : '#c8ccd0';
        winCtx.fillRect(x + 21, wy, 2.2, 38);
        winCtx.fillRect(x + 2, wy + 13, 40, 2);
        winCtx.fillStyle = '#52575c';
        winCtx.fillRect(x - 2, wy + 38, 48, 4);

        winBumpCtx.fillStyle = '#444444';
        winBumpCtx.fillRect(x, wy, 44, 38);
      }
    }
  }

  // 4b. Authentic Post-Soviet 9-Story Panel Apartment Facade (precast slabs, mixed wooden/PVC frames & rain stains)
  const [spC, spCtx] = makeCanvas(512, 512);
  const [spBumpC, spBumpCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(4404);
    spCtx.fillStyle = '#979893';
    spCtx.fillRect(0, 0, 512, 512);
    spBumpCtx.fillStyle = '#d4d4d4';
    spBumpCtx.fillRect(0, 0, 512, 512);

    // Subtle weathered concrete aggregate & slab discoloration
    for (let i = 0; i < 4200; i++) {
      const sh = Math.floor(128 + rng() * 44);
      spCtx.fillStyle = `rgba(${sh + 2},${sh},${sh - 4},0.22)`;
      spCtx.fillRect(rng() * 512, rng() * 512, 3, 3);
    }
    // Vertical concrete rain-streak weathering under seams
    for (let s = 0; s < 24; s++) {
      const sx = rng() * 512;
      const sy = rng() * 420;
      const sg = spCtx.createLinearGradient(sx, sy, sx, sy + 64);
      sg.addColorStop(0, 'rgba(64, 65, 62, 0.24)');
      sg.addColorStop(1, 'rgba(64, 65, 62, 0)');
      spCtx.fillStyle = sg;
      spCtx.fillRect(sx, sy, 8 + rng() * 14, 64);
    }

    // 9 stories vertically across 512px (~56.8px each), 8 bays horizontally (64px each)
    const rowH = 512 / 9;
    for (let row = 0; row < 9; row++) {
      const y = row * rowH;
      // Precast horizontal panel joint
      spCtx.fillStyle = 'rgba(54, 56, 54, 0.56)';
      spCtx.fillRect(0, y, 512, 2.2);
      spBumpCtx.fillStyle = '#555555';
      spBumpCtx.fillRect(0, y, 512, 2.6);

      for (let col = 0; col < 8; col++) {
        const x = col * 64;
        // Vertical precast seam
        spCtx.fillStyle = 'rgba(52, 54, 52, 0.52)';
        spCtx.fillRect(x, y, 2, rowH);
        spBumpCtx.fillStyle = '#555555';
        spBumpCtx.fillRect(x, y, 2.4, rowH);

        const wx = x + 11;
        const wy = y + 11;
        const ww = 42;
        const wh = 31;

        // Window glass muted gray-slate reflection (natural overcast sky, warm interior curtains occasionally)
        const tintRoll = rng();
        const grad = spCtx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        if (tintRoll > 0.8) {
          grad.addColorStop(0, '#6e695c');
          grad.addColorStop(1, '#443f35');
        } else if (tintRoll > 0.42) {
          grad.addColorStop(0, '#4f5e68');
          grad.addColorStop(1, '#2b353c');
        } else {
          grad.addColorStop(0, '#3a454d');
          grad.addColorStop(1, '#1f262c');
        }
        spCtx.fillStyle = grad;
        spCtx.fillRect(wx, wy, ww, wh);

        // Curtains inside room
        if (rng() > 0.35) {
          spCtx.fillStyle = rng() > 0.5 ? 'rgba(205, 198, 182, 0.28)' : 'rgba(148, 140, 128, 0.25)';
          spCtx.fillRect(wx + 2, wy + 2, 13, wh - 4);
        }

        // Mixed Soviet wooden frames (brown/chipped off-white) & modern white PVC
        const frameType = rng();
        const frameColor =
          frameType > 0.52 ? '#d2d4d2' : frameType > 0.2 ? '#78573f' : '#b7b2a4';
        spCtx.strokeStyle = frameColor;
        spCtx.lineWidth = 2.2;
        spCtx.strokeRect(wx + 1, wy + 1, ww - 2, wh - 2);
        spCtx.fillStyle = frameColor;
        spCtx.fillRect(wx + ww * 0.5 - 1, wy, 2.2, wh);
        if (ww > 34) spCtx.fillRect(wx + 2, wy + 11, ww - 4, 1.8);

        // Concrete windowsill + drip streak
        spCtx.fillStyle = '#5c5f5d';
        spCtx.fillRect(wx - 2, wy + wh, ww + 4, 3.2);
        spCtx.fillStyle = 'rgba(48, 50, 48, 0.22)';
        spCtx.fillRect(wx, wy + wh + 3, ww, 5);

        spBumpCtx.fillStyle = '#3d3d3d';
        spBumpCtx.fillRect(wx, wy, ww, wh);
      }
    }
  }

  // 5. Matte dusty corrugated industrial steel cladding (512px)
  const [corC, corCtx] = makeCanvas(512, 512);
  const [corBumpC, corBumpCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(505);
    for (let x = 0; x < 512; x += 12) {
      const g = corCtx.createLinearGradient(x, 0, x + 12, 0);
      g.addColorStop(0, '#5e6469');
      g.addColorStop(0.45, '#7c8389');
      g.addColorStop(1, '#4c5257');
      corCtx.fillStyle = g;
      corCtx.fillRect(x, 0, 12, 512);

      const bg = corBumpCtx.createLinearGradient(x, 0, x + 12, 0);
      bg.addColorStop(0, '#4a4a4a');
      bg.addColorStop(0.5, '#e6e6e6');
      bg.addColorStop(1, '#4a4a4a');
      corBumpCtx.fillStyle = bg;
      corBumpCtx.fillRect(x, 0, 12, 512);
    }
    corCtx.strokeStyle = 'rgba(24, 26, 28, 0.42)';
    corCtx.lineWidth = 2;
    for (let y = 128; y < 512; y += 128) {
      corCtx.beginPath();
      corCtx.moveTo(0, y);
      corCtx.lineTo(512, y);
      corCtx.stroke();
    }
    for (let i = 0; i < 1400; i++) {
      corCtx.fillStyle = `rgba(68, 46, 32, ${0.06 + rng() * 0.12})`;
      corCtx.fillRect(rng() * 512, rng() * 512, 5 + rng() * 14, 2.5);
    }
  }

  // 5b. Soot-darkened industrial mill cladding for metallurgy & boiler houses
  const [sootC, sootCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(5505);
    sootCtx.fillStyle = '#3a3d40';
    sootCtx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 16) {
      const g = sootCtx.createLinearGradient(x, 0, x + 16, 0);
      g.addColorStop(0, '#33363a');
      g.addColorStop(0.5, '#484c50');
      g.addColorStop(1, '#2b2e32');
      sootCtx.fillStyle = g;
      sootCtx.fillRect(x, 0, 16, 512);
    }
    // Vertical soot & oxidized rust grime
    for (let i = 0; i < 65; i++) {
      const sx = rng() * 512;
      const sy = rng() * 440;
      const sg = sootCtx.createLinearGradient(sx, sy, sx, sy + 90);
      sg.addColorStop(0, i % 3 === 0 ? 'rgba(92, 52, 34, 0.25)' : 'rgba(18, 19, 20, 0.34)');
      sg.addColorStop(1, 'rgba(18, 19, 20, 0)');
      sootCtx.fillStyle = sg;
      sootCtx.fillRect(sx, sy, 10 + rng() * 24, 90);
    }
  }

  // 6. Weathered Eastern-European red-brown industrial brick masonry (512px)
  const [brkC, brkCtx] = makeCanvas(512, 512);
  const [brkBumpC, brkBumpCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(606);
    brkCtx.fillStyle = '#736c64';
    brkCtx.fillRect(0, 0, 512, 512);
    brkBumpCtx.fillStyle = '#383838';
    brkBumpCtx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 32; row++) {
      const y = row * 16;
      const offset = (row % 2) * 16;
      for (let col = -1; col < 17; col++) {
        const x = col * 32 + offset;
        const r = Math.floor(108 + rng() * 42);
        const g = Math.floor(54 + rng() * 22);
        const b = Math.floor(42 + rng() * 16);
        brkCtx.fillStyle = `rgb(${r},${g},${b})`;
        brkCtx.fillRect(x + 1.5, y + 1.5, 29, 13);
        const bv = Math.floor(155 + rng() * 65);
        brkBumpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        brkBumpCtx.fillRect(x + 1.5, y + 1.5, 29, 13);
      }
    }
    // Dust & moisture patina near joints
    for (let i = 0; i < 900; i++) {
      brkCtx.fillStyle = `rgba(48, 44, 40, ${0.06 + rng() * 0.1})`;
      brkCtx.fillRect(rng() * 512, rng() * 512, 6, 6);
    }
  }

  // 6b. Bitumen & gravel rooftop membrane texture (ruberoid tar strips)
  const [rgC, rgCtx] = makeCanvas(256, 256);
  {
    const rng = seededRand(656);
    rgCtx.fillStyle = '#43464b';
    rgCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3800; i++) {
      const v = Math.floor(46 + rng() * 42);
      rgCtx.fillStyle = `rgb(${v},${v},${v + 1})`;
      rgCtx.fillRect(rng() * 256, rng() * 256, 2, 2);
    }
    rgCtx.strokeStyle = 'rgba(20, 21, 23, 0.58)';
    rgCtx.lineWidth = 2;
    for (let y = 32; y < 256; y += 32) {
      rgCtx.beginPath();
      rgCtx.moveTo(0, y);
      rgCtx.lineTo(256, y);
      rgCtx.stroke();
    }
  }

  // 6c. Muted photovoltaic solar panel grid texture
  const [solC, solCtx] = makeCanvas(256, 256);
  {
    solCtx.fillStyle = '#1b2938';
    solCtx.fillRect(0, 0, 256, 256);
    solCtx.strokeStyle = '#7c8fa3';
    solCtx.lineWidth = 1.4;
    for (let x = 0; x <= 256; x += 32) {
      solCtx.beginPath();
      solCtx.moveTo(x, 0);
      solCtx.lineTo(x, 256);
      solCtx.stroke();
    }
    for (let y = 0; y <= 256; y += 64) {
      solCtx.beginPath();
      solCtx.moveTo(0, y);
      solCtx.lineTo(256, y);
      solCtx.stroke();
    }
  }

  // 7. 4-Tone Military Woodland Camouflage (#3b472b olive, #596144 khaki, #3d3226 brown, #1e201d black)
  const buildWoodlandCamoCanvas = (seedNum: number, canisterLines = false): HTMLCanvasElement => {
    const [c, ctx] = makeCanvas(512, 512);
    const rng = seededRand(seedNum);
    ctx.fillStyle = '#3b472b'; // Base olive green
    ctx.fillRect(0, 0, 512, 512);
    const blobColors = [
      { col: '#596144', count: 32, rMin: 28, rMax: 74 }, // Khaki
      { col: '#3d3226', count: 26, rMin: 24, rMax: 62 }, // Dark brown
      { col: '#1e201d', count: 20, rMin: 16, rMax: 46 }, // Matte black
      { col: '#3b472b', count: 14, rMin: 18, rMax: 42 }, // Olive breakup
    ];
    for (const layer of blobColors) {
      ctx.fillStyle = layer.col;
      for (let b = 0; b < layer.count; b++) {
        const cx = rng() * 512;
        const cy = rng() * 512;
        const rx = layer.rMin + rng() * (layer.rMax - layer.rMin);
        const ry = rx * (0.46 + rng() * 0.48);
        const rot = rng() * Math.PI * 2;
        for (const ox of [-512, 0, 512]) {
          for (const oy of [-512, 0, 512]) {
            const px = cx + ox;
            const py = cy + oy;
            if (px < -100 || px > 612 || py < -100 || py > 612) continue;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(rot);
            ctx.beginPath();
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2;
              const j = 0.7 + (Math.sin(k * 2.9 + b * 1.7 + seedNum * 0.1) + 1) * 0.23;
              const vx = Math.cos(a) * rx * j;
              const vy = Math.sin(a) * ry * j;
              if (k === 0) ctx.moveTo(vx, vy);
              else ctx.lineTo(vx, vy);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }
    // Matte dust & field wear grain
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(116, 114, 90, 0.14)' : 'rgba(18, 19, 16, 0.18)';
      ctx.fillRect(rng() * 512, rng() * 512, 2 + rng() * 4, 2 + rng() * 4);
    }
    // Armor plate panel seams & corner rivets
    ctx.strokeStyle = 'rgba(14, 16, 13, 0.62)';
    ctx.lineWidth = 2.0;
    if (canisterLines) {
      for (let y = 0; y < 512; y += 85) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(205, 196, 168, 0.42)';
      ctx.fillRect(44, 190, 62, 6);
      ctx.fillRect(280, 360, 48, 6);
    } else {
      for (let x = 0; x < 512; x += 128) {
        for (let y = 0; y < 512; y += 128) {
          ctx.strokeRect(x, y, 128, 128);
          ctx.fillStyle = 'rgba(20, 22, 18, 0.72)';
          for (const [rx, ry] of [
            [x + 8, y + 8],
            [x + 120, y + 8],
            [x + 8, y + 120],
            [x + 120, y + 120],
          ]) {
            ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
          }
        }
      }
    }
    return c;
  };
  const olC = buildWoodlandCamoCanvas(707, false);
  const olAltC = buildWoodlandCamoCanvas(1709, false);
  const olCanC = buildWoodlandCamoCanvas(2711, true);

  // 8. Ukrainian ZSU Digital Pixel Camouflage (#3b472b, #596144, #3d3226, #1e201d)
  const buildPixelCamoCanvas = (seedNum: number): HTMLCanvasElement => {
    const [c, ctx] = makeCanvas(512, 512);
    const rng = seededRand(seedNum);
    ctx.fillStyle = '#596144'; // Khaki base
    ctx.fillRect(0, 0, 512, 512);
    const tones = ['#3b472b', '#3d3226', '#1e201d', '#4b5539', '#676e50'];
    for (let y = 0; y < 512; y += 12) {
      for (let x = 0; x < 512; x += 12) {
        if (rng() > 0.32) {
          ctx.fillStyle = tones[Math.floor(rng() * tones.length)];
          ctx.fillRect(x, y, 12 + Math.floor(rng() * 3) * 12, 12 + Math.floor(rng() * 2) * 12);
        }
      }
    }
    // Fine matte field patina & panel seams
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(95, 96, 78, 0.12)' : 'rgba(18, 19, 16, 0.16)';
      ctx.fillRect(rng() * 512, rng() * 512, 3, 3);
    }
    ctx.strokeStyle = 'rgba(14, 16, 13, 0.55)';
    ctx.lineWidth = 1.8;
    for (let x = 0; x < 512; x += 128) {
      for (let y = 0; y < 512; y += 128) {
        ctx.strokeRect(x, y, 128, 128);
      }
    }
    return c;
  };
  const pxC = buildPixelCamoCanvas(808);
  const pxAltC = buildPixelCamoCanvas(1819);

  // 9. Muted industrial ochre/charcoal hazard stripes
  const [hzC, hzCtx] = makeCanvas(128, 128);
  {
    hzCtx.fillStyle = '#b98924';
    hzCtx.fillRect(0, 0, 128, 128);
    hzCtx.fillStyle = '#202327';
    for (let i = -128; i < 256; i += 32) {
      hzCtx.beginPath();
      hzCtx.moveTo(i, 0);
      hzCtx.lineTo(i + 16, 0);
      hzCtx.lineTo(i + 144, 128);
      hzCtx.lineTo(i + 128, 128);
      hzCtx.closePath();
      hzCtx.fill();
    }
  }

  // 10. Natural muted river / harbor water with ripples
  const [wtC, wtCtx] = makeCanvas(256, 256);
  const [wtBumpC, wtBumpCtx] = makeCanvas(256, 256);
  {
    const rng = seededRand(909);
    const wg = wtCtx.createLinearGradient(0, 0, 256, 256);
    wg.addColorStop(0, '#223b49');
    wg.addColorStop(1, '#2b4958');
    wtCtx.fillStyle = wg;
    wtCtx.fillRect(0, 0, 256, 256);
    wtBumpCtx.fillStyle = '#808080';
    wtBumpCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 240; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const w = 14 + rng() * 26;
      wtCtx.strokeStyle = `rgba(170, 198, 212, ${0.06 + rng() * 0.11})`;
      wtCtx.lineWidth = 1.1;
      wtCtx.beginPath();
      wtCtx.moveTo(x, y);
      wtCtx.quadraticCurveTo(x + w * 0.5, y - 2, x + w, y);
      wtCtx.stroke();

      wtBumpCtx.strokeStyle = `rgba(205, 205, 205, ${0.22 + rng() * 0.22})`;
      wtBumpCtx.lineWidth = 1.6;
      wtBumpCtx.beginPath();
      wtBumpCtx.moveTo(x, y);
      wtBumpCtx.lineTo(x + w, y);
      wtBumpCtx.stroke();
    }
  }

  // 11. Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  {
    const g = shCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
    g.addColorStop(0, 'rgba(5, 7, 10, 0.72)');
    g.addColorStop(0.55, 'rgba(5, 7, 10, 0.42)');
    g.addColorStop(1, 'rgba(5, 7, 10, 0)');
    shCtx.fillStyle = g;
    shCtx.fillRect(0, 0, 128, 128);
  }

  // 12. Ballast + wooden sleeper ties + dual weathered steel rail trackbed
  const [rlC, rlCtx] = makeCanvas(256, 128);
  {
    const rng = seededRand(1111);
    rlCtx.fillStyle = '#5a534c';
    rlCtx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 2000; i++) {
      const v = Math.floor(66 + rng() * 54);
      rlCtx.fillStyle = `rgb(${v},${v - 4},${v - 8})`;
      rlCtx.fillRect(rng() * 256, rng() * 128, 2.2, 2.2);
    }
    // Creosote wooden ties
    rlCtx.fillStyle = '#332820';
    for (let x = 4; x < 256; x += 14) {
      rlCtx.fillRect(x, 18, 6.5, 92);
    }
    // Rusty rail base + polished steel top crown
    rlCtx.fillStyle = '#6b4d3b';
    rlCtx.fillRect(0, 31, 256, 6);
    rlCtx.fillRect(0, 90, 256, 6);
    rlCtx.fillStyle = '#adb4bc';
    rlCtx.fillRect(0, 33, 256, 2.2);
    rlCtx.fillRect(0, 92, 256, 2.2);
  }

  // 13. Soviet PO-2 Diamond Concrete Fence Texture (signature post-Soviet diamond relief slab)
  const [poC, poCtx] = makeCanvas(256, 128);
  const [poBumpC, poBumpCtx] = makeCanvas(256, 128);
  {
    const rng = seededRand(1313);
    poCtx.fillStyle = '#8f918d';
    poCtx.fillRect(0, 0, 256, 128);
    poBumpCtx.fillStyle = '#707070';
    poBumpCtx.fillRect(0, 0, 256, 128);

    // Grain noise
    for (let i = 0; i < 1500; i++) {
      const v = Math.floor(118 + rng() * 44);
      poCtx.fillStyle = `rgba(${v},${v},${v - 2},0.25)`;
      poCtx.fillRect(rng() * 256, rng() * 128, 2, 2);
    }
    // Top cap beam & muddy base strip
    poCtx.fillStyle = '#9b9d98';
    poCtx.fillRect(0, 0, 256, 16);
    poCtx.fillStyle = '#68675f';
    poCtx.fillRect(0, 108, 256, 20);
    poBumpCtx.fillStyle = '#d0d0d0';
    poBumpCtx.fillRect(0, 0, 256, 16);

    // 4×2 chamfered PO-2 diamonds across panel
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const cx = 32 + c * 64;
        const cy = 40 + r * 42;
        const drawDia = (ctx: CanvasRenderingContext2D, fill: string, shadow: string) => {
          ctx.fillStyle = shadow;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 17);
          ctx.lineTo(cx + 26, cy);
          ctx.lineTo(cx, cy + 17);
          ctx.lineTo(cx - 26, cy);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 13);
          ctx.lineTo(cx + 21, cy);
          ctx.lineTo(cx, cy + 13);
          ctx.lineTo(cx - 21, cy);
          ctx.closePath();
          ctx.fill();
        };
        drawDia(poCtx, '#9ea09b', '#6d6f6b');
        drawDia(poBumpCtx, '#ebebeb', '#424242');
      }
    }
    // Vertical panel joints
    poCtx.fillStyle = 'rgba(44, 46, 44, 0.5)';
    poCtx.fillRect(0, 0, 3, 128);
    poCtx.fillRect(253, 0, 3, 128);
  }

  // 14. Galvanized Chain-Link Wire Mesh (alpha-masked RGBA texture)
  const [clC, clCtx] = makeCanvas(128, 128);
  {
    clCtx.clearRect(0, 0, 128, 128);
    clCtx.strokeStyle = 'rgba(155, 162, 168, 0.88)';
    clCtx.lineWidth = 2.2;
    for (let i = -128; i < 256; i += 16) {
      clCtx.beginPath();
      clCtx.moveTo(i, 0);
      clCtx.lineTo(i + 128, 128);
      clCtx.stroke();

      clCtx.beginPath();
      clCtx.moveTo(i + 128, 0);
      clCtx.lineTo(i, 128);
      clCtx.stroke();
    }
    clCtx.fillStyle = '#73797f';
    clCtx.fillRect(0, 0, 128, 4);
    clCtx.fillRect(0, 124, 128, 4);
  }

  // 15. Muted Eastern-European Grass & Dusty Soil Turf
  const [tfC, tfCtx] = makeCanvas(256, 256);
  {
    const rng = seededRand(1515);
    tfCtx.fillStyle = '#4e593d';
    tfCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4800; i++) {
      const r = rng();
      tfCtx.fillStyle =
        r > 0.65
          ? 'rgba(88, 96, 62, 0.36)'
          : r > 0.3
            ? 'rgba(64, 74, 48, 0.35)'
            : 'rgba(102, 92, 68, 0.28)';
      tfCtx.fillRect(rng() * 256, rng() * 256, 2 + rng() * 3, 2 + rng() * 3);
    }
    for (let d = 0; d < 12; d++) {
      const dx = rng() * 256;
      const dy = rng() * 256;
      const dr = 10 + rng() * 22;
      const dg = tfCtx.createRadialGradient(dx, dy, 1, dx, dy, dr);
      dg.addColorStop(0, 'rgba(104, 94, 72, 0.32)');
      dg.addColorStop(1, 'rgba(104, 94, 72, 0)');
      tfCtx.fillStyle = dg;
      tfCtx.beginPath();
      tfCtx.arc(dx, dy, dr, 0, Math.PI * 2);
      tfCtx.fill();
    }
  }

  // 16. Crushed Granite Gravel Yard (for substations & depots)
  const [grC, grCtx] = makeCanvas(256, 256);
  {
    const rng = seededRand(1616);
    grCtx.fillStyle = '#65686b';
    grCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      const v = Math.floor(74 + rng() * 68);
      grCtx.fillStyle = `rgb(${v + 2},${v},${v - 2})`;
      grCtx.fillRect(rng() * 256, rng() * 256, 1.5 + rng() * 2.2, 1.5 + rng() * 2.2);
    }
  }

  // 17. Weathered Off-White Fuel Tank Plating with Weld Seams & Vertical Rust Streaks
  const [tkC, tkCtx] = makeCanvas(512, 256);
  const [tkBumpC, tkBumpCtx] = makeCanvas(512, 256);
  {
    const rng = seededRand(1717);
    tkCtx.fillStyle = '#c4c5be';
    tkCtx.fillRect(0, 0, 512, 256);
    tkBumpCtx.fillStyle = '#888888';
    tkBumpCtx.fillRect(0, 0, 512, 256);

    // Subtle dust gradients top & bottom
    const vg = tkCtx.createLinearGradient(0, 0, 0, 256);
    vg.addColorStop(0, 'rgba(110, 108, 100, 0.2)');
    vg.addColorStop(0.5, 'rgba(196, 197, 190, 0)');
    vg.addColorStop(1, 'rgba(78, 70, 58, 0.34)');
    tkCtx.fillStyle = vg;
    tkCtx.fillRect(0, 0, 512, 256);

    // Horizontal welded ring courses
    for (let y = 32; y < 256; y += 44) {
      tkCtx.fillStyle = 'rgba(82, 84, 80, 0.45)';
      tkCtx.fillRect(0, y, 512, 1.8);
      tkBumpCtx.fillStyle = '#b4b4b4';
      tkBumpCtx.fillRect(0, y, 512, 2);
    }
    // Vertical sheet joints + rust streaks
    for (let x = 0; x < 512; x += 64) {
      tkCtx.fillStyle = 'rgba(82, 84, 80, 0.3)';
      tkCtx.fillRect(x, 0, 1.4, 256);
      if (rng() > 0.25) {
        const rx = x + rng() * 42;
        const ry = 20 + rng() * 90;
        const rh = 45 + rng() * 90;
        const rg = tkCtx.createLinearGradient(rx, ry, rx, ry + rh);
        rg.addColorStop(0, 'rgba(118, 68, 38, 0.48)');
        rg.addColorStop(1, 'rgba(118, 68, 38, 0)');
        tkCtx.fillStyle = rg;
        tkCtx.fillRect(rx, ry, 4 + rng() * 7, rh);
      }
    }
  }

  // 18. Red-White Aviation-Banded Industrial Smokestack with Soot Staining
  const [smC, smCtx] = makeCanvas(256, 512);
  {
    const rng = seededRand(1818);
    smCtx.fillStyle = '#b8b3a8';
    smCtx.fillRect(0, 0, 256, 512);
    // Top red & white obstacle marking bands
    const bandH = 44;
    for (let i = 0; i < 6; i++) {
      smCtx.fillStyle = i % 2 === 0 ? '#8c3a32' : '#c7c3b8';
      smCtx.fillRect(0, i * bandH, 256, bandH);
    }
    // Brick / weathered concrete lower shaft
    smCtx.fillStyle = '#837d74';
    smCtx.fillRect(0, 6 * bandH, 256, 512 - 6 * bandH);
    // Soot near top mouth
    const sootG = smCtx.createLinearGradient(0, 0, 0, 95);
    sootG.addColorStop(0, 'rgba(28, 28, 28, 0.68)');
    sootG.addColorStop(1, 'rgba(28, 28, 28, 0)');
    smCtx.fillStyle = sootG;
    smCtx.fillRect(0, 0, 256, 95);
    for (let i = 0; i < 1600; i++) {
      smCtx.fillStyle = `rgba(48, 44, 40, ${0.08 + rng() * 0.14})`;
      smCtx.fillRect(rng() * 256, rng() * 512, 3, 4);
    }
  }

  // 19. Draped Olive-Tan Camouflage Netting (transparent cutouts for ammo-depot pad)
  const [cnC, cnCtx] = makeCanvas(256, 256);
  {
    const rng = seededRand(1919);
    cnCtx.fillStyle = '#4e583b';
    cnCtx.fillRect(0, 0, 256, 256);
    const cols = ['#3f4830', '#63684a', '#6d6246', '#333a28'];
    for (let i = 0; i < 340; i++) {
      cnCtx.fillStyle = cols[Math.floor(rng() * cols.length)];
      cnCtx.beginPath();
      cnCtx.ellipse(rng() * 256, rng() * 256, 6 + rng() * 14, 4 + rng() * 10, rng() * Math.PI, 0, Math.PI * 2);
      cnCtx.fill();
    }
    // Small perforated net gaps
    cnCtx.globalCompositeOperation = 'destination-out';
    for (let y = 8; y < 256; y += 16) {
      for (let x = 8; x < 256; x += 16) {
        if (rng() > 0.35) {
          cnCtx.beginPath();
          cnCtx.arc(x + (rng() - 0.5) * 4, y + (rng() - 0.5) * 4, 2.5 + rng() * 2, 0, Math.PI * 2);
          cnCtx.fill();
        }
      }
    }
    cnCtx.globalCompositeOperation = 'source-over';
  }

  // 20. Armored Vehicle Panel Seams & Rivet Bump Map (linear)
  const [armBumpC, armBumpCtx] = makeCanvas(256, 256);
  {
    armBumpCtx.fillStyle = '#909090';
    armBumpCtx.fillRect(0, 0, 256, 256);
    armBumpCtx.strokeStyle = '#383838';
    armBumpCtx.lineWidth = 2;
    for (let i = 0; i < 256; i += 64) {
      armBumpCtx.strokeRect(i, 0, 64, 256);
      armBumpCtx.strokeRect(0, i, 256, 64);
    }
    // Raised bolt heads around armor plate perimeters
    armBumpCtx.fillStyle = '#dfdfdf';
    for (let x = 6; x < 256; x += 16) {
      for (let y = 6; y < 256; y += 64) {
        armBumpCtx.fillRect(x, y, 2.5, 2.5);
        armBumpCtx.fillRect(x, y + 50, 2.5, 2.5);
      }
    }
  }

  // 21. Heavy Off-Road Chevron Tire Tread Albedo & Bump
  const [trC, trCtx] = makeCanvas(256, 128);
  const [trBumpC, trBumpCtx] = makeCanvas(256, 128);
  {
    trCtx.fillStyle = '#121417';
    trCtx.fillRect(0, 0, 256, 128);
    trBumpCtx.fillStyle = '#262626';
    trBumpCtx.fillRect(0, 0, 256, 128);
    for (let x = -16; x < 272; x += 18) {
      // Left chevron lug
      trCtx.fillStyle = '#22262b';
      trCtx.beginPath();
      trCtx.moveTo(x, 8);
      trCtx.lineTo(x + 10, 8);
      trCtx.lineTo(x + 18, 60);
      trCtx.lineTo(x + 8, 60);
      trCtx.closePath();
      trCtx.fill();
      // Right chevron lug (offset)
      trCtx.beginPath();
      trCtx.moveTo(x + 9, 120);
      trCtx.lineTo(x + 19, 120);
      trCtx.lineTo(x + 27, 68);
      trCtx.lineTo(x + 17, 68);
      trCtx.closePath();
      trCtx.fill();

      trBumpCtx.fillStyle = '#dedede';
      trBumpCtx.beginPath();
      trBumpCtx.moveTo(x, 8);
      trBumpCtx.lineTo(x + 10, 8);
      trBumpCtx.lineTo(x + 18, 60);
      trBumpCtx.lineTo(x + 8, 60);
      trBumpCtx.closePath();
      trBumpCtx.fill();
      trBumpCtx.beginPath();
      trBumpCtx.moveTo(x + 9, 120);
      trBumpCtx.lineTo(x + 19, 120);
      trBumpCtx.lineTo(x + 27, 68);
      trBumpCtx.lineTo(x + 17, 68);
      trBumpCtx.closePath();
      trBumpCtx.fill();
    }
  }

  // 22. Perforated Gun Barrel Cooling Jacket & Radiator Louver Texture
  const [pfC, pfCtx] = makeCanvas(256, 128);
  const [pfBumpC, pfBumpCtx] = makeCanvas(256, 128);
  {
    pfCtx.fillStyle = '#2c3239';
    pfCtx.fillRect(0, 0, 256, 128);
    pfBumpCtx.fillStyle = '#d4d4d4';
    pfBumpCtx.fillRect(0, 0, 256, 128);
    for (let y = 8; y < 128; y += 14) {
      const off = (Math.floor(y / 14) % 2) * 8;
      for (let x = 6 + off; x < 256; x += 16) {
        pfCtx.fillStyle = '#090b0e';
        pfCtx.beginPath();
        pfCtx.arc(x, y, 3.6, 0, Math.PI * 2);
        pfCtx.fill();
        pfBumpCtx.fillStyle = '#141414';
        pfBumpCtx.beginPath();
        pfBumpCtx.arc(x, y, 3.8, 0, Math.PI * 2);
        pfBumpCtx.fill();
      }
    }
  }

  const contactShadowMap = new THREE.CanvasTexture(shC);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;

  cachedSet = {
    concreteMap: finalizeColorTex(concC, 2, 2),
    concreteBump: finalizeDataTex(concBumpC, 2, 2),
    asphaltMap: finalizeColorTex(aspC, 2, 2),
    runwayMap: finalizeColorTex(rwC, 1, 1),
    runwayBump: finalizeDataTex(rwBumpC, 1, 1),
    longRunwayMap: finalizeColorTex(lrwC, 1, 1),
    longRunwayBump: finalizeDataTex(lrwBumpC, 1, 1),
    windowFacadeMap: finalizeColorTex(winC, 1, 1),
    windowFacadeBump: finalizeDataTex(winBumpC, 1, 1),
    sovietPanelMap: finalizeColorTex(spC, 1, 1),
    sovietPanelBump: finalizeDataTex(spBumpC, 1, 1),
    corrugatedMap: finalizeColorTex(corC, 2, 1),
    corrugatedBump: finalizeDataTex(corBumpC, 2, 1),
    sootMetalMap: finalizeColorTex(sootC, 2, 1),
    brickMap: finalizeColorTex(brkC, 2, 2),
    brickBump: finalizeDataTex(brkBumpC, 2, 2),
    roofGravelMap: finalizeColorTex(rgC, 2, 2),
    solarMap: finalizeColorTex(solC, 1, 1),
    natoOliveMap: finalizeColorTex(olC, 1, 1),
    uaPixelCamoMap: finalizeColorTex(pxC, 1, 1),
    hazardMap: finalizeColorTex(hzC, 2, 1),
    waterMap: finalizeColorTex(wtC, 2, 2),
    waterBump: finalizeDataTex(wtBumpC, 2, 2),
    contactShadowMap,
    railTrackMap: finalizeColorTex(rlC, 3, 1),
    po2FenceMap: finalizeColorTex(poC, 2, 1),
    po2FenceBump: finalizeDataTex(poBumpC, 2, 1),
    chainLinkMap: finalizeColorTex(clC, 3, 1),
    turfMap: finalizeColorTex(tfC, 2, 2),
    gravelYardMap: finalizeColorTex(grC, 2, 2),
    tankWeatherMap: finalizeColorTex(tkC, 1, 1),
    tankWeatherBump: finalizeDataTex(tkBumpC, 1, 1),
    smokestackMap: finalizeColorTex(smC, 1, 1),
    camoNetMap: finalizeColorTex(cnC, 2, 2),
    camoWoodlandAltMap: finalizeColorTex(olAltC, 1, 1),
    camoWoodlandCanisterMap: finalizeColorTex(olCanC, 1, 1),
    uaPixelCamoAltMap: finalizeColorTex(pxAltC, 1, 1),
    vehicleArmorBump: finalizeDataTex(armBumpC, 2, 2),
    tireTreadMap: finalizeColorTex(trC, 4, 1),
    tireTreadBump: finalizeDataTex(trBumpC, 4, 1),
    perfMetalMap: finalizeColorTex(pfC, 2, 1),
    perfMetalBump: finalizeDataTex(pfBumpC, 2, 1),
  };
  return cachedSet;
}
