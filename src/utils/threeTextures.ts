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
  windowFacadeMap: THREE.CanvasTexture;
  windowFacadeBump: THREE.CanvasTexture;
  corrugatedMap: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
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
}

let cachedSet: PbrTextureSet | null = null;

export function getPbrTextureSet(): PbrTextureSet {
  if (cachedSet) return cachedSet;

  // 1. Weathered reinforced concrete apron & slabs (512px w/ tar expansion joints & oil weathering)
  const [concC, concCtx] = makeCanvas(512, 512);
  const [concBumpC, concBumpCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(101);
    concCtx.fillStyle = '#858b92';
    concCtx.fillRect(0, 0, 512, 512);
    concBumpCtx.fillStyle = '#808080';
    concBumpCtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 6500; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 1 + rng() * 4.5;
      const shade = Math.floor(110 + rng() * 52);
      concCtx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 4}, 0.25)`;
      concCtx.fillRect(x, y, r, r);
      const b = Math.floor(96 + rng() * 64);
      concBumpCtx.fillStyle = `rgba(${b}, ${b}, ${b}, 0.34)`;
      concBumpCtx.fillRect(x, y, r, r);
    }

    // Subtle oil & tire wear patches
    for (let i = 0; i < 18; i++) {
      const ox = rng() * 512;
      const oy = rng() * 512;
      const or = 12 + rng() * 28;
      const og = concCtx.createRadialGradient(ox, oy, 1, ox, oy, or);
      og.addColorStop(0, 'rgba(34, 38, 42, 0.18)');
      og.addColorStop(1, 'rgba(34, 38, 42, 0)');
      concCtx.fillStyle = og;
      concCtx.beginPath();
      concCtx.arc(ox, oy, or, 0, Math.PI * 2);
      concCtx.fill();
    }

    // Bitumen tar expansion seams
    concCtx.strokeStyle = 'rgba(32, 36, 42, 0.56)';
    concCtx.lineWidth = 2.2;
    concBumpCtx.strokeStyle = '#262626';
    concBumpCtx.lineWidth = 3;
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

  // 2. Dark weathered asphalt surface with aggregate grain & subtle cracks
  const [aspC, aspCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(202);
    aspCtx.fillStyle = '#292e34';
    aspCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8200; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const v = Math.floor(28 + rng() * 40);
      aspCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.44)`;
      aspCtx.fillRect(x, y, 1.8, 1.8);
    }
    aspCtx.strokeStyle = 'rgba(14, 16, 20, 0.5)';
    aspCtx.lineWidth = 1.2;
    for (let c = 0; c < 8; c++) {
      let cx = rng() * 512;
      let cy = rng() * 512;
      aspCtx.beginPath();
      aspCtx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (rng() - 0.5) * 38;
        cy += (rng() - 0.5) * 38;
        aspCtx.lineTo(cx, cy);
      }
      aspCtx.stroke();
    }
  }

  // 3. Runway asphalt with threshold piano-keys, 08/26 markings, aim points & tire marks
  const [rwC, rwCtx] = makeCanvas(512, 256);
  {
    const rng = seededRand(303);
    rwCtx.fillStyle = '#242931';
    rwCtx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 4200; i++) {
      const v = Math.floor(26 + rng() * 30);
      rwCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.42)`;
      rwCtx.fillRect(rng() * 512, rng() * 256, 2, 2);
    }
    // Concrete shoulder strips & white side boundary lines
    rwCtx.fillStyle = '#3b424d';
    rwCtx.fillRect(0, 0, 512, 12);
    rwCtx.fillRect(0, 244, 512, 12);
    rwCtx.fillStyle = '#dce3ec';
    rwCtx.fillRect(6, 14, 500, 6);
    rwCtx.fillRect(6, 236, 500, 6);
    // Threshold piano keys both ends
    for (const tx of [14, 468]) {
      for (let y = 26; y <= 214; y += 22) {
        rwCtx.fillRect(tx, y, 28, 12);
      }
    }
    // Runway designators 08 / 26 + aim-point blocks
    rwCtx.save();
    rwCtx.fillStyle = 'rgba(226, 232, 240, 0.9)';
    rwCtx.font = '800 32px "JetBrains Mono", monospace';
    rwCtx.textAlign = 'center';
    rwCtx.textBaseline = 'middle';
    rwCtx.translate(64, 128);
    rwCtx.rotate(-Math.PI / 2);
    rwCtx.fillText('08', 0, 0);
    rwCtx.restore();
    rwCtx.save();
    rwCtx.fillStyle = 'rgba(226, 232, 240, 0.9)';
    rwCtx.font = '800 32px "JetBrains Mono", monospace';
    rwCtx.textAlign = 'center';
    rwCtx.textBaseline = 'middle';
    rwCtx.translate(448, 128);
    rwCtx.rotate(Math.PI / 2);
    rwCtx.fillText('26', 0, 0);
    rwCtx.restore();

    rwCtx.fillStyle = '#dce3ec';
    rwCtx.fillRect(92, 66, 32, 16);
    rwCtx.fillRect(92, 174, 32, 16);
    rwCtx.fillRect(388, 66, 32, 16);
    rwCtx.fillRect(388, 174, 32, 16);

    // Centerline dashes
    for (let x = 90; x <= 405; x += 38) {
      rwCtx.fillRect(x, 124, 22, 8);
    }
    // Rubber tire touchdown streaks
    rwCtx.fillStyle = 'rgba(10, 12, 16, 0.58)';
    rwCtx.fillRect(66, 98, 108, 12);
    rwCtx.fillRect(66, 146, 108, 12);
    rwCtx.fillRect(338, 98, 108, 12);
    rwCtx.fillRect(338, 146, 108, 12);
  }

  // 4. High-detail multi-story architectural facade (precast panel joints, mullions, curtains, reflections)
  const [winC, winCtx] = makeCanvas(512, 512);
  const [winBumpC, winBumpCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(404);
    winCtx.fillStyle = '#aeb5bd';
    winCtx.fillRect(0, 0, 512, 512);
    winBumpCtx.fillStyle = '#dcdcdc';
    winBumpCtx.fillRect(0, 0, 512, 512);

    // Subtle concrete aggregate noise across precast facade panels
    for (let i = 0; i < 2400; i++) {
      const sh = Math.floor(148 + rng() * 38);
      winCtx.fillStyle = `rgba(${sh},${sh + 3},${sh + 7},0.22)`;
      winCtx.fillRect(rng() * 512, rng() * 512, 3, 3);
    }

    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      // Floor slab cornice & precast seam
      winCtx.fillStyle = '#929ba5';
      winCtx.fillRect(0, y, 512, 9);
      winCtx.fillStyle = '#6c7580';
      winCtx.fillRect(0, y + 58, 512, 6);
      winBumpCtx.fillStyle = '#a0a0a0';
      winBumpCtx.fillRect(0, y + 59, 512, 4);

      for (let col = 0; col < 8; col++) {
        const x = col * 64 + 10;
        const wy = y + 14;
        // Vertical precast panel joint
        winCtx.fillStyle = 'rgba(54, 62, 72, 0.45)';
        winCtx.fillRect(col * 64, y, 2, 64);

        const litRoll = rng();
        const grad = winCtx.createLinearGradient(x, wy, x + 44, wy + 38);
        if (litRoll > 0.78) {
          grad.addColorStop(0, '#f5ce7d');
          grad.addColorStop(1, '#bd7e2f');
        } else if (litRoll > 0.4) {
          grad.addColorStop(0, '#3e5972');
          grad.addColorStop(0.55, '#25394c');
          grad.addColorStop(1, '#182432');
        } else {
          grad.addColorStop(0, '#203040');
          grad.addColorStop(1, '#0f1822');
        }
        winCtx.fillStyle = grad;
        winCtx.fillRect(x, wy, 44, 38);

        // Interior blinds/curtains hint
        if (rng() > 0.5) {
          winCtx.fillStyle = 'rgba(226, 232, 240, 0.16)';
          winCtx.fillRect(x + 2, wy + 2, 14, 34);
        }
        // Sky reflection diagonal sheen
        winCtx.fillStyle = 'rgba(186, 230, 253, 0.12)';
        winCtx.beginPath();
        winCtx.moveTo(x + 2, wy + 2);
        winCtx.lineTo(x + 22, wy + 2);
        winCtx.lineTo(x + 8, wy + 36);
        winCtx.lineTo(x + 2, wy + 36);
        winCtx.closePath();
        winCtx.fill();

        // Outer PVC frame + double mullion + exterior sill
        winCtx.strokeStyle = '#d4dbe2';
        winCtx.lineWidth = 2.5;
        winCtx.strokeRect(x + 1, wy + 1, 42, 36);
        winCtx.fillStyle = '#d4dbe2';
        winCtx.fillRect(x + 21, wy, 2.5, 38);
        winCtx.fillRect(x + 2, wy + 13, 40, 2);
        winCtx.fillStyle = '#535c66';
        winCtx.fillRect(x - 2, wy + 38, 48, 4);

        // Occasional window AC unit
        if (rng() > 0.84) {
          winCtx.fillStyle = '#cbd5e1';
          winCtx.fillRect(x + 31, wy + 30, 12, 9);
          winCtx.fillStyle = '#334155';
          winCtx.fillRect(x + 33, wy + 32, 6, 5);
        }

        // Recessed window depth in bump map
        winBumpCtx.fillStyle = '#444444';
        winBumpCtx.fillRect(x, wy, 44, 38);
      }
    }
  }

  // 5. Corrugated industrial steel cladding (512px)
  const [corC, corCtx] = makeCanvas(512, 512);
  const [corBumpC, corBumpCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(505);
    for (let x = 0; x < 512; x += 12) {
      const g = corCtx.createLinearGradient(x, 0, x + 12, 0);
      g.addColorStop(0, '#626c78');
      g.addColorStop(0.45, '#8c96a3');
      g.addColorStop(1, '#4f5863');
      corCtx.fillStyle = g;
      corCtx.fillRect(x, 0, 12, 512);

      const bg = corBumpCtx.createLinearGradient(x, 0, x + 12, 0);
      bg.addColorStop(0, '#4a4a4a');
      bg.addColorStop(0.5, '#e6e6e6');
      bg.addColorStop(1, '#4a4a4a');
      corBumpCtx.fillStyle = bg;
      corBumpCtx.fillRect(x, 0, 12, 512);
    }
    corCtx.strokeStyle = 'rgba(20, 25, 32, 0.4)';
    corCtx.lineWidth = 2;
    for (let y = 128; y < 512; y += 128) {
      corCtx.beginPath();
      corCtx.moveTo(0, y);
      corCtx.lineTo(512, y);
      corCtx.stroke();
    }
    for (let i = 0; i < 1200; i++) {
      corCtx.fillStyle = `rgba(42, 30, 22, ${0.06 + rng() * 0.1})`;
      corCtx.fillRect(rng() * 512, rng() * 512, 5 + rng() * 14, 2.5);
    }
  }

  // 6. Weathered industrial brick masonry (512px)
  const [brkC, brkCtx] = makeCanvas(512, 512);
  const [brkBumpC, brkBumpCtx] = makeCanvas(512, 512);
  {
    const rng = seededRand(606);
    brkCtx.fillStyle = '#756c63';
    brkCtx.fillRect(0, 0, 512, 512);
    brkBumpCtx.fillStyle = '#383838';
    brkBumpCtx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 32; row++) {
      const y = row * 16;
      const offset = (row % 2) * 16;
      for (let col = -1; col < 17; col++) {
        const x = col * 32 + offset;
        const r = Math.floor(112 + rng() * 48);
        const g = Math.floor(50 + rng() * 24);
        const b = Math.floor(38 + rng() * 18);
        brkCtx.fillStyle = `rgb(${r},${g},${b})`;
        brkCtx.fillRect(x + 1.5, y + 1.5, 29, 13);
        const bv = Math.floor(160 + rng() * 65);
        brkBumpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        brkBumpCtx.fillRect(x + 1.5, y + 1.5, 29, 13);
      }
    }
  }

  // 6b. Bitumen & gravel rooftop membrane texture
  const [rgC, rgCtx] = makeCanvas(256, 256);
  {
    const rng = seededRand(656);
    rgCtx.fillStyle = '#40454d';
    rgCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3500; i++) {
      const v = Math.floor(42 + rng() * 44);
      rgCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
      rgCtx.fillRect(rng() * 256, rng() * 256, 2, 2);
    }
    rgCtx.strokeStyle = 'rgba(22, 24, 28, 0.55)';
    rgCtx.lineWidth = 1.5;
    for (let y = 32; y < 256; y += 32) {
      rgCtx.beginPath();
      rgCtx.moveTo(0, y);
      rgCtx.lineTo(256, y);
      rgCtx.stroke();
    }
  }

  // 6c. Photovoltaic solar panel grid texture
  const [solC, solCtx] = makeCanvas(256, 256);
  {
    solCtx.fillStyle = '#11223b';
    solCtx.fillRect(0, 0, 256, 256);
    solCtx.strokeStyle = '#93c5fd';
    solCtx.lineWidth = 1.5;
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
    solCtx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    solCtx.lineWidth = 0.8;
    for (let y = 16; y < 256; y += 16) {
      solCtx.beginPath();
      solCtx.moveTo(0, y);
      solCtx.lineTo(256, y);
      solCtx.stroke();
    }
  }

  // 7. Deep Dark Army Green Armor (4BO / NATO Forest Green) with panel seams & grime
  const [olC, olCtx] = makeCanvas(256, 256);
  {
    const rng = seededRand(707);
    olCtx.fillStyle = '#1d2c18';
    olCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      const v = rng() > 0.5 ? 'rgba(42, 62, 34, 0.28)' : 'rgba(14, 23, 11, 0.3)';
      olCtx.fillStyle = v;
      olCtx.fillRect(rng() * 256, rng() * 256, 3 + rng() * 8, 3 + rng() * 8);
    }
    olCtx.strokeStyle = 'rgba(8, 13, 7, 0.58)';
    olCtx.lineWidth = 1.6;
    for (let g = 64; g < 256; g += 64) {
      olCtx.strokeRect(g - 64, 0, 64, 128);
      olCtx.strokeRect(g - 64, 128, 64, 128);
    }
    // Corner rivets
    olCtx.fillStyle = 'rgba(72, 96, 62, 0.5)';
    for (let x = 8; x < 256; x += 64) {
      for (let y = 8; y < 256; y += 64) {
        olCtx.fillRect(x, y, 2.5, 2.5);
        olCtx.fillRect(x + 48, y, 2.5, 2.5);
      }
    }
  }

  // 8. Dark Green Ukrainian ZSU pixel digital forest camo
  const [pxC, pxCtx] = makeCanvas(256, 256);
  {
    const rng = seededRand(808);
    pxCtx.fillStyle = '#1f301a';
    pxCtx.fillRect(0, 0, 256, 256);
    const tones = ['#142010', '#2b4024', '#0e170b', '#334b2b'];
    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 256; x += 8) {
        if (rng() > 0.4) {
          pxCtx.fillStyle = tones[Math.floor(rng() * tones.length)];
          pxCtx.fillRect(x, y, 8 + Math.floor(rng() * 2) * 8, 8);
        }
      }
    }
    pxCtx.strokeStyle = 'rgba(8, 13, 7, 0.45)';
    pxCtx.lineWidth = 1;
    pxCtx.strokeRect(1, 1, 254, 254);
  }

  // 9. Industrial yellow/black hazard stripes
  const [hzC, hzCtx] = makeCanvas(128, 128);
  {
    hzCtx.fillStyle = '#d99b18';
    hzCtx.fillRect(0, 0, 128, 128);
    hzCtx.fillStyle = '#1b1f24';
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

  // 10. Deep harbor / river water with ripples
  const [wtC, wtCtx] = makeCanvas(256, 256);
  const [wtBumpC, wtBumpCtx] = makeCanvas(256, 256);
  {
    const rng = seededRand(909);
    const wg = wtCtx.createLinearGradient(0, 0, 256, 256);
    wg.addColorStop(0, '#0f2d46');
    wg.addColorStop(1, '#17405c');
    wtCtx.fillStyle = wg;
    wtCtx.fillRect(0, 0, 256, 256);
    wtBumpCtx.fillStyle = '#808080';
    wtBumpCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 240; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const w = 14 + rng() * 26;
      wtCtx.strokeStyle = `rgba(148, 210, 240, ${0.08 + rng() * 0.14})`;
      wtCtx.lineWidth = 1.2;
      wtCtx.beginPath();
      wtCtx.moveTo(x, y);
      wtCtx.quadraticCurveTo(x + w * 0.5, y - 2, x + w, y);
      wtCtx.stroke();

      wtBumpCtx.strokeStyle = `rgba(210, 210, 210, ${0.25 + rng() * 0.25})`;
      wtBumpCtx.lineWidth = 1.8;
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
    g.addColorStop(0, 'rgba(3, 6, 12, 0.72)');
    g.addColorStop(0.55, 'rgba(3, 6, 12, 0.42)');
    g.addColorStop(1, 'rgba(3, 6, 12, 0)');
    shCtx.fillStyle = g;
    shCtx.fillRect(0, 0, 128, 128);
  }

  // 12. Ballast + dual steel rail trackbed
  const [rlC, rlCtx] = makeCanvas(256, 128);
  {
    const rng = seededRand(1111);
    rlCtx.fillStyle = '#534c46';
    rlCtx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 1600; i++) {
      const v = Math.floor(60 + rng() * 52);
      rlCtx.fillStyle = `rgb(${v},${v - 4},${v - 8})`;
      rlCtx.fillRect(rng() * 256, rng() * 128, 2, 2);
    }
    // Wooden ties
    rlCtx.fillStyle = '#2d231c';
    for (let x = 4; x < 256; x += 14) {
      rlCtx.fillRect(x, 18, 6, 92);
    }
    // Steel rails
    rlCtx.fillStyle = '#9aa3ad';
    rlCtx.fillRect(0, 32, 256, 5);
    rlCtx.fillRect(0, 91, 256, 5);
    rlCtx.fillStyle = '#dce4ec';
    rlCtx.fillRect(0, 33, 256, 2);
    rlCtx.fillRect(0, 92, 256, 2);
  }

  const contactShadowMap = new THREE.CanvasTexture(shC);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;

  cachedSet = {
    concreteMap: finalizeColorTex(concC, 2, 2),
    concreteBump: finalizeDataTex(concBumpC, 2, 2),
    asphaltMap: finalizeColorTex(aspC, 2, 2),
    runwayMap: finalizeColorTex(rwC, 1, 1),
    windowFacadeMap: finalizeColorTex(winC, 1, 1),
    windowFacadeBump: finalizeDataTex(winBumpC, 1, 1),
    corrugatedMap: finalizeColorTex(corC, 2, 1),
    corrugatedBump: finalizeDataTex(corBumpC, 2, 1),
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
  };
  return cachedSet;
}
