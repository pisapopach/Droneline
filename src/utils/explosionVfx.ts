/**
 * Procedural volumetric fluid-style explosion sprite sequence (32 frames, 160x160).
 * Generates a crisp, watermark-free turbulent fireball -> glowing-ember dark smoke ->
 * billowing charcoal smoke dissipation sequence matching real VFX pyro simulations.
 */

const FRAME_SIZE = 160;
const FRAME_COUNT = 32;
const NOISE_SIZE = 256;

let cachedFrames: HTMLCanvasElement[] | null = null;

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

function buildSeamlessNoiseField(): Float32Array {
  const field = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  for (let y = 0; y < NOISE_SIZE; y++) {
    const ny = y / NOISE_SIZE;
    for (let x = 0; x < NOISE_SIZE; x++) {
      const nx = x / NOISE_SIZE;
      const o1 = tileableValueNoise(nx * 5, ny * 5, 5) * 0.52;
      const o2 = tileableValueNoise(nx * 10 + 1.3, ny * 10 + 2.7, 10) * 0.28;
      const o3 = tileableValueNoise(nx * 20 + 4.1, ny * 20 + 0.9, 20) * 0.14;
      const o4 = tileableValueNoise(nx * 40 + 7.2, ny * 40 + 5.4, 40) * 0.06;
      field[y * NOISE_SIZE + x] = o1 + o2 + o3 + o4;
    }
  }
  return field;
}

function sampleField(field: Float32Array, u: number, v: number): number {
  const wrappedU = ((u % NOISE_SIZE) + NOISE_SIZE) % NOISE_SIZE;
  const wrappedV = ((v % NOISE_SIZE) + NOISE_SIZE) % NOISE_SIZE;
  const x0 = wrappedU | 0;
  const y0 = wrappedV | 0;
  const x1 = (x0 + 1) & 255;
  const y1 = (y0 + 1) & 255;
  const tx = wrappedU - x0;
  const ty = wrappedV - y0;
  const row0 = y0 * NOISE_SIZE;
  const row1 = y1 * NOISE_SIZE;
  const a = field[row0 + x0] + (field[row0 + x1] - field[row0 + x0]) * tx;
  const b = field[row1 + x0] + (field[row1 + x1] - field[row1 + x0]) * tx;
  return a + (b - a) * ty;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function smooth(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function ensureExplosionFrames(): HTMLCanvasElement[] {
  if (cachedFrames) return cachedFrames;
  if (typeof document === 'undefined') return [];

  const field = buildSeamlessNoiseField();
  const half = FRAME_SIZE * 0.5;
  const pxCount = FRAME_SIZE * FRAME_SIZE;

  // Precompute polar & cauliflower angular lobe silhouette per pixel once
  const rArr = new Float32Array(pxCount);
  const nxArr = new Float32Array(pxCount);
  const nyArr = new Float32Array(pxCount);
  const lobeArr = new Float32Array(pxCount);

  for (let y = 0; y < FRAME_SIZE; y++) {
    const ny = (y - half) / half;
    for (let x = 0; x < FRAME_SIZE; x++) {
      const nx = (x - half) / half;
      const idx = y * FRAME_SIZE + x;
      const r = Math.hypot(nx, ny);
      const a = Math.atan2(ny, nx);

      // Multi-harmonic organic billowing silhouette (top-left/right/lower asymmetric plumes)
      const lobe =
        1.0 +
        0.13 * Math.sin(a * 3 + 0.65) +
        0.095 * Math.cos(a * 5 - 1.15) +
        0.065 * Math.sin(a * 8 + 2.2) +
        0.035 * Math.cos(a * 13 + 0.4);

      rArr[idx] = r;
      nxArr[idx] = nx;
      nyArr[idx] = ny;
      lobeArr[idx] = lobe;
    }
  }

  const frames: HTMLCanvasElement[] = [];

  for (let f = 0; f < FRAME_COUNT; f++) {
    const t = f / (FRAME_COUNT - 1);
    const canvas = document.createElement('canvas');
    canvas.width = FRAME_SIZE;
    canvas.height = FRAME_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      frames.push(canvas);
      continue;
    }

    const imgData = ctx.createImageData(FRAME_SIZE, FRAME_SIZE);
    const data = imgData.data;

    // Expansion curve: fast explosive burst -> broad lingering smoke cloud
    const expandCurve = Math.pow(t, 0.42);
    const baseRadius = 0.25 + expandCurve * 0.66;

    // Thermal timeline matching video:
    // 0.00..0.18: bright golden-orange cauliflower fireball
    // 0.18..0.38: expanding fiery plumes + soot rims
    // 0.38..0.58: dark charcoal smoke with glowing red-orange ember fissures
    // 0.58..1.00: sculpted dark charcoal-grey smoke billowing & dissipating
    const fireballPhase = 1.0 - smooth(0.08, 0.42, t);
    const emberPhase = smooth(0.22, 0.36, t) * (1.0 - smooth(0.42, 0.64, t));
    const smokeFade = t < 0.66 ? 1.0 : 1.0 - Math.pow((t - 0.66) / 0.34, 1.35);

    // Outward radial & slightly upward advection of turbulence
    const advectScale = 86 / (0.48 + t * 0.72);
    const driftY = t * 34;
    const driftX = t * 9;

    for (let i = 0; i < pxCount; i++) {
      const r = rArr[i];
      if (r > 0.99) continue;

      const nx = nxArr[i];
      const ny = nyArr[i] + t * 0.06; // subtle upward plume lift
      const dr = r / (baseRadius * lobeArr[i]);
      if (dr > 1.24) continue;

      const u = 128 + nx * advectScale + driftX;
      const v = 128 + ny * advectScale + driftY;

      const warp = sampleField(field, u * 0.95 + 14, v * 0.95 + 29);
      const n1 = sampleField(field, u + (warp - 0.5) * 32, v + (warp - 0.5) * 32);
      const n2 = sampleField(field, u * 2.15 - t * 22, v * 2.15 + t * 14);
      const n3 = sampleField(field, u * 4.1 + 61, v * 4.1 - 37);
      const turb = n1 * 0.6 + n2 * 0.28 + n3 * 0.12;

      // Directional self-shadowing from top-left for sculpted 3D smoke folds
      const nLight = sampleField(field, u - 5.5 + (warp - 0.5) * 28, v - 5.5 + (warp - 0.5) * 28);
      const foldRelief = clamp01(0.5 + (n1 - nLight) * 3.8);
      const topLeftBias = clamp01(0.55 - (nx * 0.28 + ny * 0.32));

      // Crisp cauliflower smoke/fire density cutoff
      const edgeWisp = 0.22 + (1.0 - fireballPhase) * 0.24;
      const densityRaw = (1.0 - dr) * 1.28 + (turb - 0.44) * 0.92;
      const density = smooth(0.02, edgeWisp, densityRaw);
      if (density <= 0.006) continue;

      // Local fire temperature (hotter in center & turbulent crevices)
      const fireMask = clamp01(
        fireballPhase * (1.28 - dr * 0.92 + (turb - 0.46) * 0.85),
      );

      // Hot glowing ember cracks visible inside dark smoke around 00:02 (t ~ 0.34..0.56)
      const fissureNoise = clamp01((n2 * 0.65 + n3 * 0.35 - 0.49) * 5.2);
      const coreReach = smooth(0.84, 0.14, dr);
      const emberMask = clamp01(emberPhase * fissureNoise * coreReach * 1.45);

      // Base volumetric charcoal smoke color (shaded 3D folds)
      const smokeBrightness =
        22 + foldRelief * 26 + topLeftBias * 14 + (1.0 - density) * 12;
      let red = smokeBrightness * 1.02;
      let green = smokeBrightness * 0.99;
      let blue = smokeBrightness * 1.01;

      // Blend fiery blackbody gradient (golden-yellow core -> vivid orange -> dark crimson)
      const totalHeat = clamp01(Math.max(fireMask, emberMask * 0.88));
      if (totalHeat > 0.02) {
        const coreGlow = smooth(0.48, 0.96, totalHeat);
        const midOrange = smooth(0.18, 0.62, totalHeat);
        const fireR = 165 + midOrange * 88 + coreGlow * 2;
        const fireG = 28 + midOrange * 104 + coreGlow * 96;
        const fireB = 4 + coreGlow * 92;

        const fireBlend = smooth(0.08, 0.56, totalHeat);
        red = red * (1 - fireBlend) + fireR * fireBlend;
        green = green * (1 - fireBlend) + fireG * fireBlend;
        blue = blue * (1 - fireBlend) + fireB * fireBlend;
      }

      // Opacity: dense fireball & thick dark smoke early, gently thinning to wispy charcoal mist by 00:06
      const baseAlpha =
        (0.86 * (1 - fireballPhase * 0.1) + fireballPhase * 0.12) *
        smokeFade *
        (t > 0.72 ? 0.55 + 0.45 * turb : 1.0);
      const alpha = clamp01(density * baseAlpha);

      const off = i * 4;
      data[off] = red > 255 ? 255 : red | 0;
      data[off + 1] = green > 255 ? 255 : green | 0;
      data[off + 2] = blue > 255 ? 255 : blue | 0;
      data[off + 3] = (alpha * 255) | 0;
    }

    ctx.putImageData(imgData, 0, 0);
    frames.push(canvas);
  }

  cachedFrames = frames;
  return frames;
}

export function warmupExplosionVfx(): void {
  ensureExplosionFrames();
}

export function drawVolumetricExplosionSprite(
  ctx: CanvasRenderingContext2D,
  progress01: number,
  radiusPx: number,
  rotationRad = 0,
  flipX = false,
  alphaScale = 1,
): boolean {
  const frames = ensureExplosionFrames();
  if (frames.length === 0) return false;

  const t = clamp01(progress01);
  const fFloat = t * (frames.length - 1);
  const idx0 = Math.min(frames.length - 1, Math.floor(fFloat));
  const idx1 = Math.min(frames.length - 1, idx0 + 1);
  const frac = fFloat - idx0;
  const size = radiusPx * 2;

  ctx.save();
  if (rotationRad !== 0) ctx.rotate(rotationRad);
  if (flipX) ctx.scale(-1, 1);

  const baseAlpha = ctx.globalAlpha * alphaScale;
  if (idx0 === idx1 || frac <= 0.04) {
    ctx.globalAlpha = baseAlpha;
    ctx.drawImage(frames[idx0], -radiusPx, -radiusPx, size, size);
  } else {
    ctx.globalAlpha = baseAlpha * (1 - frac * 0.35);
    ctx.drawImage(frames[idx0], -radiusPx, -radiusPx, size, size);
    ctx.globalAlpha = Math.min(1, baseAlpha * frac * 0.85);
    ctx.drawImage(frames[idx1], -radiusPx, -radiusPx, size, size);
  }

  ctx.restore();
  return true;
}
