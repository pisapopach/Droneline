/**
 * Procedural volumetric upward fire & shredded turbulent smoke sprite sequence.
 * Generates seamless 24-frame looping upward fire plumes modeled after real fluid
 * fire simulations: blazing white-gold core -> swirling fiery orange tendrils ->
 * glowing micro-sparks -> finely shredded, self-shadowed slate/charcoal smoke.
 */

const FIRE_W = 128;
const FIRE_H = 192;
const FRAME_COUNT = 24;
const NOISE_SIZE = 256;
const ANCHOR_X_FRAC = 0.5;
const ANCHOR_Y_FRAC = 0.9;

let activeFireFrames: HTMLCanvasElement[] | null = null;
let smolderFireFrames: HTMLCanvasElement[] | null = null;

function hash2(ix: number, iy: number): number {
  let h = (ix * 374761393 + iy * 668265263) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smoothstep5(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function tileableValueNoise(x: number, y: number, period: number): number {
  const fx = ((x % period) + period) % period;
  const fy = ((y % period) + period) % period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const tx = smoothstep5(fx - x0);
  const ty = smoothstep5(fy - y0);

  const v00 = hash2(x0, y0);
  const v10 = hash2(x1, y0);
  const v01 = hash2(x0, y1);
  const v11 = hash2(x1, y1);

  const a = v00 + (v10 - v00) * tx;
  const b = v01 + (v11 - v01) * tx;
  return a + (b - a) * ty;
}

function buildSeamlessFireNoiseField(): Float32Array {
  const field = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  for (let y = 0; y < NOISE_SIZE; y++) {
    const ny = y / NOISE_SIZE;
    for (let x = 0; x < NOISE_SIZE; x++) {
      const nx = x / NOISE_SIZE;
      const o1 = tileableValueNoise(nx * 4, ny * 4, 4) * 0.5;
      const o2 = tileableValueNoise(nx * 8 + 1.7, ny * 8 + 3.1, 8) * 0.28;
      const o3 = tileableValueNoise(nx * 16 + 4.3, ny * 16 + 0.7, 16) * 0.14;
      const o4 = tileableValueNoise(nx * 32 + 9.1, ny * 32 + 5.9, 32) * 0.08;
      field[y * NOISE_SIZE + x] = o1 + o2 + o3 + o4;
    }
  }
  return field;
}

function sampleField(field: Float32Array, u: number, v: number): number {
  const wu = ((u % NOISE_SIZE) + NOISE_SIZE) % NOISE_SIZE;
  const wv = ((v % NOISE_SIZE) + NOISE_SIZE) % NOISE_SIZE;
  const x0 = wu | 0;
  const y0 = wv | 0;
  const x1 = (x0 + 1) & 255;
  const y1 = (y0 + 1) & 255;
  const tx = wu - x0;
  const ty = wv - y0;
  const r0 = y0 * NOISE_SIZE;
  const r1 = y1 * NOISE_SIZE;
  const a = field[r0 + x0] + (field[r0 + x1] - field[r0 + x0]) * tx;
  const b = field[r1 + x0] + (field[r1 + x1] - field[r1 + x0]) * tx;
  return a + (b - a) * ty;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function smooth(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

interface SparkSeed {
  baseX: number;
  phaseOffset: number;
  speedMul: number;
  swayAmp: number;
  swayFreq: number;
  radius: number;
  bright: boolean;
}

const SPARK_SEEDS: SparkSeed[] = Array.from({ length: 26 }, (_, i) => ({
  baseX: (hash2(i * 11, 3) - 0.5) * 0.72,
  phaseOffset: hash2(i * 17, 7),
  speedMul: i % 3 === 0 ? 2 : 1,
  swayAmp: 0.06 + hash2(i * 23, 13) * 0.14,
  swayFreq: 1 + (i % 2),
  radius: 0.65 + hash2(i * 31, 19) * 0.85,
  bright: i % 3 !== 0,
}));

function buildLoopingFireFrames(isDestroyed: boolean): HTMLCanvasElement[] {
  if (typeof document === 'undefined') return [];

  const field = buildSeamlessFireNoiseField();
  const baseY = FIRE_H * ANCHOR_Y_FRAC;
  const plumeH = FIRE_H * 0.86;
  const halfW = FIRE_W * 0.44;
  const frames: HTMLCanvasElement[] = [];

  for (let f = 0; f < FRAME_COUNT; f++) {
    const phase = f / FRAME_COUNT; // [0, 1) periodic loop
    const phaseRad = phase * Math.PI * 2;
    const canvas = document.createElement('canvas');
    canvas.width = FIRE_W;
    canvas.height = FIRE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      frames.push(canvas);
      continue;
    }

    const imgData = ctx.createImageData(FIRE_W, FIRE_H);
    const data = imgData.data;

    // Exact integer multiples of NOISE_SIZE keep frame 23 -> frame 0 100% seamless
    const scroll1 = phase * NOISE_SIZE;
    const scroll2 = phase * NOISE_SIZE * 2;
    const scroll3 = phase * NOISE_SIZE * 4;

    for (let py = 0; py < FIRE_H; py++) {
      // h = 0 at fire base, h = 1 at top of smoke plume
      const h = (baseY - py) / plumeH;
      if (h < -0.1 || h > 1.04) continue;

      // Vertical envelope fades smoothly below base and near top
      const baseFade = smooth(-0.08, 0.07, h);
      const topFade = 1.0 - smooth(0.68, 1.02, h);

      // Plume narrows slightly in flame throat, widens softly into billowing smoke aloft
      const widthEnvelope = isDestroyed
        ? 0.42 + h * 0.56
        : 0.44 - Math.sin(clamp01(h * 1.45) * Math.PI) * 0.08 + h * 0.54;

      // Subtle organic wind lean & periodic swirl
      const windCenterX =
        Math.sin(phaseRad - h * 5.2) * (0.045 + h * 0.075) +
        Math.pow(Math.max(0, h), 1.35) * 0.09;

      for (let px = 0; px < FIRE_W; px++) {
        const nx = (px - FIRE_W * ANCHOR_X_FRAC) / halfW;
        const dx = (nx - windCenterX) / widthEnvelope;
        const absDx = Math.abs(dx);
        if (absDx > 1.55) continue;

        // Rising volumetric advection coordinates (256-periodic vertically)
        const u = 128 + nx * 104 + Math.sin(phaseRad + h * 4.5) * 11;
        const v = 128 + (1.0 - h) * 185 + scroll1;

        const warpA = sampleField(field, u * 0.9 + 19, v * 0.88 + 41);
        const warpB = sampleField(field, u * 1.85 - 27, v * 1.7 + scroll1);
        const wx = (warpA - 0.5) * 44 + (warpB - 0.5) * 16;
        const wy = (warpB - 0.5) * 32;

        const nMacro = sampleField(field, u + wx, v + wy);
        const nMid = sampleField(field, u * 2.15 - wx * 0.5 + 31, v * 2.0 + scroll2);
        const nFine = sampleField(field, u * 4.4 + 73, v * 3.8 + scroll3);

        // Shredded fibrous wisps matching the fluid fire/smoke video
        const filament = 1.0 - Math.abs(nMid - 0.5) * 2.0;
        const turb = nMacro * 0.52 + nMid * 0.3 + nFine * 0.18;

        // Lateral distance profile + turbulent edge erosion
        const radial = absDx;
        const plumeMaskRaw =
          (1.0 - radial * (isDestroyed ? 0.95 : 1.02)) * 1.16 +
          (turb - 0.45) * 0.98 +
          (filament - 0.52) * 0.34;
        const totalDensity = smooth(0.03, 0.34, plumeMaskRaw) * baseFade * topFade;
        if (totalDensity <= 0.008) continue;

        // Fire column height & temperature drop-off from blazing bottom to smoke top
        const flameReach = isDestroyed ? 0.3 : 0.62;
        const flameTipNoise = (nMacro - 0.46) * 0.28 + (filament - 0.5) * 0.18;
        const flameHeightFactor = 1.0 - smooth(0.04, flameReach + flameTipNoise, h);
        const radialHeat = 1.0 - smooth(0.18, isDestroyed ? 0.72 : 0.92, radial);

        const rawHeat =
          flameHeightFactor *
          radialHeat *
          (0.68 + turb * 0.58 + filament * 0.24) *
          (isDestroyed ? 0.74 : 1.18);
        const heat = clamp01(rawHeat);

        // Shredded volumetric smoke density (strongest from mid-flame upward into grey-charcoal plume)
        const smokeStart = isDestroyed ? 0.04 : 0.16;
        const smokePresence = smooth(smokeStart, isDestroyed ? 0.26 : 0.46, h + (1 - radialHeat) * 0.18);
        const fineShred = smooth(0.24, 0.82, nMid * 0.55 + nFine * 0.45);
        const smokeAlphaMask = smokePresence * (0.48 + 0.52 * fineShred);

        // Directional self-shadowing across shredded smoke folds
        const nLight = sampleField(field, u + wx - 6, v + wy - 7);
        const relief = clamp01(0.5 + (nMacro - nLight) * 4.2);
        const rimHighlight = smooth(0.45, 0.95, 1 - totalDensity) * 0.28;

        // Smoke color: cooler slate-ash grey at outer/top wisps, darker charcoal in thick shadow folds
        const smokeBase = isDestroyed
          ? 20 + relief * 28 + rimHighlight * 22
          : 34 + relief * 46 + rimHighlight * 36;
        let red = smokeBase * 0.98;
        let green = smokeBase * 1.0;
        let blue = smokeBase * 1.06;

        // Warm fire underglow illuminating the bottom of the smoke column
        const underGlow = clamp01((1.0 - smooth(0.1, isDestroyed ? 0.42 : 0.68, h)) * (0.35 + 0.65 * radialHeat));
        if (underGlow > 0.02) {
          red += underGlow * (isDestroyed ? 42 : 68);
          green += underGlow * (isDestroyed ? 16 : 28);
          blue += underGlow * 4;
        }

        // Blackbody fire palette matching video: blazing white-gold core -> vivid orange -> deep fiery crimson
        if (heat > 0.06) {
          const core = smooth(0.56, 0.95, heat);
          const gold = smooth(0.26, 0.68, heat);
          const crimson = smooth(0.06, 0.34, heat);

          const fireR = 165 * crimson + 90 * gold;
          const fireG = 28 * crimson + 118 * gold + 104 * core;
          const fireB = 4 * crimson + 28 * gold + 175 * core;

          const fireMix = smooth(0.08, 0.46, heat);
          red = red * (1 - fireMix) + fireR * fireMix;
          green = green * (1 - fireMix) + fireG * fireMix;
          blue = blue * (1 - fireMix) + fireB * fireMix;
        }

        const flameAlpha = smooth(0.08, 0.42, heat) * 0.96;
        const combinedMask = Math.max(flameAlpha, smokeAlphaMask * (isDestroyed ? 0.88 : 0.78));
        const finalAlpha = clamp01(totalDensity * combinedMask);
        if (finalAlpha <= 0.008) continue;

        const off = (py * FIRE_W + px) * 4;
        data[off] = red > 255 ? 255 : red < 0 ? 0 : red | 0;
        data[off + 1] = green > 255 ? 255 : green < 0 ? 0 : green | 0;
        data[off + 2] = blue > 255 ? 255 : blue < 0 ? 0 : blue | 0;
        data[off + 3] = (finalAlpha * 255) | 0;
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Crisp flying micro-sparks around the flames (seamless periodic trajectories)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sparkCount = isDestroyed ? 12 : SPARK_SEEDS.length;
    for (let si = 0; si < sparkCount; si++) {
      const sp = SPARK_SEEDS[si];
      const spPhase = (phase * sp.speedMul + sp.phaseOffset) % 1;
      const sh = spPhase * (isDestroyed ? 0.56 : 0.84);
      const sx =
        FIRE_W * ANCHOR_X_FRAC +
        (sp.baseX + Math.sin(phaseRad * sp.swayFreq + si * 1.9) * sp.swayAmp + sh * 0.08) *
          halfW;
      const sy = baseY - sh * plumeH;
      const fade = Math.sin(spPhase * Math.PI) * (isDestroyed ? 0.65 : 0.92);
      if (fade <= 0.05) continue;

      ctx.fillStyle = sp.bright
        ? `rgba(254, 240, 138, ${fade})`
        : `rgba(251, 146, 60, ${fade * 0.9})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sp.radius * (isDestroyed ? 0.82 : 1.0), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    frames.push(canvas);
  }

  return frames;
}

function ensureFireFrames(isDestroyed: boolean): HTMLCanvasElement[] {
  if (isDestroyed) {
    if (!smolderFireFrames) smolderFireFrames = buildLoopingFireFrames(true);
    return smolderFireFrames;
  }
  if (!activeFireFrames) activeFireFrames = buildLoopingFireFrames(false);
  return activeFireFrames;
}

export function warmupFireVfx(): void {
  ensureFireFrames(false);
  ensureFireFrames(true);
}

/**
 * Draws a looping upward volumetric turbulent fire + shredded smoke plume
 * anchored at `(x, y)` and rising vertically upwards (`y - heightPx * 0.9`).
 */
export function drawVolumetricFirePlume(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  widthPx: number,
  heightPx: number,
  timeSec: number,
  seed: number,
  isDestroyed: boolean,
  alphaScale = 1,
): boolean {
  const frames = ensureFireFrames(isDestroyed);
  if (frames.length === 0) return false;

  const loopRate = isDestroyed ? 0.62 : 0.96;
  const seedFrac = ((Math.abs(seed) * 0.3719) % 1 + 1) % 1;
  const phase = ((timeSec * loopRate + seedFrac) % 1 + 1) % 1;
  const fFloat = phase * frames.length;
  const idx0 = Math.floor(fFloat) % frames.length;
  const idx1 = (idx0 + 1) % frames.length;
  const frac = fFloat - Math.floor(fFloat);

  const drawX = x - widthPx * ANCHOR_X_FRAC;
  const drawY = y - heightPx * ANCHOR_Y_FRAC;

  ctx.save();
  const baseAlpha = ctx.globalAlpha * alphaScale;
  if (frac <= 0.04) {
    ctx.globalAlpha = baseAlpha;
    ctx.drawImage(frames[idx0], drawX, drawY, widthPx, heightPx);
  } else {
    ctx.globalAlpha = baseAlpha * (1 - frac * 0.32);
    ctx.drawImage(frames[idx0], drawX, drawY, widthPx, heightPx);
    ctx.globalAlpha = Math.min(1, baseAlpha * frac * 0.84);
    ctx.drawImage(frames[idx1], drawX, drawY, widthPx, heightPx);
  }
  ctx.restore();
  return true;
}
