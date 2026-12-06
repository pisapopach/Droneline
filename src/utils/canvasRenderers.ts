import type {
  AirDefenseId,
  AirDefenseSpec,
  AltitudeMode,
  BuildingSpec,
  MunitionId,
  MunitionSpec,
} from '../data/munitions';
import type { RussianAircraftId, RussianAircraftSpec } from '../data/airfields';
import {
  drawNavalMissileShipTopDown,
  drawRealisticLauncherChassis,
  drawRealisticPvoTopDown,
  getAircraftSpriteCanvas,
  getBuildingSpriteCanvas,
  getMunitionSpriteCanvas,
} from './realisticSprites';
import { getLauncher3DMapSprite, getPvo3DMapLayers } from './threeModelBaker';
import { drawVolumetricExplosionSprite, warmupExplosionVfx } from './explosionVfx';
import { drawVolumetricFirePlume, warmupFireVfx } from './fireVfx';

export { warmupExplosionVfx, warmupFireVfx };

const charredCanvasCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

function getCharredSpriteCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const cached = charredCanvasCache.get(src);
  if (cached) return cached;
  const w = src.width || 1;
  const h = src.height || 1;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  if (!octx) return src;
  octx.drawImage(src, 0, 0);
  try {
    const imgData = octx.getImageData(0, 0, w, h);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) continue;
      const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
      const c = Math.round(6 + lum * 20);
      data[i] = c;
      data[i + 1] = Math.max(5, Math.round(c * 0.93));
      data[i + 2] = Math.max(5, Math.round(c * 0.86));
    }
    octx.putImageData(imgData, 0, 0);
  } catch {
    octx.globalCompositeOperation = 'source-atop';
    octx.fillStyle = 'rgba(8, 8, 10, 0.94)';
    octx.fillRect(0, 0, w, h);
  }
  charredCanvasCache.set(src, out);
  return out;
}

let cachedScorchedCraterCanvas: HTMLCanvasElement | null = null;
let cachedFireBaseGlowStamp: HTMLCanvasElement | null = null;
let cachedFireDestroyedGlowStamp: HTMLCanvasElement | null = null;
let cachedFireHotCoreStamp: HTMLCanvasElement | null = null;
let cachedBlackoutAuraStamp: HTMLCanvasElement | null = null;

function ensureCraterAndFireStamps() {
  if (typeof document === 'undefined') return;
  if (!cachedScorchedCraterCanvas) {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 72;
    const g = c.getContext('2d');
    if (g) {
      g.translate(48, 36);
      const sootGrad = g.createRadialGradient(0, 0, 4, 0, 0, 44);
      sootGrad.addColorStop(0, 'rgba(5, 5, 7, 0.88)');
      sootGrad.addColorStop(0.52, 'rgba(12, 11, 10, 0.68)');
      sootGrad.addColorStop(0.82, 'rgba(20, 18, 16, 0.3)');
      sootGrad.addColorStop(1, 'rgba(10, 10, 10, 0)');
      g.fillStyle = sootGrad;
      g.beginPath();
      g.ellipse(0, 1, 44, 32, 0, 0, Math.PI * 2);
      g.fill();
    }
    cachedScorchedCraterCanvas = c;
  }
  if (!cachedFireBaseGlowStamp) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      glow.addColorStop(0, 'rgba(251, 146, 60, 1)');
      glow.addColorStop(0.48, 'rgba(220, 38, 38, 0.55)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, 64, 64);
    }
    cachedFireBaseGlowStamp = c;
  }
  if (!cachedFireDestroyedGlowStamp) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      glow.addColorStop(0, 'rgba(234, 88, 12, 1)');
      glow.addColorStop(0.48, 'rgba(153, 27, 27, 0.6)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, 64, 64);
    }
    cachedFireDestroyedGlowStamp = c;
  }
  if (!cachedFireHotCoreStamp) {
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const g = c.getContext('2d');
    if (g) {
      const hotCore = g.createRadialGradient(24, 24, 0, 24, 24, 24);
      hotCore.addColorStop(0, 'rgba(254, 240, 138, 1)');
      hotCore.addColorStop(0.45, 'rgba(249, 115, 22, 0.57)');
      hotCore.addColorStop(1, 'rgba(249, 115, 22, 0)');
      g.fillStyle = hotCore;
      g.fillRect(0, 0, 48, 48);
    }
    cachedFireHotCoreStamp = c;
  }
  if (!cachedBlackoutAuraStamp) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      const darkAura = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      darkAura.addColorStop(0, 'rgba(2, 6, 18, 0.56)');
      darkAura.addColorStop(0.7, 'rgba(2, 6, 18, 0.34)');
      darkAura.addColorStop(1, 'rgba(2, 6, 18, 0)');
      g.fillStyle = darkAura;
      g.fillRect(0, 0, 64, 64);
    }
    cachedBlackoutAuraStamp = c;
  }
}

function drawScorchedCrater(
  ctx: CanvasRenderingContext2D,
  radius: number,
  seed: number,
) {
  ensureCraterAndFireStamps();
  ctx.save();
  if (cachedScorchedCraterCanvas) {
    ctx.rotate((seed % 1) * 0.6 - 0.3);
    ctx.drawImage(
      cachedScorchedCraterCanvas,
      -radius * 1.09,
      -radius * 0.82,
      radius * 2.18,
      radius * 1.64,
    );
  } else {
    ctx.fillStyle = 'rgba(10, 10, 12, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 1.5, radius, radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRealisticBurningPlume(
  ctx: CanvasRenderingContext2D,
  scale: number,
  severity: number,
  timeSec: number,
  seed: number,
  isDestroyed: boolean,
  hotspots: Array<{ ox: number; oy: number; weight: number }>,
  fireIntensityOverride?: number,
) {
  const hasOverride = fireIntensityOverride !== undefined;
  const clampedOverride = hasOverride ? Math.max(0, Math.min(1, fireIntensityOverride)) : 1;
  if (hasOverride && clampedOverride <= 0.005) return;

  ensureCraterAndFireStamps();
  const s = Math.max(0.45, scale);
  const intensity = hasOverride
    ? clampedOverride
    : isDestroyed
      ? 1
      : Math.max(0.35, severity);
  const extinguishSizeMul = hasOverride ? 0.24 + clampedOverride * 0.76 : 1;
  const extinguishAlphaMul = hasOverride ? Math.min(1, 0.16 + clampedOverride * 0.92) : 1;
  const fireScale =
    s *
    (isDestroyed ? 0.96 : 0.74 + intensity * 0.68) *
    extinguishSizeMul;

  ctx.save();

  // 1. Base heat / molten ember glow on the damaged or charred structure (cached stamp)
  const glowPulse = 0.86 + 0.14 * Math.sin(timeSec * 12.8 + seed);
  const baseStamp = isDestroyed ? cachedFireDestroyedGlowStamp : cachedFireBaseGlowStamp;
  const prevAlpha = ctx.globalAlpha;
  if (baseStamp) {
    const baseGlowAlpha = isDestroyed
      ? 0.44 * glowPulse * extinguishAlphaMul
      : 0.62 * intensity * glowPulse * extinguishAlphaMul;
    ctx.globalAlpha = prevAlpha * Math.min(1, baseGlowAlpha);
    for (let hIdx = 0; hIdx < hotspots.length; hIdx++) {
      const hs = hotspots[hIdx];
      const gx = hs.ox * s;
      const gy = hs.oy * s;
      const gRad = (isDestroyed ? 14 : 18) * fireScale * hs.weight * glowPulse;
      ctx.drawImage(baseStamp, gx - gRad, gy - gRad, gRad * 2, gRad * 2);
    }
    ctx.globalAlpha = prevAlpha;
  }

  // 2. Upward volumetric turbulent fire & shredded smoke columns
  for (let hIdx = 0; hIdx < hotspots.length; hIdx++) {
    const hs = hotspots[hIdx];
    const px = hs.ox * s;
    const py = hs.oy * s + 1.5 * s;
    const w = (isDestroyed ? 30 : 34) * fireScale * hs.weight;
    const h = (isDestroyed ? 48 : 54) * fireScale * hs.weight;
    const plumeAlpha =
      (isDestroyed ? 0.94 : Math.min(1, 0.72 + intensity * 0.28)) * extinguishAlphaMul;
    const drawn = drawVolumetricFirePlume(
      ctx,
      px,
      py,
      w,
      h,
      timeSec,
      seed + hIdx * 17.3,
      isDestroyed,
      plumeAlpha,
    );
    if (!drawn) {
      ctx.fillStyle = isDestroyed
        ? `rgba(30, 30, 35, ${0.75 * extinguishAlphaMul})`
        : `rgba(249, 115, 22, ${0.85 * extinguishAlphaMul})`;
      ctx.beginPath();
      ctx.arc(px, py - h * 0.25, w * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Subtle additive flame core illumination rising right above the hotspot base
  if (!isDestroyed && cachedFireHotCoreStamp) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let hIdx = 0; hIdx < hotspots.length; hIdx++) {
      const hs = hotspots[hIdx];
      const gx = hs.ox * s;
      const gy = hs.oy * s - 4.5 * fireScale * hs.weight;
      const flick = 0.84 + 0.16 * Math.sin(timeSec * 16.4 + seed + hIdx * 2.7);
      const rad = 11.5 * fireScale * hs.weight * flick;
      ctx.globalAlpha = Math.min(1, 0.42 * intensity * flick * extinguishAlphaMul);
      ctx.drawImage(cachedFireHotCoreStamp, gx - rad, gy - rad, rad * 2, rad * 2);
    }
    ctx.restore();
  }

  ctx.restore();
}

export interface ExplosionParticle {
  angle: number;
  speed: number;
  size: number;
  color: string;
  life: number;
}

export interface FireLobe {
  angle: number;
  distFactor: number;
  radiusFactor: number;
  riseSpeed: number;
}

export interface SmokePuff {
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  radius: number;
  shade: number;
  delay: number;
}

export interface ActiveExplosion {
  id: string;
  lat: number;
  lng: number;
  munitionId: MunitionId;
  age: number;
  duration: number;
  power: number;
  particles: ExplosionParticle[];
  fireLobes: FireLobe[];
  smokePuffs: SmokePuff[];
  rotationRad?: number;
  flipX?: boolean;
}

export function createExplosionParticles(power: number): {
  particles: ExplosionParticle[];
  fireLobes: FireLobe[];
  smokePuffs: SmokePuff[];
  rotationRad: number;
  flipX: boolean;
} {
  const count = Math.round(38 * power);
  const particles: ExplosionParticle[] = [];
  const colors = ['#FFFBEB', '#FEF08A', '#FB923C', '#EA580C', '#78350F', '#292524'];
  for (let i = 0; i < count; i++) {
    const isDirtClod = i % 5 === 4;
    particles.push({
      angle: Math.random() * Math.PI * 2,
      speed: (isDirtClod ? 38 + Math.random() * 90 : 65 + Math.random() * 205) * Math.sqrt(power),
      size: isDirtClod ? 2.0 + Math.random() * 2.2 : 1.1 + Math.random() * 2.0,
      color: isDirtClod ? '#2B241E' : colors[i % 4],
      life: (isDirtClod ? 0.4 : 0.55) + Math.random() * 0.75,
    });
  }

  return {
    particles,
    fireLobes: [],
    smokePuffs: [],
    rotationRad: (Math.random() - 0.5) * 0.95,
    flipX: Math.random() < 0.5,
  };
}

/**
 * Draws a realistic top-down launcher vehicle / platform on the satellite map,
 * showing loaded vs. depleted tubes/rails and ammo count.
 */
export function drawLauncher(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spec: MunitionSpec,
  options: {
    selected?: boolean;
    hovered?: boolean;
    isPreview?: boolean;
    previewValid?: boolean;
    aimAngleRad?: number;
    reloadingProgress?: number;
    ammo?: number;
    maxAmmo?: number;
    isNavalShip?: boolean;
    isAi?: boolean;
    timeSec: number;
  },
) {
  const {
    selected = false,
    hovered = false,
    isPreview = false,
    previewValid = true,
    aimAngleRad = -Math.PI / 4,
    reloadingProgress = 1,
    ammo = spec.maxAmmo,
    maxAmmo = spec.maxAmmo,
    isNavalShip = false,
    isAi = false,
    timeSec,
  } = options;

  const isEmpty = !isPreview && ammo <= 0;

  ctx.save();
  ctx.translate(x, y);

  if (isPreview) {
    ctx.globalAlpha = previewValid ? 0.85 : 0.7;
  } else if (isEmpty) {
    ctx.globalAlpha = 0.72;
  }

  // Ground tactical ring
  if (selected) {
    const pulse = 1 + Math.sin(timeSec * 5.5) * 0.08;
    ctx.save();
    ctx.strokeStyle = isEmpty ? '#EF4444' : spec.accentColor;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = isEmpty ? 'rgba(239, 68, 68, 0.14)' : `${spec.accentColor}26`;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();
  } else if (hovered && !isPreview) {
    ctx.strokeStyle = isAi ? 'rgba(239, 68, 68, 0.85)' : 'rgba(241, 245, 249, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();
  } else if (isAi && !isPreview) {
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (isPreview) {
    ctx.strokeStyle = previewValid ? '#22C55E' : '#EF4444';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Vehicle orientation rotated toward aimAngleRad
  if (isNavalShip) {
    ctx.save();
    ctx.rotate(aimAngleRad);
    // Subtle ocean bow wake & stern foam trail around naval frigate
    const wakePulse = 0.85 + Math.sin(timeSec * 3.2) * 0.15;
    ctx.strokeStyle = `rgba(186, 230, 253, ${0.26 * wakePulse})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(23, 0);
    ctx.quadraticCurveTo(4, -10.5, -28, -11.5);
    ctx.moveTo(23, 0);
    ctx.quadraticCurveTo(4, 10.5, -28, 11.5);
    ctx.stroke();

    ctx.fillStyle = 'rgba(224, 242, 254, 0.18)';
    ctx.beginPath();
    ctx.moveTo(-22, -3.5);
    ctx.lineTo(-34 * wakePulse, -6);
    ctx.lineTo(-34 * wakePulse, 6);
    ctx.lineTo(-22, 3.5);
    ctx.closePath();
    ctx.fill();

    drawNavalMissileShipTopDown(ctx, ammo, maxAmmo);
    ctx.restore();
  } else {
    const uses3DLauncher =
      spec.id !== 'kab' && spec.id !== 'airstrike' && spec.id !== 'su57-kab';
    const sprite3d = uses3DLauncher
      ? getLauncher3DMapSprite(spec.id, aimAngleRad, ammo)
      : null;

    if (sprite3d) {
      const isLongLauncher =
        spec.id === 'sapsan' ||
        spec.id === 'iskander' ||
        spec.id === 'neptune' ||
        spec.id === 'flamingo' ||
        spec.id === 'lyutyi' ||
        spec.id === 'recon-drone' ||
        spec.id === 'orlan-recon' ||
        spec.id === 'bober';
      const drawSize = isLongLauncher ? 88 : 78;
      const residual = aimAngleRad - sprite3d.binRad;
      ctx.save();
      ctx.rotate(residual);
      ctx.drawImage(
        sprite3d.sprite,
        -drawSize / 2,
        -drawSize / 2,
        drawSize,
        drawSize,
      );
      ctx.restore();
    } else {
      ctx.save();
      ctx.rotate(aimAngleRad);
      // Soft ground shadow underneath realistic launcher truck / platform
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.beginPath();
      ctx.roundRect(-21, -11, 44, 24, 4);
      ctx.fill();

      drawRealisticLauncherChassis(
        ctx,
        spec.id,
        spec.faction,
        ammo,
        reloadingProgress >= 0.99,
      );
      ctx.restore();
    }
  }

  // If invalid preview, draw red X cross
  if (isPreview && !previewValid) {
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-9, -9);
    ctx.lineTo(9, 9);
    ctx.moveTo(9, -9);
    ctx.lineTo(-9, 9);
    ctx.stroke();
  }

  // Sleek red circular ammo count badge on top-right corner (matching real-life tactical UI)
  if (!isPreview) {
    ctx.globalAlpha = 1;
    const bx = 17;
    const by = -14;
    const badgeText = `${ammo}`;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    const r = ammo >= 10 ? 9.5 : 8.2;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.arc(bx, by + 1.2, r + 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isEmpty ? '#334155' : '#DC2626';
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isEmpty ? 'rgba(148, 163, 184, 0.65)' : 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = isEmpty ? '#CBD5E1' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx, by + 0.5);
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';

    // Show compact name label only when selected or hovered so map stays clean
    if (selected || hovered) {
      const label = isNavalShip
        ? `Корабль ВМФ · Калибр ${ammo}/${maxAmmo}`
        : `${spec.shortName} · ${ammo}/${maxAmmo}`;
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      const lw = ctx.measureText(label).width + 10;
      ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
      ctx.strokeStyle = selected ? spec.accentColor : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-lw / 2, 18, lw, 14.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(label, -lw / 2 + 5, 28.5);
    }
  }

  ctx.restore();
}

/**
 * Draws a realistic top-down flying UAV, missile, glide bomb, or strike aircraft
 * with natural altitude drop shadow and physically proportioned propulsion cues.
 */
export function drawFlyingMunition(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  headingRad: number,
  spec: MunitionSpec,
  progress: number,
  timeSec: number,
  lowAltitude = false,
  radarDetected = false,
  altitudeMode: AltitudeMode = lowAltitude ? 'low' : 'normal',
) {
  const isUltraLow = altitudeMode === 'ultra-low';
  const isAnyLow = lowAltitude || isUltraLow;
  const arcFactor = Math.sin(progress * Math.PI);
  const scale =
    spec.profile === 'ballistic'
      ? 1 + arcFactor * 0.36
      : spec.profile === 'airstrike'
        ? 1.1 + arcFactor * 0.12
        : spec.profile === 'cruise'
          ? 0.98 + arcFactor * 0.08
          : isUltraLow
            ? 0.84
            : isAnyLow
              ? 0.88
              : 0.94 + arcFactor * 0.04;

  const shadowOffset = isUltraLow
    ? 1.5
    : isAnyLow
      ? 2.5
      : spec.profile === 'ballistic'
        ? 11 + arcFactor * 34
        : spec.profile === 'airstrike'
          ? 15 + arcFactor * 16
          : spec.profile === 'cruise'
            ? 8 + arcFactor * 12
            : 5 + arcFactor * 7;

  // 1. Soft altitude ground shadow
  ctx.save();
  ctx.translate(x + shadowOffset * 0.65, y + shadowOffset);
  ctx.rotate(headingRad);
  ctx.scale(scale * 0.88, scale * 0.88);
  ctx.fillStyle = isAnyLow ? 'rgba(0, 0, 0, 0.45)' : 'rgba(0, 0, 0, 0.32)';
  drawMunitionSilhouettePath(ctx, spec.id, true);
  ctx.restore();

  // 2. Propulsion & aerodynamic cues (drawn behind airframe)
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(headingRad);
  ctx.scale(scale, scale);

  if (spec.id === 'shahed-136' || spec.id === 'lyutyi' || spec.id === 'bober' || spec.id === 'recon-drone' || spec.id === 'orlan-recon') {
    const propX = spec.id === 'lyutyi' || spec.id === 'recon-drone' || spec.id === 'orlan-recon' ? -4.5 : spec.id === 'bober' ? -13.0 : -18.0;
    const propSpan = spec.id === 'lyutyi' ? 4.1 : 4.2;
    const bladePhase = Math.sin(timeSec * 62);
    // Subtle translucent spinning prop disc
    ctx.strokeStyle = 'rgba(215, 222, 230, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(propX, -propSpan * (0.45 + 0.55 * Math.abs(bladePhase)));
    ctx.lineTo(propX, propSpan * (0.45 + 0.55 * Math.abs(bladePhase)));
    ctx.stroke();
  } else if (spec.id === 'airstrike' || spec.id === 'su57-kab') {
    const flicker = 0.88 + Math.sin(timeSec * 47 + x * 0.1) * 0.12;
    const flameLen = (spec.id === 'su57-kab' ? 11 : 10) * flicker;
    for (const ey of [-2.1, 2.1]) {
      const grad = ctx.createLinearGradient(-13, ey, -13 - flameLen, ey);
      grad.addColorStop(0, 'rgba(255, 245, 220, 0.92)');
      grad.addColorStop(0.45, 'rgba(251, 146, 60, 0.55)');
      grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-12.8, ey - 1.0);
      ctx.lineTo(-13 - flameLen, ey);
      ctx.lineTo(-12.8, ey + 1.0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (spec.id === 'kab') {
    // Faint wingtip condensation wisps on unpowered glide bomb
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-3.5, -12);
    ctx.lineTo(-13, -12);
    ctx.moveTo(-3.5, 12);
    ctx.lineTo(-13, 12);
    ctx.stroke();
  } else {
    const isBallistic = spec.profile === 'ballistic';
    const tailX =
      spec.id === 'neptune'
        ? -20.0
        : spec.id === 'shahed-238' || spec.id === 'geran-5'
          ? -19.2
          : spec.id === 'peklo'
            ? -12.0
            : spec.id === 'flamingo'
              ? -14.2
              : spec.id === 'palyanytsya'
                ? -15.0
                : -16.5;
    const flicker = 0.84 + Math.sin(timeSec * 52 + y * 0.1) * 0.16;
    const flameLen = (isBallistic ? 18 : 9.5) * flicker;
    const baseWidth = isBallistic ? 2.05 : 1.25;
    const grad = ctx.createLinearGradient(tailX, 0, tailX - flameLen, 0);
    grad.addColorStop(0, 'rgba(255, 250, 235, 0.95)');
    grad.addColorStop(0.32, isBallistic ? 'rgba(253, 224, 71, 0.78)' : 'rgba(251, 146, 60, 0.68)');
    grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(tailX + 0.5, -baseWidth);
    ctx.lineTo(tailX - flameLen, 0);
    ctx.lineTo(tailX + 0.5, baseWidth);
    ctx.closePath();
    ctx.fill();
  }

  const sprite = getMunitionSpriteCanvas(spec.id);
  if (sprite) {
    ctx.drawImage(sprite, -27.5, -18.75, 55, 37.5);
  } else {
    drawMunitionSilhouettePath(ctx, spec.id, false);
  }
  ctx.restore();

  if (isUltraLow) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.72)';
    ctx.lineWidth = 1.15;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (lowAltitude && radarDetected) {
    ctx.save();
    ctx.translate(x, y);
    const pulse = 1 + Math.sin(timeSec * 8) * 0.08;
    const br = 17 * pulse;
    const arm = 5;
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-br, -br + arm); ctx.lineTo(-br, -br); ctx.lineTo(-br + arm, -br);
    ctx.moveTo(br - arm, -br); ctx.lineTo(br, -br); ctx.lineTo(br, -br + arm);
    ctx.moveTo(-br, br - arm); ctx.lineTo(-br, br); ctx.lineTo(-br + arm, br);
    ctx.moveTo(br - arm, br); ctx.lineTo(br, br); ctx.lineTo(br, br - arm);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMunitionSilhouettePath(
  ctx: CanvasRenderingContext2D,
  id: MunitionId,
  shadowOnly: boolean,
) {
  if (id === 'shahed-136' || id === 'shahed-238') {
    const isJet = id === 'shahed-238';
    ctx.beginPath();
    ctx.moveTo(16.5, 0);
    ctx.quadraticCurveTo(11, -2.5, -9, -12.2);
    ctx.lineTo(-13, -10.5);
    ctx.lineTo(-11, -3.2);
    ctx.lineTo(-12.5, -2.4);
    ctx.lineTo(-12.5, 2.4);
    ctx.lineTo(-11, 3.2);
    ctx.lineTo(-13, 10.5);
    ctx.lineTo(-9, 12.2);
    ctx.quadraticCurveTo(11, 2.5, 16.5, 0);
    ctx.closePath();

    if (shadowOnly) {
      ctx.fill();
      return;
    }

    // Authentic matte composite Geran-2 (dark grey-olive) / Geran-3 (radar-absorbing charcoal)
    const wingGrad = ctx.createLinearGradient(0, -12, 0, 12);
    if (isJet) {
      wingGrad.addColorStop(0, '#282D34');
      wingGrad.addColorStop(0.5, '#1D2127');
      wingGrad.addColorStop(1, '#14171B');
    } else {
      wingGrad.addColorStop(0, '#5A6065');
      wingGrad.addColorStop(0.5, '#41464B');
      wingGrad.addColorStop(1, '#2D3135');
    }
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = 'rgba(15, 20, 26, 0.78)';
    ctx.lineWidth = 0.65;
    ctx.fill();
    ctx.stroke();

    // Subtle wing structural spar shading
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-9, -10.8);
    ctx.moveTo(12, 0);
    ctx.lineTo(-9, 10.8);
    ctx.stroke();

    // Central blended fuselage tube
    const bodyGrad = ctx.createLinearGradient(0, -2.1, 0, 2.1);
    bodyGrad.addColorStop(0, isJet ? '#383E46' : '#6E757C');
    bodyGrad.addColorStop(0.5, isJet ? '#242930' : '#4C5258');
    bodyGrad.addColorStop(1, isJet ? '#13161B' : '#2C3035');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.quadraticCurveTo(10, -2.2, -13, -1.9);
    ctx.lineTo(-13, 1.9);
    ctx.quadraticCurveTo(10, 2.2, 17, 0);
    ctx.closePath();
    ctx.fill();

    // Nose radome / Pitot
    ctx.fillStyle = '#181B20';
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(10.5, -1.7);
    ctx.lineTo(10.5, 1.7);
    ctx.closePath();
    ctx.fill();

    if (isJet) {
      ctx.fillStyle = '#101317';
      ctx.fillRect(-7.5, -1.1, 6.5, 2.2);
    }

    // Cropped wingtip vertical endplates
    ctx.fillStyle = isJet ? '#111418' : '#2A2E33';
    ctx.fillRect(-12.6, -12.2, 4.6, 1.4);
    ctx.fillRect(-12.6, 10.8, 4.6, 1.4);
    return;
  }

  if (id === 'geran-5') {
    // Geran-5 normal-layout straight-wing silhouette
    ctx.beginPath();
    ctx.moveTo(16.5, 0);
    ctx.quadraticCurveTo(12, -1.9, 5, -1.9);
    ctx.lineTo(2.8, -1.9);
    ctx.lineTo(1.6, -14.8);
    ctx.lineTo(-0.8, -14.8);
    ctx.lineTo(-1.2, -1.9);
    ctx.lineTo(-11.8, -1.9);
    ctx.lineTo(-12.6, -4.8);
    ctx.lineTo(-14.6, -4.8);
    ctx.lineTo(-14.6, 4.8);
    ctx.lineTo(-12.6, 4.8);
    ctx.lineTo(-11.8, 1.9);
    ctx.lineTo(-1.2, 1.9);
    ctx.lineTo(-0.8, 14.8);
    ctx.lineTo(1.6, 14.8);
    ctx.lineTo(2.8, 1.9);
    ctx.lineTo(5, 1.9);
    ctx.quadraticCurveTo(12, 1.9, 16.5, 0);
    ctx.closePath();

    if (shadowOnly) {
      ctx.fill();
      return;
    }

    ctx.fillStyle = '#1B2026';
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.85)';
    ctx.lineWidth = 0.65;
    ctx.fill();
    ctx.stroke();

    // Silver-white dorsal pod & twin tail endplates
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-12.5, -1.0, 4.0, 2.0);
    ctx.fillStyle = '#0F1318';
    ctx.fillRect(-14.8, -5.2, 3.0, 1.0);
    ctx.fillRect(-14.8, 4.2, 3.0, 1.0);
    return;
  }

  if (id === 'lyutyi' || id === 'recon-drone' || id === 'orlan-recon') {
    if (shadowOnly) {
      ctx.fillRect(-14, -1.6, 28, 3.2);
      ctx.fillRect(-3, -15.5, 4.6, 31);
      return;
    }
    // Twin tail booms + inverted-V tailplane
    ctx.fillStyle = '#6B737B';
    ctx.fillRect(-13.5, -4.4, 11.5, 1.1);
    ctx.fillRect(-13.5, 3.3, 11.5, 1.1);
    ctx.fillStyle = '#525A62';
    ctx.fillRect(-14, -5.1, 2.1, 10.2);

    // High-aspect tapered composite UAV wings
    const wingGrad = ctx.createLinearGradient(0, -15.5, 0, 15.5);
    wingGrad.addColorStop(0, '#96A0AA');
    wingGrad.addColorStop(0.5, '#ABB4BD');
    wingGrad.addColorStop(1, '#7D8690');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = 'rgba(20, 26, 32, 0.72)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(3.5, -1.8);
    ctx.lineTo(-0.5, -15.5);
    ctx.lineTo(-3.8, -15);
    ctx.lineTo(-2.2, -1.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(3.5, 1.8);
    ctx.lineTo(-0.5, 15.5);
    ctx.lineTo(-3.8, 15);
    ctx.lineTo(-2.2, 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central aerodynamic pod
    const podGrad = ctx.createLinearGradient(0, -2.2, 0, 2.2);
    podGrad.addColorStop(0, '#B5BEC7');
    podGrad.addColorStop(0.5, '#8A939C');
    podGrad.addColorStop(1, '#586069');
    ctx.fillStyle = podGrad;
    ctx.beginPath();
    ctx.moveTo(15.5, 0);
    ctx.quadraticCurveTo(9, -2.3, -6, -1.9);
    ctx.lineTo(-6, 1.9);
    ctx.quadraticCurveTo(9, 2.3, 15.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Anti-glare composite nose cap
    ctx.fillStyle = '#2B3137';
    ctx.beginPath();
    ctx.moveTo(15.5, 0);
    ctx.lineTo(10, -1.5);
    ctx.lineTo(10, 1.5);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (id === 'bober') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(7, -6);
      ctx.lineTo(4, -1.8);
      ctx.lineTo(-10.5, -13);
      ctx.lineTo(-12.8, 13);
      ctx.lineTo(4, 1.8);
      ctx.lineTo(7, 6);
      ctx.closePath();
      ctx.fill();
      return;
    }

    // Forward canard surfaces
    ctx.fillStyle = '#8F98A0';
    ctx.strokeStyle = 'rgba(20, 25, 30, 0.7)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(11, -1.3);
    ctx.lineTo(7.2, -6.2);
    ctx.lineTo(5.3, -5.6);
    ctx.lineTo(8, -1.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(11, 1.3);
    ctx.lineTo(7.2, 6.2);
    ctx.lineTo(5.3, 5.6);
    ctx.lineTo(8, 1.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Swept rear main wings
    ctx.fillStyle = '#7A838B';
    ctx.beginPath();
    ctx.moveTo(-1, -1.6);
    ctx.lineTo(-10.5, -13.2);
    ctx.lineTo(-13.2, -11.8);
    ctx.lineTo(-7, -1.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1, 1.6);
    ctx.lineTo(-10.5, 13.2);
    ctx.lineTo(-13.2, 11.8);
    ctx.lineTo(-7, 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fuselage
    const fusGrad = ctx.createLinearGradient(0, -1.8, 0, 1.8);
    fusGrad.addColorStop(0, '#A7B0B8');
    fusGrad.addColorStop(1, '#586068');
    ctx.fillStyle = fusGrad;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.quadraticCurveTo(10, -2, -12, -1.7);
    ctx.lineTo(-12, 1.7);
    ctx.quadraticCurveTo(10, 2, 16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (id === 'iskander' || id === 'sapsan') {
    const isSapsan = id === 'sapsan';
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(7, -3.2);
      ctx.lineTo(-14, -3.2);
      ctx.lineTo(-16.5, -6.5);
      ctx.lineTo(-16.5, 6.5);
      ctx.lineTo(-14, 3.2);
      ctx.lineTo(7, 3.2);
      ctx.closePath();
      ctx.fill();
      return;
    }

    // Tail aerodynamic control fins
    ctx.fillStyle = isSapsan ? '#E2E8F0' : '#2E3338';
    ctx.strokeStyle = 'rgba(15, 20, 25, 0.75)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-10, -2.3);
    ctx.lineTo(-15.5, -6.8);
    ctx.lineTo(-16.6, -4.8);
    ctx.lineTo(-14, -2.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, 2.3);
    ctx.lineTo(-15.5, 6.8);
    ctx.lineTo(-16.6, 4.8);
    ctx.lineTo(-14, 2.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cylindrical ballistic missile fuselage (Sapsan white w/ blue bands vs Iskander olive)
    const iskGrad = ctx.createLinearGradient(0, -3.0, 0, 3.0);
    if (isSapsan) {
      iskGrad.addColorStop(0, '#F8FAFC');
      iskGrad.addColorStop(0.5, '#E2E8F0');
      iskGrad.addColorStop(1, '#94A3B8');
    } else {
      iskGrad.addColorStop(0, '#6F7B66');
      iskGrad.addColorStop(0.45, '#4C5645');
      iskGrad.addColorStop(1, '#2B3228');
    }
    ctx.fillStyle = iskGrad;
    ctx.beginPath();
    ctx.moveTo(20.5, 0);
    ctx.quadraticCurveTo(13, -3.1, 7, -2.9);
    ctx.lineTo(-14, -2.9);
    ctx.lineTo(-14, 2.9);
    ctx.lineTo(7, 2.9);
    ctx.quadraticCurveTo(13, 3.1, 20.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (isSapsan) {
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(6.5, -2.7, 1.4, 5.4);
      ctx.fillRect(-10.5, -2.7, 1.4, 5.4);
      return;
    }

    // Ogive metallic/ceramic warhead section
    const noseGrad = ctx.createLinearGradient(0, -2.6, 0, 2.6);
    noseGrad.addColorStop(0, '#CBD5E1');
    noseGrad.addColorStop(0.55, '#7A838E');
    noseGrad.addColorStop(1, '#3D444C');
    ctx.fillStyle = noseGrad;
    ctx.beginPath();
    ctx.moveTo(20.5, 0);
    ctx.quadraticCurveTo(14, -2.6, 8.5, -2.7);
    ctx.lineTo(8.5, 2.7);
    ctx.quadraticCurveTo(14, 2.6, 20.5, 0);
    ctx.closePath();
    ctx.fill();

    // Longitudinal cable raceway detail
    ctx.fillStyle = 'rgba(20, 24, 28, 0.45)';
    ctx.fillRect(-11, -0.5, 19, 1);
    return;
  }

  if (id === 'airstrike') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(6, -3.5);
      ctx.lineTo(-8, -18);
      ctx.lineTo(-13, -16.5);
      ctx.lineTo(-5.5, -3.5);
      ctx.lineTo(-13.5, -3.5);
      ctx.lineTo(-17, -8.5);
      ctx.lineTo(-19, -7);
      ctx.lineTo(-14.5, 0);
      ctx.lineTo(-19, 7);
      ctx.lineTo(-17, 8.5);
      ctx.lineTo(-13.5, 3.5);
      ctx.lineTo(-5.5, 3.5);
      ctx.lineTo(-13, 16.5);
      ctx.lineTo(-8, 18);
      ctx.lineTo(6, 3.5);
      ctx.closePath();
      ctx.fill();
      return;
    }

    // Su-34 tactical strike bomber (VKS eggplant grey-blue top coat)
    const wingGrad = ctx.createLinearGradient(0, -18, 0, 18);
    wingGrad.addColorStop(0, '#545F6B');
    wingGrad.addColorStop(0.5, '#3E4752');
    wingGrad.addColorStop(1, '#2A3139');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = 'rgba(15, 20, 26, 0.78)';
    ctx.lineWidth = 0.65;

    // Main swept wings with curved LERX + canards
    ctx.beginPath();
    ctx.moveTo(10, -2.2);
    ctx.lineTo(7, -5.2);
    ctx.lineTo(5, -3.2);
    ctx.lineTo(-8, -18);
    ctx.lineTo(-13, -16.5);
    ctx.lineTo(-5, -3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(10, 2.2);
    ctx.lineTo(7, 5.2);
    ctx.lineTo(5, 3.2);
    ctx.lineTo(-8, 18);
    ctx.lineTo(-13, 16.5);
    ctx.lineTo(-5, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tailplanes
    ctx.fillStyle = '#333B44';
    ctx.beginPath();
    ctx.moveTo(-10, -2.5);
    ctx.lineTo(-16.5, -8.6);
    ctx.lineTo(-18.5, -7);
    ctx.lineTo(-13.5, -2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, 2.5);
    ctx.lineTo(-16.5, 8.6);
    ctx.lineTo(-18.5, 7);
    ctx.lineTo(-13.5, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Twin-engine broad duckbill fuselage
    const hullGrad = ctx.createLinearGradient(0, -3.8, 0, 3.8);
    hullGrad.addColorStop(0, '#626E7B');
    hullGrad.addColorStop(0.5, '#424B56');
    hullGrad.addColorStop(1, '#262C33');
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(20.5, 0);
    ctx.quadraticCurveTo(14, -3.4, 7, -3.6);
    ctx.lineTo(-13.5, -3.8);
    ctx.lineTo(-13.5, 3.8);
    ctx.lineTo(7, 3.6);
    ctx.quadraticCurveTo(14, 3.4, 20.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Side-by-side dark cockpit glazing + nose dielectric cone
    ctx.fillStyle = '#141920';
    ctx.beginPath();
    ctx.ellipse(10.2, 0, 4.0, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200, 215, 230, 0.28)';
    ctx.beginPath();
    ctx.ellipse(11, -0.4, 2.1, 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (id === 'su57-kab') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(21, 0);
      ctx.lineTo(9, -3.4);
      ctx.lineTo(-6, -18);
      ctx.lineTo(-12, -14);
      ctx.lineTo(-7, -4);
      ctx.lineTo(-14, -4);
      ctx.lineTo(-18, -9.2);
      ctx.lineTo(-19.5, -7.2);
      ctx.lineTo(-14.5, 0);
      ctx.lineTo(-19.5, 7.2);
      ctx.lineTo(-18, 9.2);
      ctx.lineTo(-14, 4);
      ctx.lineTo(-7, 4);
      ctx.lineTo(-12, 14);
      ctx.lineTo(-6, 18);
      ctx.lineTo(9, 3.4);
      ctx.closePath();
      ctx.fill();
      return;
    }

    // Trapezoidal stealth wings + chined LEVCON
    const wingGrad = ctx.createLinearGradient(0, -18, 0, 18);
    wingGrad.addColorStop(0, '#5A6470');
    wingGrad.addColorStop(0.5, '#3E4650');
    wingGrad.addColorStop(1, '#282E36');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = 'rgba(15, 20, 26, 0.78)';
    ctx.lineWidth = 0.65;

    ctx.beginPath();
    ctx.moveTo(11, -2.4);
    ctx.lineTo(4.5, -5.4);
    ctx.lineTo(-6, -18);
    ctx.lineTo(-12, -14.2);
    ctx.lineTo(-4.5, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(11, 2.4);
    ctx.lineTo(4.5, 5.4);
    ctx.lineTo(-6, 18);
    ctx.lineTo(-12, 14.2);
    ctx.lineTo(-4.5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle splinter camouflage patch
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.beginPath();
    ctx.moveTo(2, -5.5);
    ctx.lineTo(-6, -14);
    ctx.lineTo(-8.5, -10.5);
    ctx.lineTo(-2, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2, 5.5);
    ctx.lineTo(-6, 14);
    ctx.lineTo(-8.5, 10.5);
    ctx.lineTo(-2, 3.5);
    ctx.closePath();
    ctx.fill();

    // Canted tailplanes
    ctx.fillStyle = '#333A43';
    ctx.beginPath();
    ctx.moveTo(-10, -2.8);
    ctx.lineTo(-17.5, -9.2);
    ctx.lineTo(-19.5, -7);
    ctx.lineTo(-13.5, -2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, 2.8);
    ctx.lineTo(-17.5, 9.2);
    ctx.lineTo(-19.5, 7);
    ctx.lineTo(-13.5, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Blended twin-engine stealth body
    const hullGrad = ctx.createLinearGradient(0, -4, 0, 4);
    hullGrad.addColorStop(0, '#6B7684');
    hullGrad.addColorStop(0.5, '#434B56');
    hullGrad.addColorStop(1, '#262C34');
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(9.5, -3.6);
    ctx.lineTo(-14, -4);
    ctx.lineTo(-14, 4);
    ctx.lineTo(9.5, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold-tinted stealth canopy glass
    ctx.fillStyle = '#181E26';
    ctx.beginPath();
    ctx.ellipse(10.5, 0, 4.4, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(218, 192, 130, 0.32)';
    ctx.beginPath();
    ctx.ellipse(11.3, -0.35, 2.3, 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (id === 'kab') {
    if (shadowOnly) {
      ctx.fillRect(-10, -2.3, 22, 4.6);
      ctx.beginPath();
      ctx.moveTo(3, -1.8);
      ctx.lineTo(-2, -12.5);
      ctx.lineTo(-4.8, -11.8);
      ctx.lineTo(-1, -1.8);
      ctx.lineTo(-1, 1.8);
      ctx.lineTo(-4.8, 11.8);
      ctx.lineTo(-2, 12.5);
      ctx.lineTo(3, 1.8);
      ctx.closePath();
      ctx.fill();
      return;
    }

    // Steel UMPK folding glide wing kit
    ctx.fillStyle = '#9BA4AE';
    ctx.strokeStyle = 'rgba(20, 26, 32, 0.7)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(3.5, -1.8);
    ctx.lineTo(-2.5, -12.5);
    ctx.lineTo(-5.0, -11.6);
    ctx.lineTo(-0.8, -1.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(3.5, 1.8);
    ctx.lineTo(-2.5, 12.5);
    ctx.lineTo(-5.0, 11.6);
    ctx.lineTo(-0.8, 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Olive-drab FAB-500 bomb casing
    const bombGrad = ctx.createLinearGradient(0, -2.5, 0, 2.5);
    bombGrad.addColorStop(0, '#69725C');
    bombGrad.addColorStop(0.5, '#4A5240');
    bombGrad.addColorStop(1, '#2C3225');
    ctx.fillStyle = bombGrad;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.quadraticCurveTo(10, -2.6, 5, -2.5);
    ctx.lineTo(-10, -2.3);
    ctx.lineTo(-10, 2.3);
    ctx.lineTo(5, 2.5);
    ctx.quadraticCurveTo(10, 2.6, 13, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (id === 'kinzhal') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(21, 0);
      ctx.lineTo(8, -2.8);
      ctx.lineTo(-14, -2.8);
      ctx.lineTo(-17, -6.2);
      ctx.lineTo(-17, 6.2);
      ctx.lineTo(-14, 2.8);
      ctx.lineTo(8, 2.8);
      ctx.closePath();
      ctx.fill();
      return;
    }

    ctx.fillStyle = '#383E46';
    ctx.strokeStyle = 'rgba(15, 20, 26, 0.72)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-10, -2.0);
    ctx.lineTo(-16, -6.4);
    ctx.lineTo(-17, -4.4);
    ctx.lineTo(-14, -2.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, 2.0);
    ctx.lineTo(-16, 6.4);
    ctx.lineTo(-17, 4.4);
    ctx.lineTo(-14, 2.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const kinzGrad = ctx.createLinearGradient(0, -2.6, 0, 2.6);
    kinzGrad.addColorStop(0, '#D4DCE4');
    kinzGrad.addColorStop(0.5, '#9BA4AE');
    kinzGrad.addColorStop(1, '#58606A');
    ctx.fillStyle = kinzGrad;
    ctx.beginPath();
    ctx.moveTo(21.5, 0);
    ctx.quadraticCurveTo(14, -2.6, 8, -2.6);
    ctx.lineTo(-14, -2.6);
    ctx.lineTo(-14, 2.6);
    ctx.lineTo(8, 2.6);
    ctx.quadraticCurveTo(14, 2.6, 21.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark ablative heatshield cone
    ctx.fillStyle = '#252930';
    ctx.beginPath();
    ctx.moveTo(21.5, 0);
    ctx.lineTo(11, -2.1);
    ctx.lineTo(11, 2.1);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (id === 'kh22') {
    if (shadowOnly) {
      ctx.fillRect(-14, -2.4, 32, 4.8);
      ctx.beginPath();
      ctx.moveTo(4, -2.2);
      ctx.lineTo(-6, -12.8);
      ctx.lineTo(-9, -11.5);
      ctx.lineTo(-3, -2.2);
      ctx.lineTo(-3, 2.2);
      ctx.lineTo(-9, 11.5);
      ctx.lineTo(-6, 12.8);
      ctx.lineTo(4, 2.2);
      ctx.closePath();
      ctx.fill();
      return;
    }

    ctx.fillStyle = '#F2EFE6';
    ctx.strokeStyle = 'rgba(18, 23, 28, 0.72)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(4.5, -2.1);
    ctx.lineTo(-6, -12.6);
    ctx.lineTo(-9, -11.2);
    ctx.lineTo(-2.5, -2.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4.5, 2.1);
    ctx.lineTo(-6, 12.6);
    ctx.lineTo(-9, 11.2);
    ctx.lineTo(-2.5, 2.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const kh22Grad = ctx.createLinearGradient(0, -2.7, 0, 2.7);
    kh22Grad.addColorStop(0, '#FAF8F0');
    kh22Grad.addColorStop(0.5, '#DFDBD0');
    kh22Grad.addColorStop(1, '#9E9A8E');
    ctx.fillStyle = kh22Grad;
    ctx.beginPath();
    ctx.moveTo(19.5, 0);
    ctx.quadraticCurveTo(13, -2.7, 8, -2.7);
    ctx.lineTo(-14, -2.7);
    ctx.lineTo(-14, 2.7);
    ctx.lineTo(8, 2.7);
    ctx.quadraticCurveTo(13, 2.7, 19.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red seeker nosecone
    ctx.fillStyle = '#C92A2A';
    ctx.beginPath();
    ctx.moveTo(19.5, 0);
    ctx.quadraticCurveTo(14, -2.2, 10.5, -2.3);
    ctx.lineTo(10.5, 2.3);
    ctx.quadraticCurveTo(14, 2.2, 19.5, 0);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // Cruise & jet missile-drones: kalibr, banderol, kh101, kh69, neptune, palyanytsya, peklo, flamingo
  const wingSpan =
    id === 'kh101' || id === 'flamingo'
      ? 16.5
      : id === 'palyanytsya' || id === 'banderol'
        ? 11.5
        : 13;
  if (shadowOnly) {
    ctx.fillRect(-13, -2.0, 28, 4.0);
    ctx.beginPath();
    ctx.moveTo(4, -1.8);
    ctx.lineTo(-3, -wingSpan);
    ctx.lineTo(-5.8, -wingSpan);
    ctx.lineTo(-1, -1.8);
    ctx.lineTo(-1, 1.8);
    ctx.lineTo(-5.8, wingSpan);
    ctx.lineTo(-3, wingSpan);
    ctx.lineTo(4, 1.8);
    ctx.closePath();
    ctx.fill();
    return;
  }

  const isKh101 = id === 'kh101';
  const isKh69 = id === 'kh69';
  const isFlamingo = id === 'flamingo';
  const isPalyanytsya = id === 'palyanytsya';
  const isNeptune = id === 'neptune';
  const wingColor = isKh101
    ? '#F1F5F9'
    : isKh69
      ? '#B4BCC4'
      : isFlamingo
        ? '#2C3138'
        : isPalyanytsya
          ? '#4B525A'
          : isNeptune
            ? '#E5EBF2'
            : '#A4AEB8';

  ctx.fillStyle = wingColor;
  ctx.strokeStyle = 'rgba(15, 20, 26, 0.72)';
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(4.5, -1.6);
  ctx.lineTo(-3.5, -wingSpan);
  ctx.lineTo(-6.2, -wingSpan + 1.0);
  ctx.lineTo(-1, -1.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(4.5, 1.6);
  ctx.lineTo(-3.5, wingSpan);
  ctx.lineTo(-6.2, wingSpan - 1.0);
  ctx.lineTo(-1, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail fins
  ctx.fillStyle = isFlamingo ? '#22262C' : isNeptune ? '#DDE3EA' : '#3C434B';
  ctx.beginPath();
  ctx.moveTo(-9, -1.5);
  ctx.lineTo(-13.5, -5.4);
  ctx.lineTo(-15, -4.3);
  ctx.lineTo(-12, -1.5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-9, 1.5);
  ctx.lineTo(-13.5, 5.4);
  ctx.lineTo(-15, 4.3);
  ctx.lineTo(-12, 1.5);
  ctx.closePath();
  ctx.fill();

  const crGrad = ctx.createLinearGradient(0, -2.3, 0, 2.3);
  if (isKh101) {
    crGrad.addColorStop(0, '#F8FAFC');
    crGrad.addColorStop(0.5, '#DDE4EC');
    crGrad.addColorStop(1, '#94A3B8');
  } else if (isKh69) {
    crGrad.addColorStop(0, '#C8D0D8');
    crGrad.addColorStop(0.5, '#9BA4AE');
    crGrad.addColorStop(1, '#646C76');
  } else if (isNeptune) {
    crGrad.addColorStop(0, '#F8FAFC');
    crGrad.addColorStop(0.5, '#E2E8F0');
    crGrad.addColorStop(1, '#94A3B8');
  } else if (isPalyanytsya) {
    crGrad.addColorStop(0, '#5D6570');
    crGrad.addColorStop(0.5, '#3F464F');
    crGrad.addColorStop(1, '#252A30');
  } else if (isFlamingo) {
    crGrad.addColorStop(0, '#444A52');
    crGrad.addColorStop(0.5, '#2A2F36');
    crGrad.addColorStop(1, '#181B20');
  } else {
    crGrad.addColorStop(0, '#D2DAE2');
    crGrad.addColorStop(0.5, '#9BA4AE');
    crGrad.addColorStop(1, '#58606A');
  }
  ctx.fillStyle = crGrad;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.quadraticCurveTo(13, -2.4, 9.5, -2.3);
  ctx.lineTo(-13, -2.2);
  ctx.lineTo(-13, 2.2);
  ctx.lineTo(9.5, 2.3);
  ctx.quadraticCurveTo(13, 2.4, 17, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (isFlamingo) {
    // Dorsal turbojet nacelle on FP-5
    ctx.fillStyle = '#20242A';
    ctx.fillRect(-10, -1.2, 8.5, 2.4);
  }

  // Realistic dark dielectric or muted primer nosecone
  ctx.fillStyle = isFlamingo
    ? '#23272D'
    : isPalyanytsya
      ? '#7B828A'
      : isNeptune
        ? '#3E4650'
        : id === 'kalibr'
          ? '#7D3B3B'
          : '#262B31';
  ctx.beginPath();
  ctx.moveTo(17.2, 0);
  ctx.quadraticCurveTo(13.5, -2.0, 11, -2.0);
  ctx.lineTo(11, 2.0);
  ctx.quadraticCurveTo(13.5, 2.0, 17.2, 0);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws a realistic falling aerial bomb (FAB-500) toward ground impact.
 */
export function drawFallingBomb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  headingRad: number,
  progress: number,
) {
  const p = Math.max(0, Math.min(1, progress));
  const altitudePx = (1 - p * p) * 16;
  const scale = 1.05 - p * 0.35;

  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.2 + p * 0.32})`;
  ctx.beginPath();
  ctx.arc(0, 0, 3.0 - p * 1.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -altitudePx);
  ctx.rotate(headingRad);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#4B5340';
  ctx.strokeStyle = 'rgba(20, 24, 18, 0.8)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.ellipse(0, 0, 4.6, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2E3428';
  ctx.fillRect(-5.2, -2.0, 2.0, 4.0);
  ctx.restore();
}

/**
 * Draws realistic multi-stage detonation:
 * 1. Thermal ground flash illumination
 * 2. Atmospheric Mach pressure wave + dirt blast ring
 * 3. Billowing turbulent smoke column with warm fire underglow
 * 4. Multi-lobe turbulent plasma fireball
 * 5. Ballistic glowing shrapnel streaks
 */
export function drawExplosion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  explosion: ActiveExplosion,
  lightweight = false,
) {
  const t = Math.min(1, explosion.age / Math.max(0.1, explosion.duration));
  const p = explosion.power;

  ctx.save();
  ctx.translate(x, y);

  // 0. Ground scorch & blast crater ring (persists subtly through smoke dissipation)
  if (t > 0.03) {
    const scorchFade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : Math.min(1, (t - 0.03) / 0.08);
    const scorchRad = 18 * p;
    if (lightweight) {
      ctx.fillStyle = `rgba(18, 14, 12, ${scorchFade * 0.42})`;
      ctx.beginPath();
      ctx.arc(0, 0, scorchRad * 0.85, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const sGrad = ctx.createRadialGradient(0, 0, 1.5, 0, 0, scorchRad);
      sGrad.addColorStop(0, `rgba(12, 10, 9, ${scorchFade * 0.72})`);
      sGrad.addColorStop(0.45, `rgba(28, 22, 18, ${scorchFade * 0.46})`);
      sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.arc(0, 0, scorchRad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 1. Brief initial thermal flash (0..0.11)
  if (!lightweight && t < 0.11) {
    const flashT = t / 0.11;
    const flashAlpha = Math.pow(1 - flashT, 1.45) * 0.72;
    const flashRad = (20 + flashT * 74) * p;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flashGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, flashRad);
    flashGrad.addColorStop(0, `rgba(255, 250, 232, ${flashAlpha})`);
    flashGrad.addColorStop(0.32, `rgba(254, 215, 130, ${flashAlpha * 0.68})`);
    flashGrad.addColorStop(0.68, `rgba(234, 88, 12, ${flashAlpha * 0.24})`);
    flashGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = flashGrad;
    ctx.beginPath();
    ctx.arc(0, 0, flashRad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Subtle supersonic shockwave ring (0..0.22)
  if (!lightweight && t < 0.22) {
    const waveT = t / 0.22;
    const eased = 1 - Math.pow(1 - waveT, 2.4);
    const waveRadius = (12 + eased * 88) * p;
    const alpha = Math.max(0, 1 - waveT) * 0.62;

    const ringGrad = ctx.createRadialGradient(
      0,
      0,
      Math.max(1, waveRadius - 8),
      0,
      0,
      waveRadius + 2,
    );
    ringGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    ringGrad.addColorStop(0.55, `rgba(241, 245, 249, ${alpha * 0.55})`);
    ringGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(0, 0, waveRadius + 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Ballistic shrapnel sparks radiating from blast center (early burst)
  if (!lightweight) {
    for (const part of explosion.particles) {
      if (explosion.age > part.life) continue;
      const pt = explosion.age / part.life;
      const drag = 1 - pt * 0.45;
      const px = Math.cos(part.angle) * part.speed * explosion.age * drag;
      const py = Math.sin(part.angle) * part.speed * explosion.age * drag + pt * pt * 20;

      const prevAge = Math.max(0, explosion.age - 0.032);
      const prevPt = prevAge / part.life;
      const prevDrag = 1 - prevPt * 0.45;
      const tx = Math.cos(part.angle) * part.speed * prevAge * prevDrag;
      const ty = Math.sin(part.angle) * part.speed * prevAge * prevDrag + prevPt * prevPt * 20;

      ctx.globalAlpha = Math.max(0, 1 - pt) * 0.88;
      ctx.strokeStyle = part.color;
      ctx.lineWidth = part.size * (1 - pt * 0.35);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // 4. Primary volumetric turbulent fireball -> glowing-ember dark smoke -> dissipating smoke plume
  const spriteRad = (62 + t * 20) * Math.max(0.68, Math.min(1.85, p));
  drawVolumetricExplosionSprite(
    ctx,
    t,
    spriteRad,
    explosion.rotationRad ?? 0,
    Boolean(explosion.flipX),
    1,
  );

  ctx.restore();
}

/**
 * Draws a top-down ППО (air defense) unit + rotating search radar + radar range circle + ammo counter.
 */
export function drawAirDefenseUnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rangePx: number,
  spec: AirDefenseSpec,
  options: {
    ammo?: number;
    maxAmmo?: number;
    hp?: number;
    maxHp?: number;
    cooldownRemainingSec?: number;
    cooldownTotalSec?: number;
    aimAngleRad?: number;
    chassisAngleRad?: number;
    extendedRangePx?: number;
    isPreview?: boolean;
    previewValid?: boolean;
    hovered?: boolean;
    isTargetLocked?: boolean;
    isAi?: boolean;
    seed?: number;
    timeSec: number;
  },
) {
  const {
    ammo = spec.maxAmmo,
    maxAmmo = spec.maxAmmo,
    hp = spec.maxHp,
    maxHp = spec.maxHp,
    cooldownRemainingSec = 0,
    cooldownTotalSec = spec.cooldownSec,
    aimAngleRad = -Math.PI / 3,
    chassisAngleRad = aimAngleRad,
    extendedRangePx,
    isPreview = false,
    previewValid = true,
    hovered = false,
    isTargetLocked = false,
    isAi = false,
    seed: unitSeedOpt,
    timeSec,
  } = options;
  const unitSeed = unitSeedOpt ?? 1.7;

  const isRadar = Boolean(spec.isRadar);
  const hpRatio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  const isDead = !isPreview && hp <= 0;
  const isDamaged = !isPreview && hpRatio < 0.995;
  const isEmpty = !isPreview && !isRadar && ammo <= 0;
  const isReloading =
    !isPreview && !isDead && !isRadar && !isEmpty && cooldownRemainingSec > 0.05 && cooldownTotalSec > 0;
  const cooldownProgress = isReloading
    ? Math.max(0, Math.min(1, 1 - cooldownRemainingSec / cooldownTotalSec))
    : 1;

  ctx.save();
  ctx.translate(x, y);

  // Extended radar-boosted range ring for firing ППО batteries linked to a Radar ПВО
  if (!isDead && !isEmpty && !isRadar && extendedRangePx && extendedRangePx > rangePx + 2) {
    ctx.save();
    ctx.globalAlpha = hovered ? 0.52 : 0.32;
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, extendedRangePx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Radar coverage zone circle (always subtly visible, brighter on preview/hover)
  if (!isEmpty && !isDead) {
    const strokeAlpha = isPreview ? (previewValid ? 0.65 : 0.7) : hovered ? 0.55 : isRadar ? 0.38 : 0.28;
    const fillAlpha = isPreview ? 0.08 : hovered ? 0.06 : isRadar ? 0.04 : 0.03;
    ctx.save();
    ctx.fillStyle = isPreview && !previewValid ? 'rgba(239, 68, 68, 0.09)' : `${spec.accentColor}`;
    ctx.globalAlpha = fillAlpha;
    ctx.beginPath();
    ctx.arc(0, 0, rangePx, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = strokeAlpha;
    ctx.strokeStyle = isPreview && !previewValid ? '#EF4444' : spec.accentColor;
    ctx.lineWidth = isPreview || hovered ? 1.5 : isRadar ? 1.3 : 1.1;
    ctx.setLineDash(isRadar ? [8, 5] : [6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, rangePx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rotating radar sweep sector on active units (skip for optical MG pickup)
    if (!isPreview && spec.id !== 'mg-pickup') {
      const sweepAngle = (timeSec * (isRadar ? 1.1 : 1.45)) % (Math.PI * 2);
      ctx.globalAlpha = isRadar ? 0.16 : 0.14;
      ctx.fillStyle = spec.accentColor;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rangePx, sweepAngle, sweepAngle + (isRadar ? 0.55 : 0.42));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  if (isDead) {
    const isLongPvo =
      spec.id === 'patriot' ||
      spec.id === 's400' ||
      spec.id === 's300' ||
      spec.id === 's300vm';
    drawScorchedCrater(ctx, isLongPvo ? 26 : 22, unitSeed);
  }

  if (isPreview) {
    ctx.globalAlpha = previewValid ? 0.88 : 0.7;
  } else if (isEmpty && !isDead) {
    ctx.globalAlpha = 0.7;
  }

  // Cooldown recharge ring around ППО unit during multi-second reload
  if (isReloading) {
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + cooldownProgress * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3D Three.js Directional Vehicle + Rotating Turret/Radar (or graceful 2D fallback)
  const isLongSam =
    spec.id === 'patriot' ||
    spec.id === 's400' ||
    spec.id === 's300' ||
    spec.id === 's300vm';
  const pvoDrawSize = spec.id === 'mg-pickup' ? 62 : isLongSam ? 82 : isRadar ? 76 : 74;
  const effectiveChassisRad =
    spec.id === 'mg-pickup'
      ? chassisAngleRad
      : isRadar
        ? -0.45
        : -0.38;
  const effectiveTurretRad = isRadar
    ? (isPreview || isDead ? 0.35 : (timeSec * 2.15) % (Math.PI * 2))
    : aimAngleRad;

  const layers3d = getPvo3DMapLayers(
    spec.id,
    effectiveChassisRad,
    effectiveTurretRad,
    ammo,
    pvoDrawSize,
  );

  if (layers3d) {
    if (!layers3d.turretRotates && layers3d.fullSprite) {
      const residual = effectiveChassisRad - layers3d.binRad;
      const drawFull = isDead ? getCharredSpriteCanvas(layers3d.fullSprite) : layers3d.fullSprite;
      ctx.save();
      ctx.rotate(residual);
      ctx.drawImage(
        drawFull,
        -pvoDrawSize / 2,
        -pvoDrawSize / 2,
        pvoDrawSize,
        pvoDrawSize,
      );
      ctx.restore();
    } else if (layers3d.chassisSprite && layers3d.turretSprite) {
      const chResidual = effectiveChassisRad - layers3d.binRad;
      const drawChassis = isDead
        ? getCharredSpriteCanvas(layers3d.chassisSprite)
        : layers3d.chassisSprite;
      const drawTurret = isDead
        ? getCharredSpriteCanvas(layers3d.turretSprite)
        : layers3d.turretSprite;
      ctx.save();
      ctx.rotate(chResidual);
      ctx.drawImage(
        drawChassis,
        -pvoDrawSize / 2,
        -pvoDrawSize / 2,
        pvoDrawSize,
        pvoDrawSize,
      );
      ctx.restore();

      const tuResidual = effectiveTurretRad - layers3d.turretBinRad;
      ctx.save();
      ctx.translate(layers3d.turretOffsetX, layers3d.turretOffsetY);
      ctx.rotate(tuResidual);
      ctx.drawImage(
        drawTurret,
        -pvoDrawSize / 2,
        -pvoDrawSize / 2,
        pvoDrawSize,
        pvoDrawSize,
      );
      ctx.restore();
    }
  } else {
    // 2D fallback when WebGL is unavailable
    ctx.save();
    if (isDead) {
      ctx.filter = 'brightness(0.11) contrast(1.3) saturate(0)';
    }
    ctx.rotate(spec.id === 'mg-pickup' ? chassisAngleRad : aimAngleRad);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
    ctx.beginPath();
    ctx.roundRect(
      spec.id === 'mg-pickup' ? -13 : -15,
      spec.id === 'mg-pickup' ? -7.5 : -9,
      spec.id === 'mg-pickup' ? 28 : 32,
      spec.id === 'mg-pickup' ? 16.5 : 20,
      4,
    );
    ctx.fill();
    drawRealisticPvoTopDown(ctx, spec.id, ammo);
    ctx.restore();

    if (spec.id === 'mg-pickup') {
      ctx.save();
      if (isDead) {
        ctx.filter = 'brightness(0.11) contrast(1.3) saturate(0)';
      }
      ctx.rotate(chassisAngleRad);
      ctx.translate(-5.8, 0);
      ctx.rotate(aimAngleRad - chassisAngleRad);
      ctx.fillStyle = '#333940';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#737B84';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(3.2, 0);
      ctx.lineTo(11.5, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (isTargetLocked && !isPreview && !isDead) {
    const lockPulse = 1 + Math.sin(timeSec * 8) * 0.09;
    ctx.save();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 22 * lockPulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Realistic roaring fire & thick black smoke if damaged or destroyed (0 HP)
  if (isDamaged || isDead) {
    drawRealisticBurningPlume(
      ctx,
      isLongSam ? 0.92 : 0.78,
      1 - hpRatio,
      timeSec,
      unitSeed,
      isDead,
      [
        { ox: -2.2, oy: -2, weight: 1.0 },
        { ox: 3.4, oy: 0.5, weight: 0.72 },
      ],
    );
  }

  if (isPreview && !previewValid) {
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-9, -9);
    ctx.lineTo(9, 9);
    ctx.moveTo(9, -9);
    ctx.lineTo(-9, 9);
    ctx.stroke();
  }

  // Compact HP bar above damaged, destroyed, or hovered ППО unit
  if (!isPreview && (isDamaged || isDead || hovered || isTargetLocked)) {
    const barW = 30;
    const barH = 3.5;
    const barX = -barW / 2;
    const barY = -23;
    ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
    ctx.beginPath();
    ctx.roundRect(barX - 1, barY - 1, barW + 2, barH + 2, 2);
    ctx.fill();
    if (hpRatio > 0) {
      ctx.fillStyle = hpRatio > 0.55 ? '#22C55E' : hpRatio > 0.25 ? '#F59E0B' : '#EF4444';
      ctx.fillRect(barX, barY, Math.max(2, barW * hpRatio), barH);
    }
  }

  // Ammo / Radar / Destroyed counter badge below ППО unit
  if (!isPreview) {
    ctx.globalAlpha = 1;
    const badgeText = isDead
      ? `${spec.shortName} · 0/${maxHp} HP`
      : isRadar
        ? `${spec.shortName} · ${Math.ceil(hp)}/${maxHp} HP`
        : isReloading
          ? `${spec.shortName} · ${ammo}/${maxAmmo} · КД ${cooldownRemainingSec.toFixed(1)}с`
          : `${spec.shortName} · ${ammo}/${maxAmmo}`;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    const bw = ctx.measureText(badgeText).width + 10;
    const bx = -bw / 2;
    const by = 19;
    ctx.fillStyle = isDead
      ? 'rgba(18, 8, 8, 0.94)'
      : isEmpty
        ? 'rgba(69, 10, 10, 0.92)'
        : isReloading
          ? 'rgba(28, 20, 7, 0.92)'
          : 'rgba(7, 13, 23, 0.9)';
    ctx.strokeStyle = isDead
      ? 'rgba(127, 29, 29, 0.9)'
      : isEmpty
        ? 'rgba(239, 68, 68, 0.75)'
        : isReloading
          ? 'rgba(245, 158, 11, 0.75)'
          : isAi
            ? 'rgba(239, 68, 68, 0.75)'
            : `${spec.accentColor}99`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 15, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isDead
      ? '#FCA5A5'
      : isRadar
        ? '#67E8F9'
        : isEmpty
          ? '#FCA5A5'
          : isReloading
            ? '#FDE68A'
            : '#F8FAFC';
    ctx.fillText(badgeText, bx + 5, by + 11);
  }

  ctx.restore();
}

/**
 * Draws a multi-stage realistic missile launch animation directly from a ППО launcher:
 * - S-300PS: vertical cold-launch gas-generator puff + ejecting missile + mid-air booster ignition
 * - IRIS-T SLM: vertical VLS efflux smoke collar + bright vertical booster flame column
 * - Patriot M901: canted canister forward ignition spear + fierce rear backblast jet & dust ring
 * - Gepard / MG Pickup: muzzle blasts & propellant wisps
 */
export function drawPvoLaunchPlume(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleRad: number,
  age: number,
  duration: number,
  isGun: boolean,
  isSmallBullet: boolean,
  accentColor: string,
  airDefenseId?: AirDefenseId,
) {
  const t = Math.min(1, age / Math.max(0.05, duration));
  ctx.save();
  ctx.translate(x, y);

  if (isGun) {
    ctx.rotate(angleRad);
    const isSingleBarrelGun = isSmallBullet || airDefenseId === 'skynex';
    const muzzleX = isSmallBullet ? 15 : 22;
    const offsets = isSingleBarrelGun ? [0] : [-6, 6];
    if (t < 0.48) {
      const fAlpha = 1 - t / 0.48;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const oy of offsets) {
        const rad = (isSmallBullet ? 6.5 : 10.5) * (0.65 + (t / 0.48) * 0.55);
        const grad = ctx.createRadialGradient(muzzleX, oy, 0, muzzleX, oy, rad);
        grad.addColorStop(0, `rgba(255, 255, 244, ${fAlpha})`);
        grad.addColorStop(0.45, `rgba(253, 224, 71, ${fAlpha * 0.85})`);
        grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(muzzleX, oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    const puffAlpha = Math.sin(t * Math.PI) * 0.42;
    const puffRad = (isSmallBullet ? 4.5 : 8) + t * 10;
    const sGrad = ctx.createRadialGradient(muzzleX + t * 7, 0, 0.5, muzzleX + t * 7, 0, puffRad);
    sGrad.addColorStop(0, `rgba(226, 232, 240, ${puffAlpha})`);
    sGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(muzzleX + t * 7, 0, puffRad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // SAM Battery Launch Animation
  const isS400 = airDefenseId === 's400' || airDefenseId === 's300vm';
  const isS300 = airDefenseId === 's300' || isS400;
  const isTorM2 = airDefenseId === 'tor-m2';
  const isIris = airDefenseId === 'iris-t';
  const isBukM3 =
    airDefenseId === 'buk-m3' ||
    airDefenseId === 'buk-m1' ||
    airDefenseId === 'osa' ||
    airDefenseId === 'strela-10';
  const isPantsir = airDefenseId === 'pantsir-s1' || airDefenseId === 'tunguska';
  const isVerticalVls = isS300 || isIris || isTorM2;

  // 1. Expanding ground pad dust/efflux shock ring
  const maxRingWindow = isS400 ? 0.56 : 0.48;
  if (t < maxRingWindow) {
    const rT = t / maxRingWindow;
    const ringRad = (isS400 ? 13 : 10) + (1 - Math.pow(1 - rT, 2.2)) * (isS400 ? 44 : 34);
    const ringAlpha = (1 - rT) * (isS400 ? 0.78 : 0.65);
    ctx.strokeStyle = isS400
      ? `rgba(226, 232, 240, ${ringAlpha * 0.85})`
      : `rgba(203, 213, 225, ${ringAlpha * 0.72})`;
    ctx.lineWidth = Math.max(1.2, (1 - rT) * (isS400 ? 6.4 : 5.2));
    ctx.beginPath();
    ctx.ellipse(0, 2, ringRad, ringRad * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 2. Lingering multi-lobe pad launch smoke cloud illuminated by rocket motor underglow
  const smokeFade = Math.sin(Math.min(1, t * 1.65) * Math.PI * 0.5) * Math.pow(1 - t, 1.15);
  const glowWarmth = t < 0.42 ? Math.pow(1 - t / 0.42, 1.3) : 0;
  const backDirX = -Math.cos(angleRad);
  const backDirY = -Math.sin(angleRad);

  const puffs = isVerticalVls
    ? [
        { ox: -11 * t, oy: -4 - 15 * t, r: (isS400 ? 11 : 9) + t * 22 },
        { ox: 12 * t, oy: -2 - 12 * t, r: (isS400 ? 10 : 8) + t * 20 },
        { ox: 0, oy: 4 - 8 * t, r: (isS400 ? 12 : 10) + t * 24 },
        { ox: -5 * t, oy: -20 * t, r: 8 + t * 17 },
      ]
    : [
        { ox: backDirX * (6 + t * 24), oy: backDirY * (6 + t * 24), r: 9 + t * 21 },
        { ox: backDirX * (12 + t * 32) - 4, oy: backDirY * (12 + t * 32) - 5, r: 8 + t * 18 },
        { ox: backDirX * (10 + t * 28) + 4, oy: backDirY * (10 + t * 28) + 4, r: 8 + t * 17 },
        { ox: 0, oy: 0, r: 10 + t * 16 },
      ];

  for (const p of puffs) {
    const cg = ctx.createRadialGradient(p.ox, p.oy, 1, p.ox, p.oy, p.r);
    const rC = Math.min(255, Math.round(215 + glowWarmth * 40));
    const gC = Math.min(255, Math.round(220 - glowWarmth * 45));
    const bC = Math.round(228 - glowWarmth * 125);
    cg.addColorStop(0, `rgba(${rC}, ${gC}, ${bC}, ${smokeFade * 0.74})`);
    cg.addColorStop(0.5, `rgba(148, 163, 184, ${smokeFade * 0.45})`);
    cg.addColorStop(1, 'rgba(100, 116, 139, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(p.ox, p.oy, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Battery-specific multi-stage launch FX
  if (isS300) {
    // S-300 / S-400 Triumph Cold-Launch Sequence:
    // Phase A (0..0.30): Gas-generator steam burst + missile climbing vertically out of canister
    if (t < 0.3) {
      const cT = t / 0.3;
      const ejectY = -11 - cT * (isS400 ? 30 : 24);
      const steamAlpha = Math.sin(cT * Math.PI) * (isS400 ? 0.95 : 0.85);
      const steamRad = (isS400 ? 14 : 11) + cT * (isS400 ? 14 : 10);
      const sg = ctx.createRadialGradient(-2, -10, 0, -2, -10, steamRad);
      sg.addColorStop(0, `rgba(248, 250, 252, ${steamAlpha})`);
      sg.addColorStop(0.55, `rgba(186, 230, 253, ${steamAlpha * 0.62})`);
      sg.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(-2, -10, steamRad, 0, Math.PI * 2);
      ctx.fill();

      // Ejected 48N6/40N6 SAM emerging vertically out of canister
      ctx.save();
      ctx.translate(-2, ejectY);
      ctx.fillStyle = isS400 ? '#E2E8F0' : '#F1F5F9';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, isS400 ? -12 : -10);
      ctx.lineTo(2.7, -4);
      ctx.lineTo(2.7, 9);
      ctx.lineTo(-2.7, 9);
      ctx.lineTo(-2.7, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Phase B (0.12..0.56): Mid-air main solid-rocket motor ignition above TEL!
    const ignEnd = isS400 ? 0.58 : 0.52;
    if (t >= 0.12 && t < ignEnd) {
      const mT = (t - 0.12) / (ignEnd - 0.12);
      const mAlpha = Math.sin(Math.min(1, mT * 1.4) * Math.PI * 0.5) * (1 - mT);
      const ignY = (isS400 ? -32 : -28) - mT * 15;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fRad = (isS400 ? 22 : 18) + mT * (isS400 ? 22 : 18);
      const fg = ctx.createRadialGradient(-2, ignY, 0, -2, ignY, fRad);
      fg.addColorStop(0, `rgba(255, 255, 255, ${mAlpha})`);
      fg.addColorStop(0.32, `rgba(253, 224, 71, ${mAlpha * 0.94})`);
      fg.addColorStop(0.68, `rgba(249, 115, 22, ${mAlpha * 0.6})`);
      fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(-2, ignY, fRad, 0, Math.PI * 2);
      ctx.fill();

      // Downward motor flame cone blasting onto the TEL
      const jetG = ctx.createLinearGradient(-2, ignY, -2, -5);
      jetG.addColorStop(0, `rgba(255, 255, 240, ${mAlpha})`);
      jetG.addColorStop(0.55, `rgba(251, 146, 60, ${mAlpha * 0.85})`);
      jetG.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = jetG;
      ctx.beginPath();
      ctx.moveTo(-5.5, ignY);
      ctx.lineTo(1.5, ignY);
      ctx.lineTo(isS400 ? 7 : 5, -5);
      ctx.lineTo(isS400 ? -11 : -9, -5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (isTorM2) {
    // Tor-M2K Vertical Cold-Eject + Mid-Air Pitch-Over Ignition toward target angleRad
    if (t < 0.25) {
      const cT = t / 0.25;
      const ejectY = -6 - cT * 20;
      const steamAlpha = Math.sin(cT * Math.PI) * 0.88;
      const sg = ctx.createRadialGradient(0, -4, 0, 0, -4, 12 + cT * 10);
      sg.addColorStop(0, `rgba(248, 250, 252, ${steamAlpha})`);
      sg.addColorStop(0.6, `rgba(203, 213, 225, ${steamAlpha * 0.55})`);
      sg.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, -4, 12 + cT * 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, ejectY);
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(2, -3);
      ctx.lineTo(2, 6);
      ctx.lineTo(-2, 6);
      ctx.lineTo(-2, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (t >= 0.14 && t < 0.56) {
      const pT = (t - 0.14) / 0.42;
      const pAlpha = Math.sin(Math.min(1, pT * 1.5) * Math.PI * 0.5) * (1 - pT);
      const pitchX = Math.cos(angleRad) * (6 + pT * 20);
      const pitchY = -20 + Math.sin(angleRad) * (6 + pT * 20);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fRad = 15 + pT * 13;
      const fg = ctx.createRadialGradient(pitchX, pitchY, 0, pitchX, pitchY, fRad);
      fg.addColorStop(0, `rgba(255, 255, 255, ${pAlpha})`);
      fg.addColorStop(0.35, `rgba(253, 224, 71, ${pAlpha * 0.9})`);
      fg.addColorStop(0.75, `rgba(249, 115, 22, ${pAlpha * 0.45})`);
      fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(pitchX, pitchY, fRad, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(pitchX, pitchY);
      ctx.rotate(angleRad);
      const spearG = ctx.createLinearGradient(0, 0, 20 + pT * 14, 0);
      spearG.addColorStop(0, `rgba(255, 255, 240, ${pAlpha})`);
      spearG.addColorStop(0.55, `rgba(251, 146, 60, ${pAlpha * 0.8})`);
      spearG.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = spearG;
      ctx.beginPath();
      ctx.moveTo(-4, -2.5);
      ctx.lineTo(20 + pT * 14, 0);
      ctx.lineTo(-4, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (isIris) {
    // IRIS-T SLM Hot Vertical VLS Launch: blazing vertical pillar + climbing missile
    if (t < 0.44) {
      const fT = t / 0.44;
      const fAlpha = 1 - Math.pow(fT, 1.3);
      const climbY = -12 - fT * 36;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const baseGlow = ctx.createRadialGradient(0, -6, 0, 0, -6, 22 + fT * 12);
      baseGlow.addColorStop(0, `rgba(255, 255, 240, ${fAlpha})`);
      baseGlow.addColorStop(0.4, `rgba(251, 191, 36, ${fAlpha * 0.85})`);
      baseGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = baseGlow;
      ctx.beginPath();
      ctx.arc(0, -6, 22 + fT * 12, 0, Math.PI * 2);
      ctx.fill();

      const colG = ctx.createLinearGradient(0, climbY + 8, 0, -4);
      colG.addColorStop(0, `rgba(255, 255, 255, ${fAlpha})`);
      colG.addColorStop(0.5, `rgba(253, 224, 71, ${fAlpha * 0.85})`);
      colG.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = colG;
      ctx.beginPath();
      ctx.moveTo(-3.2, climbY + 8);
      ctx.lineTo(3.2, climbY + 8);
      ctx.lineTo(6.5, -4);
      ctx.lineTo(-6.5, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (isPantsir) {
    // Pantsir-S1 57E6 Hyper-velocity Booster Launch from side missile racks
    ctx.rotate(angleRad);
    if (t < 0.42) {
      const fT = t / 0.42;
      const fAlpha = 1 - Math.pow(fT, 1.2);
      const rackY = ((Math.round(angleRad * 10) & 1) === 0 ? -1 : 1) * 5.5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Crisp hyper-velocity forward ignition needle from 57E6 tube
      const needleLen = 22 + fT * 30;
      const needleG = ctx.createLinearGradient(6, rackY, 6 + needleLen, rackY);
      needleG.addColorStop(0, `rgba(255, 255, 255, ${fAlpha})`);
      needleG.addColorStop(0.35, `rgba(254, 240, 138, ${fAlpha * 0.92})`);
      needleG.addColorStop(0.75, `rgba(249, 115, 22, ${fAlpha * 0.55})`);
      needleG.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = needleG;
      ctx.beginPath();
      ctx.moveTo(6, rackY - 2.6);
      ctx.lineTo(6 + needleLen, rackY);
      ctx.lineTo(6, rackY + 2.6);
      ctx.closePath();
      ctx.fill();

      // Compact back-flash puff from open tube aft
      const aftG = ctx.createLinearGradient(-4, rackY, -18 - fT * 10, rackY);
      aftG.addColorStop(0, `rgba(255, 248, 225, ${fAlpha * 0.85})`);
      aftG.addColorStop(0.6, `rgba(251, 146, 60, ${fAlpha * 0.45})`);
      aftG.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = aftG;
      ctx.beginPath();
      ctx.moveTo(-4, rackY - 2.2);
      ctx.lineTo(-18 - fT * 10, rackY);
      ctx.lineTo(-4, rackY + 2.2);
      ctx.closePath();
      ctx.fill();

      const flashG = ctx.createRadialGradient(5, rackY, 0, 5, rackY, 13 + fT * 7);
      flashG.addColorStop(0, `rgba(255, 255, 255, ${fAlpha})`);
      flashG.addColorStop(0.5, `${accentColor}66`);
      flashG.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = flashG;
      ctx.beginPath();
      ctx.arc(5, rackY, 13 + fT * 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (isBukM3) {
    // Buk-M3 9M317M Canted Sealed-Canister Launch: front cap blast + fiery twin-plume jet!
    ctx.rotate(angleRad);
    if (t < 0.5) {
      const fT = t / 0.5;
      const fAlpha = 1 - Math.pow(fT, 1.25);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Heavy canister exit plume + pressurized gas ring at nose mouth
      const fwdLen = 26 + fT * 26;
      const fwdG = ctx.createLinearGradient(8, 0, fwdLen, 0);
      fwdG.addColorStop(0, `rgba(255, 255, 255, ${fAlpha})`);
      fwdG.addColorStop(0.4, `rgba(253, 224, 71, ${fAlpha * 0.9})`);
      fwdG.addColorStop(0.8, `rgba(249, 115, 22, ${fAlpha * 0.52})`);
      fwdG.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = fwdG;
      ctx.beginPath();
      ctx.moveTo(8, -4.2);
      ctx.lineTo(fwdLen, 0);
      ctx.lineTo(8, 4.2);
      ctx.closePath();
      ctx.fill();

      // Rear canister exhaust flare over tracked engine deck
      const blastLen = 24 + (1 - fT) * 16;
      const backG = ctx.createLinearGradient(-4, 0, -blastLen, 0);
      backG.addColorStop(0, `rgba(255, 250, 235, ${fAlpha * 0.95})`);
      backG.addColorStop(0.45, `rgba(251, 146, 60, ${fAlpha * 0.72})`);
      backG.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = backG;
      ctx.beginPath();
      ctx.moveTo(-4, -3.5);
      ctx.lineTo(-blastLen, -7);
      ctx.lineTo(-blastLen * 0.85, 0);
      ctx.lineTo(-blastLen, 7);
      ctx.lineTo(-4, 3.5);
      ctx.closePath();
      ctx.fill();

      const baseGlow = ctx.createRadialGradient(6, 0, 0, 6, 0, 21 + fT * 10);
      baseGlow.addColorStop(0, `rgba(255, 247, 214, ${fAlpha * 0.95})`);
      baseGlow.addColorStop(0.55, `${accentColor}55`);
      baseGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = baseGlow;
      ctx.beginPath();
      ctx.arc(6, 0, 21 + fT * 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Patriot M901 Canted Canister Launch: Forward booster flare + heavy rear backblast jet!
    ctx.rotate(angleRad);
    if (t < 0.46) {
      const fT = t / 0.46;
      const fAlpha = 1 - Math.pow(fT, 1.25);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Fierce rear backblast flame jet shooting backward (-8..-42px)
      const blastLen = 28 + (1 - fT) * 18;
      const backG = ctx.createLinearGradient(-4, 0, -blastLen, 0);
      backG.addColorStop(0, `rgba(255, 255, 245, ${fAlpha})`);
      backG.addColorStop(0.4, `rgba(253, 224, 71, ${fAlpha * 0.88})`);
      backG.addColorStop(0.8, `rgba(249, 115, 22, ${fAlpha * 0.45})`);
      backG.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = backG;
      ctx.beginPath();
      ctx.moveTo(-4, -3.5);
      ctx.lineTo(-blastLen, -8.5);
      ctx.lineTo(-blastLen * 0.82, 0);
      ctx.lineTo(-blastLen, 8.5);
      ctx.lineTo(-4, 3.5);
      ctx.closePath();
      ctx.fill();

      // Forward ignition spear emerging from canister cap
      const fwdLen = 22 + fT * 20;
      const fwdG = ctx.createLinearGradient(8, 0, fwdLen, 0);
      fwdG.addColorStop(0, `rgba(255, 255, 255, ${fAlpha})`);
      fwdG.addColorStop(0.5, `rgba(253, 224, 71, ${fAlpha * 0.85})`);
      fwdG.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = fwdG;
      ctx.beginPath();
      ctx.moveTo(8, -3.2);
      ctx.lineTo(fwdLen, 0);
      ctx.lineTo(8, 3.2);
      ctx.closePath();
      ctx.fill();

      // Ground thermal glow under launcher
      const baseGlow = ctx.createRadialGradient(4, 0, 0, 4, 0, 20 + fT * 10);
      baseGlow.addColorStop(0, `rgba(255, 247, 214, ${fAlpha * 0.92})`);
      baseGlow.addColorStop(0.55, `${accentColor}55`);
      baseGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = baseGlow;
      ctx.beginPath();
      ctx.arc(4, 0, 20 + fT * 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Draws a realistic 3D-shaded winged SAM interceptor missile with solid-rocket Mach
 * shock-diamond exhaust plume, or 35mm / HMG glowing tracer bursts.
 */
export function drawSamInterceptor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  headingRad: number,
  isGun: boolean,
  accentColor: string,
  isSmallBullet = false,
  ageSec = 1,
  munitionId?: MunitionId,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(headingRad);

  if (isGun) {
    if (isSmallBullet) {
      // Realistic incandescent helicopter/HMG tracer round with propellant smoke streak & copper-white core
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-6, 0);
      ctx.stroke();

      const tracerGrad = ctx.createLinearGradient(-9.5, 0, 4.2, 0);
      tracerGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
      tracerGrad.addColorStop(0.38, 'rgba(251, 146, 60, 0.94)');
      tracerGrad.addColorStop(0.8, '#FEF08A');
      tracerGrad.addColorStop(1, '#FFFFFF');
      ctx.strokeStyle = tracerGrad;
      ctx.lineWidth = 2.15;
      ctx.beginPath();
      ctx.moveTo(-9.5, 0);
      ctx.lineTo(4.2, 0);
      ctx.stroke();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(4.2, 0, 0, 4.2, 0, 4.8);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      glow.addColorStop(0.45, 'rgba(251, 191, 36, 0.58)');
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(4.2, 0, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.ellipse(4.4, 0, 1.9, 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Twin 35mm glowing tracer rounds (Gepard)
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, -2.2);
    ctx.lineTo(5, -2.2);
    ctx.moveTo(-8, 2.2);
    ctx.lineTo(8, 2.2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(5, -2.2, 1.15, 0, Math.PI * 2);
    ctx.arc(8, 2.2, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Amplified rocket booster plume during initial launch boost phase (ageSec < 0.7s)
  const boostFactor = ageSec < 0.7 ? 1 + (1 - ageSec / 0.7) * 0.65 : 1;
  const exhaustOriginX = munitionId ? -12.5 : -5.5;
  const flameLen = (munitionId ? 28 : 28) * boostFactor;
  const haloRad = 12 * boostFactor;

  // Thruster radial illumination halo
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const haloG = ctx.createRadialGradient(exhaustOriginX - 1.5, 0, 0, exhaustOriginX - 1.5, 0, haloRad);
  haloG.addColorStop(0, 'rgba(255, 250, 220, 0.85)');
  haloG.addColorStop(0.45, 'rgba(251, 146, 60, 0.45)');
  haloG.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = haloG;
  ctx.beginPath();
  ctx.arc(exhaustOriginX - 1.5, 0, haloRad, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Intense white-amber Mach shock-diamond exhaust cone
  const flameGrad = ctx.createLinearGradient(exhaustOriginX, 0, exhaustOriginX - flameLen, 0);
  flameGrad.addColorStop(0, '#FFFFFF');
  flameGrad.addColorStop(0.24, '#FEF08A');
  flameGrad.addColorStop(0.58, '#FB923C');
  flameGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = flameGrad;
  ctx.beginPath();
  ctx.moveTo(exhaustOriginX, -2.2 * boostFactor);
  ctx.lineTo(exhaustOriginX - flameLen, 0);
  ctx.lineTo(exhaustOriginX, 2.2 * boostFactor);
  ctx.closePath();
  ctx.fill();

  // Subtle Mach shock diamond bright nodes inside exhaust
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  for (let d = 1; d <= 2; d++) {
    ctx.beginPath();
    ctx.ellipse(exhaustOriginX - d * 5.0 * boostFactor, 0, 1.7, 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const a2aSprite = munitionId ? getMunitionSpriteCanvas(munitionId) : null;
  if (a2aSprite) {
    ctx.drawImage(a2aSprite, -17, -11.5, 34, 23);
    ctx.restore();
    return;
  }

  // Rear & mid-body SAM stabilizing cruciform fins
  ctx.fillStyle = '#64748B';
  ctx.beginPath();
  ctx.moveTo(-3.2, -1.5);
  ctx.lineTo(-6.4, -4.8);
  ctx.lineTo(-7.2, -4.8);
  ctx.lineTo(-6.4, -1.5);
  ctx.moveTo(-3.2, 1.5);
  ctx.lineTo(-6.4, 4.8);
  ctx.lineTo(-7.2, 4.8);
  ctx.lineTo(-6.4, 1.5);
  ctx.fill();

  // 3D-shaded tactical SAM fuselage cylinder + pointed seeker radome
  const bodyG = ctx.createLinearGradient(0, -1.9, 0, 1.9);
  bodyG.addColorStop(0, '#FFFFFF');
  bodyG.addColorStop(0.55, '#CBD5E1');
  bodyG.addColorStop(1, '#64748B');
  ctx.fillStyle = bodyG;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(12.5, 0);
  ctx.lineTo(7, -1.75);
  ctx.lineTo(-6.4, -1.75);
  ctx.lineTo(-6.4, 1.75);
  ctx.lineTo(7, 1.75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tactical warhead / guidance color ring
  ctx.fillStyle = accentColor;
  ctx.fillRect(3.2, -1.6, 1.8, 3.2);

  ctx.restore();
}

export interface InterceptBurstRenderOptions {
  isMiss?: boolean;
  isSelfDestruct?: boolean;
  confirmed?: boolean;
  pvoShortName?: string;
  targetShortName?: string;
  accentColor?: string;
  rotationRad?: number;
  flipX?: boolean;
}

/**
 * Draws realistic mid-air destruction explosion (fireball, proximity blast ring,
 * falling burning debris, and dark smoke cloud) or SAM miss/self-destruct puff.
 */
export function drawAirInterceptBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  age: number,
  duration: number,
  optionsOrMiss: boolean | InterceptBurstRenderOptions = false,
) {
  const opts: InterceptBurstRenderOptions =
    typeof optionsOrMiss === 'boolean' ? { isMiss: optionsOrMiss } : optionsOrMiss;
  const isMiss = Boolean(opts.isMiss);
  const isSelfDestruct = Boolean(opts.isSelfDestruct);
  const t = Math.min(1, age / Math.max(0.05, duration));

  ctx.save();
  ctx.translate(x, y);

  if (isMiss) {
    const puffAlpha = Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5) * (1 - t) * 0.55;
    const puffRad = 6 + t * 13;
    const pGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, puffRad);
    pGrad.addColorStop(0, `rgba(203, 213, 225, ${puffAlpha})`);
    pGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(0, 0, puffRad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (isSelfDestruct) {
    const puffAlpha = Math.sin(t * Math.PI) * 0.45;
    const puffRad = 5 + t * 10;
    const pGrad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, puffRad);
    pGrad.addColorStop(0, `rgba(226, 232, 240, ${puffAlpha})`);
    pGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(0, 0, puffRad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // 1. High-altitude blinding white-amber proximity-warhead flash (0..0.14)
  if (t < 0.14) {
    const fT = t / 0.14;
    const rad = 10 + fT * 28;
    const alpha = Math.pow(1 - fT, 1.35) * 0.78;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.32, `rgba(254, 240, 138, ${alpha * 0.85})`);
    grad.addColorStop(0.68, `rgba(249, 115, 22, ${alpha * 0.42})`);
    grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Thin supersonic mid-air blast condensation ring
  if (t < 0.28) {
    const wT = t / 0.28;
    const eased = 1 - Math.pow(1 - wT, 2.3);
    const waveRad = 7 + eased * 40;
    const alpha = (1 - wT) * 0.6;
    const wGrad = ctx.createRadialGradient(0, 0, Math.max(1, waveRad - 6), 0, 0, waveRad + 2);
    wGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    wGrad.addColorStop(0.6, `rgba(241, 245, 249, ${alpha})`);
    wGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.arc(0, 0, waveRad + 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Compact volumetric fireball -> glowing embers -> dark charcoal smoke
  const airRot = opts.rotationRad ?? 0;
  drawVolumetricExplosionSprite(ctx, t, 36 + t * 12, airRot, Boolean(opts.flipX), 0.96);

  // 5. Tumbling burning aircraft/missile wreckage & hot debris arcing downward
  if (t < 0.82) {
    const dT = t / 0.82;
    const sparkAlpha = Math.max(0, 1 - dT);
    const debrisCount = 12;
    for (let i = 0; i < debrisCount; i++) {
      const angle = (i * Math.PI * 2) / debrisCount + (i % 2 === 0 ? 0.22 : -0.19);
      const speed = 22 + (i % 4) * 11;
      const dx = Math.cos(angle) * speed * dT;
      const dy = Math.sin(angle) * speed * dT + dT * dT * 20; // gravity drop
      const prevDt = Math.max(0, dT - 0.09);
      const tx = Math.cos(angle) * speed * prevDt;
      const ty = Math.sin(angle) * speed * prevDt + prevDt * prevDt * 20;

      // Faint trailing smoke behind major debris chunks
      if (i % 3 === 0) {
        ctx.strokeStyle = `rgba(55, 62, 72, ${sparkAlpha * 0.55})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tx * 0.82, ty * 0.82);
        ctx.lineTo(dx, dy);
        ctx.stroke();
      }

      ctx.strokeStyle =
        i % 2 === 0
          ? `rgba(254, 240, 138, ${sparkAlpha})`
          : `rgba(249, 115, 22, ${sparkAlpha * 0.92})`;
      ctx.lineWidth = (i % 3 === 0 ? 2.1 : 1.4) * (1 - dT * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(dx, dy);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draws an infrastructure object directly on the satellite map (without a black pad),
 * using the exact same SVG illustration as the sidebar menu, with adjustable scale,
 * animated flames & smoke when hit, live HP bar, and target-lock ring.
 */
export function drawBuilding(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spec: BuildingSpec,
  options: {
    hp?: number;
    maxHp?: number;
    level?: number;
    scale?: number;
    hovered?: boolean;
    isTargetLocked?: boolean;
    isPreview?: boolean;
    previewValid?: boolean;
    isAi?: boolean;
    seed?: number;
    timeSec: number;
    fireIntensity?: number;
    powerRatio?: number;
    powerStatus?: 'powered' | 'reduced' | 'blackout' | 'unfed' | 'reserve';
  },
) {
  const {
    hp = spec.maxHp,
    maxHp = spec.maxHp,
    level = 1,
    scale = 1,
    hovered = false,
    isTargetLocked = false,
    isPreview = false,
    previewValid = true,
    isAi = false,
    seed: buildingSeedOpt,
    timeSec,
    fireIntensity,
    powerRatio,
    powerStatus,
  } = options;

  const s = Math.max(0.45, Math.min(2.2, scale));
  const hpRatio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  const isDead = !isPreview && hp <= 0;
  const hasExplicitFire = fireIntensity !== undefined;
  const isBurning =
    !isPreview && (hasExplicitFire ? fireIntensity > 0.005 : hpRatio < 0.995 || isDead);
  const seed = buildingSeedOpt ?? 2.3;

  ctx.save();
  ctx.translate(x, y);

  if (isPreview) {
    ctx.globalAlpha = previewValid ? 0.9 : 0.62;
    ctx.strokeStyle = previewValid ? '#22C55E' : '#EF4444';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 26 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (isTargetLocked && !isDead) {
    const pulse = 1 + Math.sin(timeSec * 8) * 0.08;
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 28 * s * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 0, 25 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (hovered) {
    ctx.strokeStyle = isDead ? '#7F1D1D' : isAi ? '#F87171' : spec.accentColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 26 * s, 0, Math.PI * 2);
    ctx.stroke();
  } else if (isAi && !isDead) {
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 25 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (isDead) {
    drawScorchedCrater(ctx, 34 * s, seed);
  }

  // Render high-res Three.js 3D building diorama (charred soot-black when 0 HP, dimmed when blacked out)
  const imgW = 72 * s;
  const imgH = 55.8 * s;
  const isUnpoweredLive =
    !isPreview && !isDead && (powerStatus === 'blackout' || (powerRatio !== undefined && powerRatio <= 0.01));
  const img = getBuildingSpriteCanvas(spec.id);
  if (img) {
    const drawImg = isDead ? getCharredSpriteCanvas(img) : img;
    if (isUnpoweredLive) {
      ctx.save();
      ctx.globalAlpha = 0.62;
      ctx.drawImage(drawImg, -imgW / 2, -imgH / 2, imgW, imgH);
      ctx.restore();
    } else {
      ctx.drawImage(drawImg, -imgW / 2, -imgH / 2, imgW, imgH);
    }
  } else {
    ctx.fillStyle = isDead ? '#0A0A0C' : spec.accentColor;
    ctx.globalAlpha = isDead ? 0.92 : isUnpoweredLive ? 0.35 : 0.6;
    ctx.fillRect(-14 * s, -9 * s, 28 * s, 18 * s);
    ctx.globalAlpha = 1;
  }

  if (isUnpoweredLive) {
    ensureCraterAndFireStamps();
    if (cachedBlackoutAuraStamp) {
      const auraR = 32 * s;
      ctx.drawImage(cachedBlackoutAuraStamp, -auraR, -auraR, auraR * 2, auraR * 2);
    }
  }

  // Realistic multi-stage fire & dense black smoke plume when damaged or destroyed (0 HP)
  if (isBurning) {
    drawRealisticBurningPlume(
      ctx,
      s,
      1 - hpRatio,
      timeSec,
      seed,
      isDead,
      [
        { ox: -9.5, oy: 1.5, weight: 0.9 },
        { ox: 0.8, oy: -2.2, weight: 1.15 },
        { ox: 9.2, oy: 2.0, weight: 0.82 },
      ],
      hasExplicitFire ? fireIntensity : undefined,
    );
  }

  if (isPreview && !previewValid) {
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-9 * s, -9 * s);
    ctx.lineTo(9 * s, 9 * s);
    ctx.moveTo(9 * s, -9 * s);
    ctx.lineTo(-9 * s, 9 * s);
    ctx.stroke();
  }

  // Live HP bar & numeric HP badge below the building
  if (!isPreview) {
    ctx.globalAlpha = 1;
    const hpColor = hpRatio > 0.55 ? '#22C55E' : hpRatio > 0.25 ? '#F59E0B' : '#EF4444';
    const badgeText = isDead ? `0/${maxHp}` : `${Math.ceil(hp)}/${maxHp}`;
    ctx.font = '700 9.5px "JetBrains Mono", monospace';
    const textW = ctx.measureText(badgeText).width;
    const bw = Math.max(40, textW + 10);
    const bx = -bw / 2;
    const by = imgH / 2 + 4;

    ctx.fillStyle = isDead ? 'rgba(18, 8, 8, 0.94)' : 'rgba(7, 13, 23, 0.9)';
    ctx.strokeStyle = isDead
      ? 'rgba(127, 29, 29, 0.9)'
      : isTargetLocked
        ? 'rgba(239, 68, 68, 0.85)'
        : isAi
          ? 'rgba(239, 68, 68, 0.6)'
          : 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 18, 3.5);
    ctx.fill();
    ctx.stroke();

    // HP bar track + fill inside top of badge
    const barW = bw - 8;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
    ctx.fillRect(bx + 4, by + 3.5, barW, 3);
    if (hpRatio > 0) {
      ctx.fillStyle = hpColor;
      ctx.fillRect(bx + 4, by + 3.5, Math.max(2, barW * hpRatio), 3);
    }

    ctx.fillStyle = isDead ? '#FCA5A5' : '#F8FAFC';
    ctx.fillText(badgeText, -textW / 2, by + 15);

    if (!isDead && powerRatio !== undefined) {
      const pct = Math.round(Math.max(0, Math.min(1, powerRatio)) * 100);
      const pLabel = powerStatus === 'blackout' ? '⚡0%' : `⚡${pct}%`;
      ctx.font = '700 8.5px "JetBrains Mono", monospace';
      const pw = ctx.measureText(pLabel).width + 8;
      const px = -pw / 2;
      const py = by + 20;
      const pColor =
        powerStatus === 'blackout' || pct <= 1
          ? '#F87171'
          : pct < 88
            ? '#FBBF24'
            : '#38BDF8';
      ctx.fillStyle =
        powerStatus === 'blackout' || pct <= 1
          ? 'rgba(30, 10, 14, 0.92)'
          : 'rgba(7, 13, 23, 0.88)';
      ctx.strokeStyle =
        powerStatus === 'blackout' || pct <= 1
          ? 'rgba(239, 68, 68, 0.72)'
          : pct < 88
            ? 'rgba(245, 158, 11, 0.65)'
            : 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pColor;
      ctx.fillText(pLabel, px + 4, py + 9.6);
    }

    if (level > 1) {
      const lvlLabel = `L${level}`;
      ctx.font = '800 9px "JetBrains Mono", monospace';
      const lw = ctx.measureText(lvlLabel).width + 8;
      const lx = imgW / 2 - lw + 2;
      const ly = -imgH / 2 - 2;
      ctx.fillStyle = level >= 3 ? 'rgba(245, 158, 11, 0.96)' : 'rgba(56, 189, 248, 0.94)';
      ctx.strokeStyle = 'rgba(7, 13, 23, 0.95)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(lx, ly, lw, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#070B12';
      ctx.fillText(lvlLabel, lx + 4, ly + 9.8);
    }
  }

  ctx.restore();
}

function drawCarrierAircraftSilhouette(
  ctx: CanvasRenderingContext2D,
  id: RussianAircraftId,
  shadowOnly: boolean,
  armed: boolean,
) {
  if (id === 'tu95') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(23, 0);
      ctx.lineTo(7, -2.3);
      ctx.lineTo(-11, -24);
      ctx.lineTo(-15, -22);
      ctx.lineTo(-4, -2.3);
      ctx.lineTo(-17, -2.3);
      ctx.lineTo(-20, -9);
      ctx.lineTo(-22, -7.5);
      ctx.lineTo(-19, 0);
      ctx.lineTo(-22, 7.5);
      ctx.lineTo(-20, 9);
      ctx.lineTo(-17, 2.3);
      ctx.lineTo(-4, 2.3);
      ctx.lineTo(-15, 22);
      ctx.lineTo(-11, 24);
      ctx.lineTo(7, 2.3);
      ctx.closePath();
      ctx.fill();
      return;
    }

    // Long swept Tu-95MS natural aluminum-grey wings
    const wingGrad = ctx.createLinearGradient(0, -24, 0, 24);
    wingGrad.addColorStop(0, '#8A939E');
    wingGrad.addColorStop(0.5, '#A6AFB8');
    wingGrad.addColorStop(1, '#717A84');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = 'rgba(18, 24, 30, 0.72)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(7, -2.1);
    ctx.lineTo(-11, -24);
    ctx.lineTo(-15, -22);
    ctx.lineTo(-3, -2.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(7, 2.1);
    ctx.lineTo(-11, 24);
    ctx.lineTo(-15, 22);
    ctx.lineTo(-3, 2.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4 turboprop NK-12 nacelles + subtle counter-rotating prop blur
    for (const [ex, ey] of [
      [1, -9.5],
      [-5, -16.5],
      [1, 9.5],
      [-5, 16.5],
    ]) {
      ctx.fillStyle = '#4B535D';
      ctx.fillRect(ex - 2.5, ey - 1.2, 6.2, 2.4);
      ctx.strokeStyle = 'rgba(215, 222, 230, 0.35)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(ex + 4.3, ey - 3.3);
      ctx.lineTo(ex + 4.3, ey + 3.3);
      ctx.stroke();
    }

    // Swept horizontal tailplane
    ctx.fillStyle = '#7E8792';
    ctx.beginPath();
    ctx.moveTo(-14, -1.9);
    ctx.lineTo(-20.5, -9);
    ctx.lineTo(-22.5, -7.5);
    ctx.lineTo(-17.5, -1.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14, 1.9);
    ctx.lineTo(-20.5, 9);
    ctx.lineTo(-22.5, 7.5);
    ctx.lineTo(-17.5, 1.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Slender tubular fuselage
    const fusGrad = ctx.createLinearGradient(0, -2.4, 0, 2.4);
    fusGrad.addColorStop(0, '#BCC4CD');
    fusGrad.addColorStop(0.5, '#959EA8');
    fusGrad.addColorStop(1, '#5F6872');
    ctx.fillStyle = fusGrad;
    ctx.beginPath();
    ctx.moveTo(23, 0);
    ctx.quadraticCurveTo(18, -2.5, 13, -2.3);
    ctx.lineTo(-19, -2.1);
    ctx.lineTo(-19, 2.1);
    ctx.lineTo(13, 2.3);
    ctx.quadraticCurveTo(18, 2.5, 23, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark cockpit glazing
    ctx.fillStyle = '#181E25';
    ctx.fillRect(14, -1.2, 3.4, 2.4);
    return;
  }

  if (id === 'tu160') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(25, 0);
      ctx.lineTo(7, -3);
      ctx.lineTo(-10, -23);
      ctx.lineTo(-15, -20.5);
      ctx.lineTo(-5, -3);
      ctx.lineTo(-17, -3);
      ctx.lineTo(-21, -8.5);
      ctx.lineTo(-22.5, -6.5);
      ctx.lineTo(-19, 0);
      ctx.lineTo(-22.5, 6.5);
      ctx.lineTo(-21, 8.5);
      ctx.lineTo(-17, 3);
      ctx.lineTo(-5, 3);
      ctx.lineTo(-15, 20.5);
      ctx.lineTo(-10, 23);
      ctx.lineTo(7, 3);
      ctx.closePath();
      ctx.fill();
      return;
    }

    // Matte anti-flash white coat of Tu-160 "White Swan"
    const wingGrad = ctx.createLinearGradient(0, -23, 0, 23);
    wingGrad.addColorStop(0, '#CBD3DC');
    wingGrad.addColorStop(0.5, '#E2E8F0');
    wingGrad.addColorStop(1, '#AEB7C2');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = 'rgba(20, 26, 34, 0.7)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(8, -2.4);
    ctx.lineTo(-10, -23);
    ctx.lineTo(-15, -20.5);
    ctx.lineTo(-4, -2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, 2.4);
    ctx.lineTo(-10, 23);
    ctx.lineTo(-15, 20.5);
    ctx.lineTo(-4, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#CBD3DC';
    ctx.beginPath();
    ctx.moveTo(-14, -2.1);
    ctx.lineTo(-21, -8.5);
    ctx.lineTo(-22.5, -6.5);
    ctx.lineTo(-17.5, -2.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14, 2.1);
    ctx.lineTo(-21, 8.5);
    ctx.lineTo(-22.5, 6.5);
    ctx.lineTo(-17.5, 2.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const fusGrad = ctx.createLinearGradient(0, -2.8, 0, 2.8);
    fusGrad.addColorStop(0, '#ECEFF4');
    fusGrad.addColorStop(0.55, '#D4DCE4');
    fusGrad.addColorStop(1, '#9BA5B0');
    ctx.fillStyle = fusGrad;
    ctx.beginPath();
    ctx.moveTo(25, 0);
    ctx.quadraticCurveTo(18, -2.8, 12, -2.8);
    ctx.lineTo(-19, -2.8);
    ctx.lineTo(-19, 2.8);
    ctx.lineTo(12, 2.8);
    ctx.quadraticCurveTo(18, 2.8, 25, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#181E26';
    ctx.beginPath();
    ctx.ellipse(15, 0, 3.8, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (id === 'tu22m3') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(7, -3);
      ctx.lineTo(-9, -20);
      ctx.lineTo(-13.5, -17.5);
      ctx.lineTo(-4.5, -3);
      ctx.lineTo(-15, -3);
      ctx.lineTo(-19, -8.5);
      ctx.lineTo(-20.5, -6.5);
      ctx.lineTo(-17, 0);
      ctx.lineTo(-20.5, 6.5);
      ctx.lineTo(-19, 8.5);
      ctx.lineTo(-15, 3);
      ctx.lineTo(-4.5, 3);
      ctx.lineTo(-13.5, 17.5);
      ctx.lineTo(-9, 20);
      ctx.lineTo(7, 3);
      ctx.closePath();
      ctx.fill();
      return;
    }

    const wingGrad = ctx.createLinearGradient(0, -20, 0, 20);
    wingGrad.addColorStop(0, '#5E6873');
    wingGrad.addColorStop(0.5, '#464F59');
    wingGrad.addColorStop(1, '#2D343C');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = 'rgba(15, 20, 26, 0.75)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(7, -2.4);
    ctx.lineTo(-9, -20);
    ctx.lineTo(-13.5, -17.5);
    ctx.lineTo(-4, -2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7, 2.4);
    ctx.lineTo(-9, 20);
    ctx.lineTo(-13.5, 17.5);
    ctx.lineTo(-4, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (armed) {
      // Muted grey/slate underwing Kh-22 pylons
      ctx.fillStyle = '#9CA5AF';
      ctx.fillRect(-4, -10.2, 8.2, 1.8);
      ctx.fillRect(-4, 8.4, 8.2, 1.8);
    }

    ctx.fillStyle = '#383F48';
    ctx.beginPath();
    ctx.moveTo(-12, -2.3);
    ctx.lineTo(-18.5, -8.5);
    ctx.lineTo(-20.5, -6.5);
    ctx.lineTo(-15.5, -2.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, 2.3);
    ctx.lineTo(-18.5, 8.5);
    ctx.lineTo(-20.5, 6.5);
    ctx.lineTo(-15.5, 2.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const fusGrad = ctx.createLinearGradient(0, -3.2, 0, 3.2);
    fusGrad.addColorStop(0, '#727D89');
    fusGrad.addColorStop(0.5, '#4F5863');
    fusGrad.addColorStop(1, '#2D343C');
    ctx.fillStyle = fusGrad;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.quadraticCurveTo(15, -3.1, 10, -3.1);
    ctx.lineTo(-16, -3.3);
    ctx.lineTo(-16, 3.3);
    ctx.lineTo(10, 3.1);
    ctx.quadraticCurveTo(15, 3.1, 22, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#181E26';
    ctx.beginPath();
    ctx.ellipse(12.5, 0, 3.6, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (id === 'mig31k') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(21, 0);
      ctx.lineTo(7, -3);
      ctx.lineTo(-8, -16);
      ctx.lineTo(-13, -14);
      ctx.lineTo(-5, -3);
      ctx.lineTo(-15, -3);
      ctx.lineTo(-18.5, -8);
      ctx.lineTo(-19.5, -6);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-19.5, 6);
      ctx.lineTo(-18.5, 8);
      ctx.lineTo(-15, 3);
      ctx.lineTo(-5, 3);
      ctx.lineTo(-13, 14);
      ctx.lineTo(-8, 16);
      ctx.lineTo(7, 3);
      ctx.closePath();
      ctx.fill();
      return;
    }

    const wingGrad = ctx.createLinearGradient(0, -16, 0, 16);
    wingGrad.addColorStop(0, '#6B747E');
    wingGrad.addColorStop(0.5, '#545D67');
    wingGrad.addColorStop(1, '#394048');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = 'rgba(15, 20, 26, 0.75)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(7, -2.4);
    ctx.lineTo(-8, -16);
    ctx.lineTo(-13, -14);
    ctx.lineTo(-4, -2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7, 2.4);
    ctx.lineTo(-8, 16);
    ctx.lineTo(-13, 14);
    ctx.lineTo(-4, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#404850';
    ctx.beginPath();
    ctx.moveTo(-12, -2.4);
    ctx.lineTo(-18, -8);
    ctx.lineTo(-19.5, -6);
    ctx.lineTo(-15, -2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, 2.4);
    ctx.lineTo(-18, 8);
    ctx.lineTo(-19.5, 6);
    ctx.lineTo(-15, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const fusGrad = ctx.createLinearGradient(0, -3, 0, 3);
    fusGrad.addColorStop(0, '#7E8893');
    fusGrad.addColorStop(0.5, '#59626C');
    fusGrad.addColorStop(1, '#363C44');
    ctx.fillStyle = fusGrad;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.quadraticCurveTo(14, -2.9, 9.5, -2.9);
    ctx.lineTo(-15, -3.2);
    ctx.lineTo(-15, 3.2);
    ctx.lineTo(9.5, 2.9);
    ctx.quadraticCurveTo(14, 2.9, 21, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (armed) {
      // Subtle ventral Kinzhal outline shadow cue
      ctx.fillStyle = '#B8C0C8';
      ctx.fillRect(-3.5, -0.9, 10.5, 1.8);
    }

    ctx.fillStyle = '#181E25';
    ctx.beginPath();
    ctx.ellipse(11.5, 0, 3.6, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (id === 'mirage2000-cap') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(21, 0);
      ctx.lineTo(9, -2.5);
      ctx.lineTo(-12, -15);
      ctx.lineTo(-15, -13);
      ctx.lineTo(-15, 13);
      ctx.lineTo(-12, 15);
      ctx.lineTo(9, 2.5);
      ctx.closePath();
      ctx.fill();
      return;
    }
  }

  if (
    id === 'su24m' ||
    id === 'mig29ua' ||
    id === 'f16am' ||
    id === 'f16-cap' ||
    id === 'mirage2000-cap' ||
    id === 'su35-cap' ||
    id === 'mig31bm-cap'
  ) {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(21, 0);
      ctx.lineTo(7, -3);
      ctx.lineTo(-8, -16);
      ctx.lineTo(-13, -14);
      ctx.lineTo(-5, -3);
      ctx.lineTo(-15, -3);
      ctx.lineTo(-18.5, -8);
      ctx.lineTo(-19.5, -6);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-19.5, 6);
      ctx.lineTo(-18.5, 8);
      ctx.lineTo(-15, 3);
      ctx.lineTo(-5, 3);
      ctx.lineTo(-13, 14);
      ctx.lineTo(-8, 16);
      ctx.lineTo(7, 3);
      ctx.closePath();
      ctx.fill();
      return;
    }

    const isRuCap = id === 'su35-cap' || id === 'mig31bm-cap';
    const wingGrad = ctx.createLinearGradient(0, -16, 0, 16);
    wingGrad.addColorStop(0, isRuCap ? '#7C8B99' : '#6F7D8C');
    wingGrad.addColorStop(0.5, isRuCap ? '#5A6978' : '#546170');
    wingGrad.addColorStop(1, '#343D48');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = 'rgba(15, 20, 26, 0.75)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(7, -2.4);
    ctx.lineTo(-8, -16);
    ctx.lineTo(-13, -14);
    ctx.lineTo(-4, -2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7, 2.4);
    ctx.lineTo(-8, 16);
    ctx.lineTo(-13, 14);
    ctx.lineTo(-4, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3C4652';
    ctx.beginPath();
    ctx.moveTo(-12, -2.3);
    ctx.lineTo(-18, -8);
    ctx.lineTo(-19.5, -6);
    ctx.lineTo(-15, -2.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, 2.3);
    ctx.lineTo(-18, 8);
    ctx.lineTo(-19.5, 6);
    ctx.lineTo(-15, 2.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isRuCap ? '#64748B' : '#586675';
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.quadraticCurveTo(14, -2.8, 9.5, -2.8);
    ctx.lineTo(-15, -3.0);
    ctx.lineTo(-15, 3.0);
    ctx.lineTo(9.5, 2.8);
    ctx.quadraticCurveTo(14, 2.8, 21, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!isRuCap) {
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-13, -1.6, 2.8, 1.6);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-13, 0, 2.8, 1.6);
    }

    ctx.fillStyle = '#181E25';
    ctx.beginPath();
    ctx.ellipse(11.5, 0, 3.6, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (id === 'orion') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(4, -2.5);
      ctx.lineTo(1, -24);
      ctx.lineTo(-3, -24);
      ctx.lineTo(-3, -2);
      ctx.lineTo(-14, -2);
      ctx.lineTo(-19, -7.5);
      ctx.lineTo(-21, -6);
      ctx.lineTo(-18, 0);
      ctx.lineTo(-21, 6);
      ctx.lineTo(-19, 7.5);
      ctx.lineTo(-14, 2);
      ctx.lineTo(-3, 2);
      ctx.lineTo(-3, 24);
      ctx.lineTo(1, 24);
      ctx.lineTo(4, 2.5);
      ctx.closePath();
      ctx.fill();
      return;
    }
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-3, -24, 4, 48);
    ctx.beginPath();
    ctx.ellipse(1, 0, 20, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (id === 'ka52-hunter' || id === 'mi8-hunter' || id === 'mi28nm') {
    if (shadowOnly) {
      ctx.beginPath();
      ctx.ellipse(2, 0, 14, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-19, -1.3, 14, 2.6);
      ctx.beginPath();
      ctx.arc(-1, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = id === 'mi8-hunter' ? '#56694C' : id === 'mi28nm' ? '#65724B' : '#2C3137';
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.8)';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-19, -1.2, 14, 2.4);
    ctx.beginPath();
    ctx.ellipse(2, 0, 13, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return;
  }

  // su57-x69 uses su57-kab silhouette
  drawMunitionSilhouettePath(ctx, 'su57-kab', shadowOnly);
}

export const AIRFIELD_RUNWAY_TILT_RAD = -0.18; // ~-10.3 deg (080/260 alignment)

export function getAirfieldRunwayHalfLengthPx(zoom = 6): number {
  const zFactor = Math.max(0.68, Math.min(1.9, 0.72 + (zoom - 5.2) * 0.26));
  return 50 * zFactor;
}

/**
 * Draws a flying strategic/tactical missile-carrying aircraft or drone-hunter helicopter
 * from a placed airfield with realistic shadow, runway takeoff/landing grounding, and jet exhaust or spinning rotors.
 */
export function drawFlyingCarrierAircraft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  headingRad: number,
  aircraftSpec: RussianAircraftSpec,
  progress: number,
  armed: boolean,
  timeSec: number,
  altitudeFactor = 1,
  zoom = 6,
) {
  const isHeli = Boolean(aircraftSpec.isHelicopter);
  const alt = Math.max(0, Math.min(1, altitudeFactor));
  const arcFactor = isHeli ? 0.35 : Math.sin(progress * Math.PI);
  const afScale = getAirfieldRunwayHalfLengthPx(zoom) / 50;
  const baseScale =
    aircraftSpec.id === 'tu95' || aircraftSpec.id === 'tu160'
      ? 1.15
      : aircraftSpec.id === 'tu22m3' || aircraftSpec.id === 'su24m'
        ? 1.1
        : isHeli
          ? 0.96
          : 1.06;
  const groundScale = baseScale * 0.42 * afScale;
  const airScale = (baseScale + arcFactor * 0.12) * Math.max(0.74, Math.min(1.42, afScale * 0.95));
  const scale = groundScale + (airScale - groundScale) * alt;
  const shadowOffset = (isHeli ? 9 : 14 + arcFactor * 16) * alt * Math.max(0.74, Math.min(1.42, afScale * 0.95));

  // 1. Ground shadow
  ctx.save();
  ctx.translate(x + shadowOffset * 0.65, y + shadowOffset + (1 - alt) * 1.8);
  ctx.rotate(headingRad);
  ctx.scale(scale * (0.94 - 0.06 * alt), scale * (0.94 - 0.06 * alt));
  ctx.fillStyle = `rgba(0, 0, 0, ${0.38 - 0.06 * alt})`;
  drawCarrierAircraftSilhouette(ctx, aircraftSpec.id, true, armed);
  ctx.restore();

  // 2. Aircraft + realistic tight jet plumes (or spinning rotor disc for helicopters)
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(headingRad);
  ctx.scale(scale, scale);

  if (!isHeli && aircraftSpec.id !== 'tu95' && aircraftSpec.id !== 'orion') {
    const thrustMult = 0.25 + 0.75 * Math.min(1, alt * 1.4 + 0.2);
    const flicker = 0.86 + Math.sin(timeSec * 44) * 0.14;
    const flameLen =
      (aircraftSpec.id === 'mig31k' || aircraftSpec.id === 'mig31bm-cap' || aircraftSpec.id === 'tu160'
        ? 11.5
        : 9.5) *
      flicker *
      thrustMult;
    const exhaustYs =
      aircraftSpec.id === 'f16am' || aircraftSpec.id === 'f16-cap' || aircraftSpec.id === 'mirage2000-cap'
        ? [0]
        : [-2.1, 2.1];
    for (const ey of exhaustYs) {
      const grad = ctx.createLinearGradient(-15, ey, -15 - flameLen, ey);
      grad.addColorStop(0, 'rgba(255, 245, 225, 0.92)');
      grad.addColorStop(0.45, 'rgba(251, 146, 60, 0.55)');
      grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-14.6, ey - 1.0);
      ctx.lineTo(-15 - flameLen, ey);
      ctx.lineTo(-14.6, ey + 1.0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (aircraftSpec.id === 'orion') {
    // Subtle pusher propeller blur line on Orion tail
    ctx.strokeStyle = `rgba(226, 232, 240, ${0.35 + 0.2 * Math.sin(timeSec * 36)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-14.5, -4.4);
    ctx.lineTo(-14.5, 4.4);
    ctx.stroke();
  } else if (aircraftSpec.id === 'tu95') {
    // 4 subtle spinning turboprop prop-disc blurs
    ctx.strokeStyle = `rgba(226, 232, 240, ${0.32 + 0.16 * Math.sin(timeSec * 42)})`;
    ctx.lineWidth = 1.3;
    for (const [px, pz] of [
      [4.5, -6.5],
      [0.8, -12.4],
      [4.5, 6.5],
      [0.8, 12.4],
    ]) {
      ctx.beginPath();
      ctx.moveTo(px, pz - 3.0);
      ctx.lineTo(px, pz + 3.0);
      ctx.stroke();
    }
  }

  const acSprite = getAircraftSpriteCanvas(aircraftSpec.id);
  if (acSprite) {
    ctx.drawImage(acSprite, -30, -22.5, 60, 45);
  } else {
    drawCarrierAircraftSilhouette(ctx, aircraftSpec.id, false, armed);
  }

  if (isHeli) {
    // Dynamic spinning multi-blade rotor disc overlay aligned with baked 3D rotor mast
    const isKa52 = aircraftSpec.id === 'ka52-hunter';
    const isMi8 = aircraftSpec.id === 'mi8-hunter';
    const mastX = isMi8 ? 2.1 : 1.9;
    const rotorR = isMi8 ? 16.2 : 14.5;
    const rotorSpeed = timeSec * (16 + 12 * alt);

    ctx.save();
    ctx.translate(mastX, 0);

    // Faint translucent rotor sweep disc
    ctx.fillStyle = 'rgba(226, 232, 240, 0.09)';
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, rotorR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isKa52) {
      // Counter-rotating coaxial dual 3-blade rotors
      for (const dir of [1, -0.95]) {
        ctx.save();
        ctx.rotate(rotorSpeed * dir);
        ctx.strokeStyle = 'rgba(30, 41, 59, 0.62)';
        ctx.lineWidth = 1.65;
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * rotorR, Math.sin(a) * rotorR);
          ctx.stroke();
        }
        ctx.restore();
      }
    } else {
      // 5-blade main rotor (Mi-8MTV / Mi-28NM)
      ctx.save();
      ctx.rotate(rotorSpeed);
      ctx.strokeStyle = 'rgba(24, 30, 38, 0.64)';
      ctx.lineWidth = 1.55;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * rotorR, Math.sin(a) * rotorR);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws a highly realistic military airbase directly on the satellite map with
 * a long grooved asphalt runway centered at (x, y), piano-key thresholds, 08/26 markings,
 * approach & PAPI lighting, parallel yellow-striped taxiway, concrete dispersal apron,
 * hardened aircraft shelters (HAS), fuel depot, ATC control tower, and parked faction aircraft.
 */
export function drawAirfield(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  options: {
    name: string;
    faction?: 'RU' | 'UA';
    aircraftId: RussianAircraftId;
    aircraftShortName: string;
    missileShortName: string;
    salvoCount: number;
    accentColor: string;
    selected?: boolean;
    hovered?: boolean;
    hideArmament?: boolean;
    isPreview?: boolean;
    previewValid?: boolean;
    isInterceptor?: boolean;
    canInterceptMissiles?: boolean;
    zoom?: number;
    timeSec: number;
  },
) {
  const {
    name,
    faction = 'RU',
    aircraftId,
    aircraftShortName,
    missileShortName,
    salvoCount,
    accentColor,
    selected = false,
    hovered = false,
    hideArmament = false,
    isPreview = false,
    previewValid = true,
    isInterceptor = false,
    canInterceptMissiles = false,
    zoom = 6,
    timeSec,
  } = options;
  const isUa = faction === 'UA';
  const rwHalf = getAirfieldRunwayHalfLengthPx(zoom);
  const s = rwHalf / 50; // ~0.68..1.90
  const rwW = 13.5 * s;

  ctx.save();
  ctx.translate(x, y);

  if (isPreview) {
    ctx.globalAlpha = previewValid ? 0.88 : 0.65;
  }

  // Rotated airfield ground geometry aligned with AIRFIELD_RUNWAY_TILT_RAD (centerline y = 0)
  ctx.save();
  ctx.rotate(AIRFIELD_RUNWAY_TILT_RAD);

  if (selected) {
    const pulse = 1 + Math.sin(timeSec * 5.2) * 0.04;
    ctx.save();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.roundRect((-rwHalf - 11 * s) * pulse, -31 * s * pulse, (rwHalf * 2 + 22 * s) * pulse, 44 * s * pulse, 8 * s);
    ctx.stroke();
    ctx.restore();
  } else if (hovered && !isPreview) {
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-rwHalf - 9 * s, -29 * s, rwHalf * 2 + 18 * s, 40 * s, 7 * s);
    ctx.stroke();
  } else if (isPreview) {
    ctx.strokeStyle = previewValid ? '#22C55E' : '#EF4444';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.roundRect(-rwHalf - 9 * s, -29 * s, rwHalf * 2 + 18 * s, 40 * s, 7 * s);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 1. Airfield earth/turf clearing pad with lightweight soft shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.roundRect(-rwHalf - 8 * s, -24.5 * s, rwHalf * 2 + 16 * s, 39 * s, 6.5 * s);
  ctx.fill();

  ctx.fillStyle = 'rgba(34, 43, 30, 0.9)';
  ctx.strokeStyle = 'rgba(15, 22, 16, 0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-rwHalf - 7 * s, -26.5 * s, rwHalf * 2 + 14 * s, 36.5 * s, 5.5 * s);
  ctx.fill();
  ctx.stroke();

  // 2. Concrete overrun / blast pads at both runway ends
  ctx.fillStyle = '#474F59';
  ctx.fillRect(-rwHalf - 4.5 * s, -rwW * 0.52, 5.5 * s, rwW * 1.04);
  ctx.fillRect(rwHalf - 1.0 * s, -rwW * 0.52, 5.5 * s, rwW * 1.04);
  // Yellow blast chevrons
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.75)';
  ctx.lineWidth = Math.max(0.8, 1.0 * s);
  for (const endDir of [-1, 1]) {
    const bx = endDir * (rwHalf + 2.2 * s);
    ctx.beginPath();
    ctx.moveTo(bx - endDir * 1.8 * s, -rwW * 0.34);
    ctx.lineTo(bx + endDir * 0.6 * s, 0);
    ctx.lineTo(bx - endDir * 1.8 * s, rwW * 0.34);
    ctx.stroke();
  }

  // 3. Parallel taxiway + 3 runway turnoff connectors (north of runway)
  const taxiY = -11.8 * s;
  ctx.fillStyle = '#2B323C';
  ctx.fillRect(-rwHalf * 0.86, taxiY - 2.1 * s, rwHalf * 1.72, 4.2 * s);
  for (const cx of [-rwHalf * 0.78, 0, rwHalf * 0.78]) {
    ctx.beginPath();
    ctx.moveTo(cx - 2.4 * s, -rwW * 0.45);
    ctx.lineTo(cx + 2.4 * s, -rwW * 0.45);
    ctx.lineTo(cx + 1.8 * s, taxiY);
    ctx.lineTo(cx - 1.8 * s, taxiY);
    ctx.closePath();
    ctx.fill();
  }

  // Concrete dispersal apron + parking stands (north of taxiway)
  ctx.fillStyle = '#5D656E';
  ctx.strokeStyle = 'rgba(18, 22, 28, 0.78)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.roundRect(-rwHalf * 0.68, -23.5 * s, rwHalf * 1.24, 10.6 * s, 1.5 * s);
  ctx.fill();
  ctx.stroke();

  // Concrete apron expansion slab seams
  ctx.strokeStyle = 'rgba(30, 36, 44, 0.35)';
  ctx.lineWidth = 0.6;
  for (let gx = -rwHalf * 0.56; gx <= rwHalf * 0.48; gx += 12 * s) {
    ctx.beginPath();
    ctx.moveTo(gx, -23.5 * s);
    ctx.lineTo(gx, -12.9 * s);
    ctx.stroke();
  }

  // Yellow taxiway & apron lead-in lines
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.82)';
  ctx.lineWidth = Math.max(0.75, 0.9 * s);
  ctx.beginPath();
  ctx.moveTo(-rwHalf * 0.84, taxiY);
  ctx.lineTo(rwHalf * 0.84, taxiY);
  for (const cx of [-rwHalf * 0.78, 0, rwHalf * 0.78]) {
    ctx.moveTo(cx, taxiY);
    ctx.lineTo(cx, -rwW * 0.32);
  }
  ctx.stroke();

  // 4. Main Grooved Asphalt Runway Strip centered at y = 0
  const rwGrad = ctx.createLinearGradient(0, -rwW * 0.5, 0, rwW * 0.5);
  rwGrad.addColorStop(0, '#363D47');
  rwGrad.addColorStop(0.14, '#212730');
  rwGrad.addColorStop(0.86, '#1E242C');
  rwGrad.addColorStop(1, '#363D47');
  ctx.fillStyle = rwGrad;
  ctx.strokeStyle = 'rgba(12, 16, 22, 0.9)';
  ctx.lineWidth = 0.9;
  ctx.fillRect(-rwHalf, -rwW * 0.5, rwHalf * 2, rwW);
  ctx.strokeRect(-rwHalf, -rwW * 0.5, rwHalf * 2, rwW);

  // Rubber touchdown tire skid marks
  ctx.fillStyle = 'rgba(9, 11, 15, 0.58)';
  ctx.fillRect(-rwHalf + 11 * s, -2.5 * s, 16 * s, 1.8 * s);
  ctx.fillRect(-rwHalf + 11 * s, 0.7 * s, 16 * s, 1.8 * s);
  ctx.fillRect(rwHalf - 27 * s, -2.5 * s, 16 * s, 1.8 * s);
  ctx.fillRect(rwHalf - 27 * s, 0.7 * s, 16 * s, 1.8 * s);

  // White edge boundary stripes
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.fillRect(-rwHalf + 1.2 * s, -rwW * 0.43, rwHalf * 2 - 2.4 * s, Math.max(0.75, 0.95 * s));
  ctx.fillRect(-rwHalf + 1.2 * s, rwW * 0.43 - Math.max(0.75, 0.95 * s), rwHalf * 2 - 2.4 * s, Math.max(0.75, 0.95 * s));

  // Threshold piano-key bars at both ends
  for (const endX of [-rwHalf + 2.2 * s, rwHalf - 6.6 * s]) {
    for (let ky = -rwW * 0.36; ky <= rwW * 0.28; ky += 2.1 * s) {
      ctx.fillRect(endX, ky, 4.4 * s, 1.1 * s);
    }
  }

  // Runway 08 / 26 numbers & aim-point blocks when scaled large enough
  if (s >= 0.72) {
    ctx.save();
    ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
    ctx.font = `800 ${Math.max(5, Math.round(5.4 * s))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(-rwHalf + 10.2 * s, 0);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('08', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(rwHalf - 10.2 * s, 0);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('26', 0, 0);
    ctx.restore();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
  for (const ax of [-rwHalf + 16 * s, rwHalf - 19 * s]) {
    ctx.fillRect(ax, -3.4 * s, 3.2 * s, 1.3 * s);
    ctx.fillRect(ax, 2.1 * s, 3.2 * s, 1.3 * s);
  }

  // Dashed white centerline
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.lineWidth = Math.max(0.9, 1.15 * s);
  ctx.setLineDash([4.2 * s, 3.6 * s]);
  ctx.beginPath();
  ctx.moveTo(-rwHalf + 14 * s, 0);
  ctx.lineTo(rwHalf - 14 * s, 0);
  ctx.stroke();
  ctx.setLineDash([]);

  // 5. Runway approach, green threshold & amber/white edge lights
  const blink = 0.72 + 0.28 * Math.sin(timeSec * 4.5);
  ctx.fillStyle = `rgba(74, 222, 128, ${0.88 * blink})`;
  for (const lx of [-rwHalf - 0.5 * s, rwHalf + 0.5 * s]) {
    for (let ly = -rwW * 0.36; ly <= rwW * 0.36; ly += rwW * 0.24) {
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(0.8, 0.95 * s), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
  const lightStep = (rwHalf * 1.75) / 6;
  for (let i = -3; i <= 3; i++) {
    const lx = i * lightStep;
    ctx.beginPath();
    ctx.arc(lx, -rwW * 0.53, Math.max(0.65, 0.75 * s), 0, Math.PI * 2);
    ctx.arc(lx, rwW * 0.53, Math.max(0.65, 0.75 * s), 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Hardened Arched Aircraft Shelters (HAS), Fuel Tanks, ATC Tower & Parked Aircraft on Apron
  for (const hx of [-rwHalf * 0.54, -rwHalf * 0.28, -rwHalf * 0.02]) {
    ctx.fillStyle = '#4B5548';
    ctx.strokeStyle = '#1C221A';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.roundRect(hx - 4.4 * s, -25.2 * s, 8.8 * s, 6.2 * s, 2.2 * s);
    ctx.fill();
    ctx.stroke();
    // Corrugated concrete roof ribs
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(hx - 3.6 * s, -22.2 * s);
    ctx.lineTo(hx + 3.6 * s, -22.2 * s);
    ctx.stroke();
    // Dark hangar door apron entrance
    ctx.fillStyle = '#141920';
    ctx.fillRect(hx - 2.6 * s, -19.2 * s, 5.2 * s, 1.4 * s);
  }

  // Fuel depot tanks
  for (const fy of [-23.2 * s, -19.8 * s]) {
    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.roundRect(rwHalf * 0.22, fy, 6.8 * s, 2.4 * s, 1.0 * s);
    ctx.fill();
    ctx.stroke();
  }

  // ATC Control Tower + sweeping radar beacon
  const towerX = rwHalf * 0.46;
  const towerY = -20.5 * s;
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 0.75;
  ctx.fillRect(towerX - 2.6 * s, towerY - 2.6 * s, 5.2 * s, 5.2 * s);
  ctx.strokeRect(towerX - 2.6 * s, towerY - 2.6 * s, 5.2 * s, 5.2 * s);
  ctx.fillStyle = isUa ? '#38BDF8' : '#FB923C';
  ctx.fillRect(towerX - 1.7 * s, towerY - 1.7 * s, 3.4 * s, 3.4 * s);

  if (!isPreview) {
    ctx.save();
    ctx.translate(towerX, towerY);
    ctx.rotate(timeSec * 3.5);
    ctx.strokeStyle = isUa ? '#E0F2FE' : '#FFEDD5';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-3.4 * s, 0);
    ctx.lineTo(3.4 * s, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Parked aircraft sitting cleanly on concrete dispersal stand
  const parkedSprite = getAircraftSpriteCanvas(aircraftId);
  if (parkedSprite) {
    ctx.save();
    ctx.translate(rwHalf * 0.14, -17.2 * s);
    ctx.rotate(Math.PI * 0.5);
    ctx.drawImage(parkedSprite, -8.2 * s, -6.15 * s, 16.4 * s, 12.3 * s);
    ctx.restore();
  }

  // Faction tactical flash stripe on apron corner
  if (isUa) {
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(-rwHalf * 0.67, -23.2 * s, 2.2 * s, 2.8 * s);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-rwHalf * 0.67, -20.4 * s, 2.2 * s, 2.8 * s);
  } else {
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-rwHalf * 0.67, -23.2 * s, 2.2 * s, 5.6 * s);
  }

  ctx.restore(); // end rotated airfield geometry

  if (isPreview && !previewValid) {
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-9, -9);
    ctx.lineTo(9, 9);
    ctx.moveTo(9, -9);
    ctx.lineTo(-9, 9);
    ctx.stroke();
  }

  if (!isPreview) {
    ctx.globalAlpha = 1;
    const prefix = isUa ? 'АЭР ВСУ' : 'АЭР';
    const badgeText = hideArmament
      ? `${prefix} ${name}`
      : isInterceptor
        ? `${prefix} ${name} · ${aircraftShortName} (${canInterceptMissiles ? 'ПВО КР+БПЛА' : 'ПВО БПЛА'} · ${salvoCount})`
        : `${prefix} ${name} · ${aircraftShortName} (${salvoCount}× ${missileShortName})`;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    const bw = ctx.measureText(badgeText).width + 12;
    const bx = -bw / 2;
    const by = Math.max(18, Math.round(rwW * 0.72 + 10 * s));
    ctx.fillStyle = 'rgba(7, 13, 23, 0.92)';
    ctx.strokeStyle = selected
      ? accentColor
      : isUa
        ? 'rgba(56, 189, 248, 0.65)'
        : 'rgba(249, 115, 22, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 16, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(badgeText, bx + 6, by + 11.5);
  }

  ctx.restore();
}

export type MissileSmokeKind =
  | 'sam'
  | 'ballistic'
  | 'cruise'
  | 'jet-drone'
  | 'prop-drone'
  | 'aircraft';

export interface MissileSmokeTrailOptions {
  kind: MissileSmokeKind;
  seed: number;
  ageSec?: number;
  isFromAircraft?: boolean;
  scale?: number;
  quality?: number;
  viewWidth?: number;
  viewHeight?: number;
}

type SmokePuffTone = 'white' | 'cool' | 'warm' | 'flash';

const smokePuffCache: Partial<Record<SmokePuffTone, HTMLCanvasElement>> = {};

function getSmokePuffCanvas(tone: SmokePuffTone): HTMLCanvasElement | null {
  if (smokePuffCache[tone]) return smokePuffCache[tone]!;
  if (typeof document === 'undefined') return null;

  const size = 32;
  const half = size / 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (!gctx) return null;

  const grad = gctx.createRadialGradient(half, half, half * 0.08, half, half, half);
  if (tone === 'warm') {
    grad.addColorStop(0, 'rgba(255, 244, 200, 1)');
    grad.addColorStop(0.55, 'rgba(254, 224, 152, 0.45)');
    grad.addColorStop(1, 'rgba(254, 224, 152, 0)');
  } else if (tone === 'flash') {
    grad.addColorStop(0, 'rgba(255, 252, 224, 0.92)');
    grad.addColorStop(0.45, 'rgba(251, 146, 60, 0.45)');
    grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  } else if (tone === 'cool') {
    grad.addColorStop(0, 'rgba(202, 210, 220, 1)');
    grad.addColorStop(0.58, 'rgba(202, 210, 220, 0.45)');
    grad.addColorStop(1, 'rgba(202, 210, 220, 0)');
  } else {
    grad.addColorStop(0, 'rgba(235, 240, 246, 1)');
    grad.addColorStop(0.58, 'rgba(235, 240, 246, 0.45)');
    grad.addColorStop(1, 'rgba(235, 240, 246, 0)');
  }
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  smokePuffCache[tone] = c;
  return c;
}

/**
 * Draws a realistic expanding, dissipating propellant/exhaust smoke trail behind
 * SAM interceptors and cruise/ballistic missiles (ordered tail -> head).
 * Uses deterministic path-normalized turbulence + pre-baked puff sprites + batched strokes
 * for smooth 60fps rendering even with 25+ simultaneous trails zoomed in.
 */
export function drawMissileSmokeTrail(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<{ x: number; y: number }>,
  options: MissileSmokeTrailOptions,
): void {
  const n = points.length;
  if (n < 2) return;

  const {
    kind,
    seed,
    ageSec = 1,
    isFromAircraft = false,
    scale = 1,
    quality = 1,
    viewWidth = 2400,
    viewHeight = 1600,
  } = options;

  // Quick bounding-box viewport reject before any path work
  const margin = 90;
  let minX = points[0].x;
  let maxX = minX;
  let minY = points[0].y;
  let maxY = minY;
  const cumLen = new Float64Array(n);
  let totalLen = 0;
  for (let i = 1; i < n; i++) {
    const px = points[i].x;
    const py = points[i].y;
    if (px < minX) minX = px;
    else if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    else if (py > maxY) maxY = py;
    totalLen += Math.hypot(px - points[i - 1].x, py - points[i - 1].y);
    cumLen[i] = totalLen;
  }
  if (
    totalLen < 2.5 ||
    maxX < -margin ||
    minX > viewWidth + margin ||
    maxY < -margin ||
    minY > viewHeight + margin
  ) {
    return;
  }

  const boosterBoost =
    kind === 'sam' && ageSec < 0.85 ? 1.0 + (0.85 - ageSec) * 0.48 : 1.0;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Batched continuous smoke/contrail ribbon (4 bucketed stroke passes instead of ~120 calls)
  const ribbonCount = kind === 'prop-drone' ? 1 : 2;
  const bucketThresholds = [0.45, 0.72, 1.01];
  for (let layer = 0; layer < ribbonCount; layer++) {
    const isInner = layer === 1;
    const startIdx = Math.max(0, Math.floor((n - 1) * (isInner ? 0.45 : 0.15)));
    let prevBucket = -1;
    let pathOpen = false;

    for (let i = startIdx + 1; i < n; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      if (
        (p0.x < -margin && p1.x < -margin) ||
        (p0.x > viewWidth + margin && p1.x > viewWidth + margin) ||
        (p0.y < -margin && p1.y < -margin) ||
        (p0.y > viewHeight + margin && p1.y > viewHeight + margin)
      ) {
        continue;
      }

      const ratio = cumLen[i] / totalLen;
      const bucket =
        ratio < bucketThresholds[0] ? 0 : ratio < bucketThresholds[1] ? 1 : 2;

      if (bucket !== prevBucket) {
        if (pathOpen) {
          ctx.stroke();
          pathOpen = false;
        }
        prevBucket = bucket;
        const rMid = bucket === 0 ? 0.3 : bucket === 1 ? 0.58 : 0.88;
        let width = 1.6;
        let stroke = 'rgba(226, 232, 240, 0.32)';

        if (kind === 'sam') {
          const baseW = (isFromAircraft ? 2.5 : 2.15) * boosterBoost * scale;
          if (isInner) {
            width = baseW * (0.45 + rMid * 0.45);
            stroke =
              rMid > 0.8
                ? `rgba(255, 250, 232, ${Math.min(0.85, (rMid - 0.5) * 1.45)})`
                : `rgba(241, 245, 249, ${rMid * 0.45})`;
          } else {
            width = baseW * (1.75 - rMid * 0.55);
            stroke = `rgba(203, 213, 225, ${Math.pow(rMid, 1.35) * 0.28 * boosterBoost})`;
          }
        } else if (kind === 'ballistic') {
          const baseW = 3.2 * scale;
          if (isInner) {
            width = baseW * (0.42 + rMid * 0.45);
            stroke =
              rMid > 0.78
                ? `rgba(254, 240, 178, ${Math.min(0.9, rMid * 0.85)})`
                : `rgba(248, 250, 252, ${rMid * 0.48})`;
          } else {
            width = baseW * (2.05 - rMid * 0.65);
            stroke = `rgba(215, 222, 232, ${Math.pow(rMid, 1.25) * 0.34})`;
          }
        } else if (kind === 'cruise' || kind === 'jet-drone') {
          const baseW = (kind === 'cruise' ? 2.1 : 1.7) * scale;
          if (isInner) {
            width = baseW * (0.4 + rMid * 0.45);
            stroke = `rgba(248, 250, 252, ${rMid * 0.48})`;
          } else {
            width = baseW * (1.65 - rMid * 0.45);
            stroke = `rgba(203, 213, 225, ${Math.pow(rMid, 1.3) * 0.24})`;
          }
        } else if (kind === 'aircraft') {
          const baseW = 1.85 * scale;
          if (isInner) {
            width = baseW * (0.38 + rMid * 0.4);
            stroke = `rgba(241, 245, 249, ${rMid * 0.36})`;
          } else {
            width = baseW * (1.55 - rMid * 0.45);
            stroke = `rgba(203, 213, 225, ${Math.pow(rMid, 1.3) * 0.16})`;
          }
        } else {
          width = 1.2 * scale * (0.6 + (1 - rMid) * 0.7);
          stroke = `rgba(203, 213, 225, ${Math.pow(rMid, 1.4) * 0.22})`;
        }

        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        pathOpen = true;
      } else if (!pathOpen) {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        pathOpen = true;
      }
      ctx.lineTo(p1.x, p1.y);
    }
    if (pathOpen) {
      ctx.stroke();
    }
  }

  // 2. Expanding volumetric smoke puffs along the trajectory (pre-baked sprite blitting, viewport-culled)
  const qScale = Math.max(0.35, Math.min(1, quality));
  const desiredSpacing = (kind === 'prop-drone' ? 9.5 : 5.6) / qScale;
  const maxPuffs = Math.max(6, Math.round((kind === 'prop-drone' ? 20 : 32) * qScale));
  const puffCount = Math.max(4, Math.min(maxPuffs, Math.round(totalLen / desiredSpacing)));
  let segIdx = 1;

  const whitePuff = getSmokePuffCanvas('white');
  const coolPuff = getSmokePuffCanvas('cool');
  const warmPuff = getSmokePuffCanvas('warm');

  if (whitePuff && coolPuff && warmPuff) {
    for (let p = 0; p <= puffCount; p++) {
      const t = p / puffCount;
      const targetDist = t * totalLen;
      while (segIdx < n - 1 && cumLen[segIdx] < targetDist) {
        segIdx++;
      }
      const segStart = cumLen[segIdx - 1];
      const segLen = Math.max(1e-5, cumLen[segIdx] - segStart);
      const localF = Math.max(0, Math.min(1, (targetDist - segStart) / segLen));

      const pA = points[segIdx - 1];
      const pB = points[segIdx];
      const bx = pA.x + (pB.x - pA.x) * localF;
      const by = pA.y + (pB.y - pA.y) * localF;

      if (
        bx < -margin ||
        bx > viewWidth + margin ||
        by < -margin ||
        by > viewHeight + margin
      ) {
        continue;
      }

      const dx = pB.x - pA.x;
      const dy = pB.y - pA.y;
      const dLen = Math.hypot(dx, dy) || 1;
      const nx = -dy / dLen;
      const ny = dx / dLen;

      const ageFrac = 1 - t;
      const wobble = Math.sin(seed * 1.9 + t * 18.5);
      const spreadAmp =
        kind === 'ballistic'
          ? 2.2
          : kind === 'sam'
            ? 1.7
            : kind === 'prop-drone'
              ? 0.7
              : 1.25;
      const px = bx + nx * wobble * ageFrac * spreadAmp * scale;
      const py = by + ny * wobble * ageFrac * spreadAmp * scale;

      let puffR: number;
      let alpha: number;
      let puffSprite = whitePuff;

      if (kind === 'sam') {
        puffR = (1.5 + ageFrac * 4.4) * (isFromAircraft ? 1.12 : 1.0) * boosterBoost * scale;
        alpha = Math.pow(t, 1.15) * (0.24 + 0.16 * (1 - ageFrac)) * Math.min(1.3, boosterBoost);
        puffSprite = t > 0.84 ? warmPuff : t < 0.45 ? coolPuff : whitePuff;
      } else if (kind === 'ballistic') {
        puffR = (1.9 + ageFrac * 5.6) * scale;
        alpha = Math.pow(t, 1.1) * 0.34;
        puffSprite = t > 0.82 ? warmPuff : t < 0.45 ? coolPuff : whitePuff;
      } else if (kind === 'cruise' || kind === 'jet-drone') {
        puffR = ((kind === 'cruise' ? 1.35 : 1.1) + ageFrac * 3.3) * scale;
        alpha = Math.pow(t, 1.25) * 0.22;
        puffSprite = t < 0.4 ? coolPuff : whitePuff;
      } else if (kind === 'aircraft') {
        puffR = (1.15 + ageFrac * 2.6) * scale;
        alpha = Math.pow(t, 1.3) * 0.14;
      } else {
        puffR = (0.85 + ageFrac * 1.9) * scale;
        alpha = Math.pow(t, 1.4) * 0.12;
        puffSprite = coolPuff;
      }

      if (alpha <= 0.015 || puffR <= 0.4) continue;
      ctx.globalAlpha = Math.min(0.65, alpha);
      const d = puffR * 2;
      ctx.drawImage(puffSprite, px - puffR, py - puffR, d, d);
    }
  }

  // 3. Hot rocket exhaust flash at missile tail for active SAM & ballistic boosters
  if (kind === 'sam' || kind === 'ballistic') {
    const head = points[n - 1];
    if (
      head.x >= -margin &&
      head.x <= viewWidth + margin &&
      head.y >= -margin &&
      head.y <= viewHeight + margin
    ) {
      const flashPuff = getSmokePuffCanvas('flash');
      if (flashPuff) {
        const glowR = (kind === 'ballistic' ? 6.2 : 4.8 * boosterBoost) * scale;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.82;
        ctx.drawImage(flashPuff, head.x - glowR, head.y - glowR, glowR * 2, glowR * 2);
      }
    }
  }

  ctx.restore();
}

export function drawFireTruck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  headingRad: number,
  options: {
    timeSec: number;
    isSpraying: boolean;
    sirenPhase?: number;
    scale?: number;
  },
) {
  const { timeSec, isSpraying, sirenPhase = 0, scale = 1 } = options;
  const s = Math.max(0.65, Math.min(1.5, scale));

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(headingRad);
  ctx.scale(s, s);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.roundRect(-10.5, -5.2, 22, 11.4, 2.5);
  ctx.fill();

  // Tires
  ctx.fillStyle = '#0F172A';
  for (const wx of [-6.5, -2.5, 5.8]) {
    ctx.fillRect(wx - 1.5, -5.8, 3, 1.4);
    ctx.fillRect(wx - 1.5, 4.4, 3, 1.4);
  }

  // Main fire engine chassis (bright crimson red)
  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = '#450A0A';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.roundRect(-9.5, -4.4, 19.2, 8.8, 1.8);
  ctx.fill();
  ctx.stroke();

  // White reflective side stripes
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-8.8, -3.5, 13.5, 1.0);
  ctx.fillRect(-8.8, 2.5, 13.5, 1.0);

  // Pump panel & hose reel bay (rear)
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(-9.2, -2.6, 2.8, 5.2);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-6.0, -2.2, 2.5, 4.4);

  // Aluminum extension ladder on roof rack
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(-8.5, -1.35, 11.2, 0.6);
  ctx.fillRect(-8.5, 0.75, 11.2, 0.6);
  ctx.fillStyle = '#E2E8F0';
  for (let rx = -7.6; rx <= 2.2; rx += 1.6) {
    ctx.fillRect(rx, -1.25, 0.45, 2.5);
  }

  // Front cab & dark panoramic windshield
  ctx.fillStyle = '#B91C1C';
  ctx.beginPath();
  ctx.roundRect(3.4, -4.1, 6.1, 8.2, 1.5);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(6.5, -3.3, 2.3, 6.6, 0.8);
  ctx.fill();
  ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
  ctx.fillRect(7.1, -2.8, 1.1, 5.6);

  // Chrome front grille & headlights
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(9.2, -2.4, 0.8, 4.8);
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(9.3, -3.7, 0.9, 1.1);
  ctx.fillRect(9.3, 2.6, 0.9, 1.1);

  // Roof-mounted water monitor cannon (aimed toward fire when spraying)
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.arc(3.0, 0, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(3.0, 0);
  ctx.lineTo(isSpraying ? 7.2 : 5.0, 0);
  ctx.stroke();

  // Alternating flashing red & blue emergency lightbar on cab roof
  const flashTick = Math.sin((timeSec * 14 + sirenPhase * 2.1));
  const redOn = flashTick >= 0;
  const blueOn = flashTick < 0;

  ctx.fillStyle = redOn ? '#EF4444' : '#7F1D1D';
  ctx.fillRect(4.7, -3.1, 1.4, 2.6);
  ctx.fillStyle = blueOn ? '#38BDF8' : '#1E3A8A';
  ctx.fillRect(4.7, 0.5, 1.4, 2.6);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (redOn) {
    const rGlow = ctx.createRadialGradient(5.4, -1.8, 0, 5.4, -1.8, 8.5);
    rGlow.addColorStop(0, 'rgba(239, 68, 68, 0.72)');
    rGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = rGlow;
    ctx.beginPath();
    ctx.arc(5.4, -1.8, 8.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (blueOn) {
    const bGlow = ctx.createRadialGradient(5.4, 1.8, 0, 5.4, 1.8, 8.5);
    bGlow.addColorStop(0, 'rgba(56, 189, 248, 0.75)');
    bGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = bGlow;
    ctx.beginPath();
    ctx.arc(5.4, 1.8, 8.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

export function drawWaterSprayStream(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  timeSec: number,
  seed: number,
) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;

  // High-pressure arc midpoint slightly lifted upward for realistic 3D water trajectory
  const sway = Math.sin(timeSec * 9.5 + seed) * 2.2;
  const arcLift = Math.min(20, Math.max(6, dist * 0.24));
  const ctrlX = (fromX + toX) * 0.5 + sway * 0.5;
  const ctrlY = (fromY + toY) * 0.5 - arcLift + sway;

  ctx.save();

  // 1. Soft outer water mist cone along the arc
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.34)';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, toX, toY);
  ctx.stroke();

  // 2. Main pressurized cyan-white water stream
  const grad = ctx.createLinearGradient(fromX, fromY, toX, toY);
  grad.addColorStop(0, 'rgba(224, 242, 254, 0.96)');
  grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.9)');
  grad.addColorStop(1, 'rgba(186, 230, 253, 0.65)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, toX, toY);
  ctx.stroke();

  // 3. Rapidly moving foam pulses along the water jet
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 7]);
  ctx.lineDashOffset = -(timeSec * 95 + seed * 12);
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, toX, toY);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4. Flying water droplets & atomized spray particles along trajectory
  const dropCount = 10;
  for (let i = 0; i < dropCount; i++) {
    const t = ((timeSec * 2.2 + seed * 0.37 + i / dropCount) % 1 + 1) % 1;
    const omt = 1 - t;
    const px = omt * omt * fromX + 2 * omt * t * ctrlX + t * t * toX;
    const py = omt * omt * fromY + 2 * omt * t * ctrlY + t * t * toY;
    const spread = (1.2 + t * 5.2) * Math.sin(i * 4.7 + timeSec * 13 + seed);
    const dropR = 0.9 + t * 1.4;
    ctx.fillStyle = `rgba(224, 242, 254, ${0.85 * (1 - t * 0.35)})`;
    ctx.beginPath();
    ctx.arc(px + spread * 0.55, py + spread * 0.4, dropR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Impact splash & rising white steam puffs where water hits the fire
  for (let si = 0; si < 5; si++) {
    const sp = ((timeSec * 1.35 + seed * 0.71 + si * 0.2) % 1 + 1) % 1;
    const steamX = toX + Math.sin(si * 2.9 + seed + timeSec * 3) * (4 + sp * 7);
    const steamY = toY - sp * 18;
    const steamR = 3.2 + sp * 7.5;
    const steamAlpha = Math.sin(sp * Math.PI) * 0.42;
    if (steamAlpha <= 0.02) continue;
    const sGrad = ctx.createRadialGradient(steamX, steamY, 0, steamX, steamY, steamR);
    sGrad.addColorStop(0, `rgba(241, 245, 249, ${steamAlpha})`);
    sGrad.addColorStop(0.55, `rgba(186, 230, 253, ${steamAlpha * 0.55})`);
    sGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(steamX, steamY, steamR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawPowerTransmissionLink(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  kind: '750kv' | '330kv' | 'local',
  powerRatio: number,
  isBlackout: boolean,
  timeSec: number,
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (Math.hypot(dx, dy) < 4) return;

  ctx.save();
  const isDead = isBlackout || powerRatio <= 0.01;
  const isReduced = !isDead && powerRatio < 0.88;

  if (isDead) {
    ctx.strokeStyle = kind === 'local' ? 'rgba(239, 68, 68, 0.24)' : 'rgba(239, 68, 68, 0.42)';
    ctx.lineWidth = kind === '750kv' ? 1.8 : kind === '330kv' ? 1.3 : 1.0;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const baseColor = isReduced
    ? kind === 'local'
      ? 'rgba(245, 158, 11, 0.34)'
      : 'rgba(251, 191, 36, 0.52)'
    : kind === '750kv'
      ? 'rgba(56, 189, 248, 0.56)'
      : kind === '330kv'
        ? 'rgba(125, 211, 252, 0.46)'
        : 'rgba(186, 230, 253, 0.3)';

  // Subtle base transmission cable
  ctx.strokeStyle = baseColor;
  ctx.lineWidth = kind === '750kv' ? 2.1 : kind === '330kv' ? 1.5 : 1.1;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Animated flowing current pulse along the ЛЭП line
  const speed = (kind === '750kv' ? 38 : kind === '330kv' ? 28 : 20) * (0.35 + powerRatio * 0.65);
  ctx.strokeStyle = isReduced ? 'rgba(254, 240, 138, 0.72)' : 'rgba(224, 242, 254, 0.82)';
  ctx.lineWidth = kind === '750kv' ? 1.4 : 1.0;
  ctx.setLineDash(kind === '750kv' ? [7, 14] : [5, 13]);
  ctx.lineDashOffset = -(timeSec * speed);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

export function drawDtekRepairTruck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  headingRad: number,
  options: {
    timeSec: number;
    isRepairing: boolean;
    beaconPhase?: number;
    scale?: number;
  },
) {
  const { timeSec, isRepairing, beaconPhase = 0, scale = 1 } = options;
  const s = Math.max(0.65, Math.min(1.5, scale));

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(headingRad);
  ctx.scale(s, s);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.roundRect(-10.5, -5.2, 22, 11.4, 2.5);
  ctx.fill();

  // Tires
  ctx.fillStyle = '#0F172A';
  for (const wx of [-6.5, -2.0, 5.8]) {
    ctx.fillRect(wx - 1.5, -5.8, 3, 1.4);
    ctx.fillRect(wx - 1.5, 4.4, 3, 1.4);
  }

  // Main DTEK utility service body (bright signature yellow with dark slate trim)
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#713F12';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.roundRect(-9.5, -4.4, 19.2, 8.8, 1.8);
  ctx.fill();
  ctx.stroke();

  // Dark charcoal chevron/service stripe
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-8.8, -3.5, 12.6, 1.15);
  ctx.fillRect(-8.8, 2.35, 12.6, 1.15);

  // Rear cable reel & tool lockers
  ctx.fillStyle = '#475569';
  ctx.fillRect(-9.0, -2.5, 3.2, 5.0);
  ctx.fillStyle = '#CA8A04';
  ctx.fillRect(-5.4, -2.1, 3.8, 4.2);

  // Hydraulic bucket boom / insulated crane arm on roof
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.arc(0.5, 0, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0.5, 0);
  ctx.lineTo(isRepairing ? 7.8 : -4.8, isRepairing ? 0 : -0.4);
  ctx.stroke();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(0.5, 0);
  ctx.lineTo(isRepairing ? 7.8 : -4.8, isRepairing ? 0 : -0.4);
  ctx.stroke();

  // Cab & windshield
  ctx.fillStyle = '#EAB308';
  ctx.beginPath();
  ctx.roundRect(3.4, -4.1, 6.1, 8.2, 1.5);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(6.5, -3.3, 2.3, 6.6, 0.8);
  ctx.fill();
  ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
  ctx.fillRect(7.1, -2.8, 1.1, 5.6);

  // Headlights
  ctx.fillStyle = '#FEF9C3';
  ctx.fillRect(9.3, -3.7, 0.9, 1.1);
  ctx.fillRect(9.3, 2.6, 0.9, 1.1);

  // Flashing amber roof beacons
  const flashTick = Math.sin(timeSec * 9.5 + beaconPhase * 2.1);
  const amberOn = flashTick >= -0.15;
  ctx.fillStyle = amberOn ? '#F59E0B' : '#78350F';
  ctx.fillRect(4.7, -2.7, 1.4, 5.4);

  if (amberOn) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aGlow = ctx.createRadialGradient(5.4, 0, 0, 5.4, 0, 9.0);
    aGlow.addColorStop(0, 'rgba(251, 191, 36, 0.72)');
    aGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = aGlow;
    ctx.beginPath();
    ctx.arc(5.4, 0, 9.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

export function drawDtekRepairBeam(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  timeSec: number,
  seed: number,
) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;

  ctx.save();

  // Insulated service tether / hydraulic reach line
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.lineDashOffset = -(timeSec * 24 + seed * 5);
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Welding / HV electrical work sparks around the substation or plant being repaired
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.55 + 0.45 * Math.sin(timeSec * 16 + seed * 3.1);
  const sparkGlow = ctx.createRadialGradient(toX, toY, 0, toX, toY, 15);
  sparkGlow.addColorStop(0, `rgba(254, 249, 195, ${0.78 * pulse})`);
  sparkGlow.addColorStop(0.45, `rgba(56, 189, 248, ${0.46 * pulse})`);
  sparkGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = sparkGlow;
  ctx.beginPath();
  ctx.arc(toX, toY, 15, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 6; i++) {
    const phase = ((timeSec * 2.8 + seed * 0.41 + i * 0.19) % 1 + 1) % 1;
    const ang = seed * 4.2 + i * 1.15 + Math.sin(timeSec * 8 + i) * 0.45;
    const rad = 2 + phase * 12;
    const sx = toX + Math.cos(ang) * rad;
    const sy = toY + Math.sin(ang) * rad - phase * 4;
    const alpha = (1 - phase) * 0.92;
    ctx.fillStyle = i % 2 === 0 ? `rgba(254, 240, 138, ${alpha})` : `rgba(125, 211, 252, ${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.35 * (1 - phase * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export interface NightCityLightNode {
  lat: number;
  lng: number;
  tier: 1 | 2 | 3; // 3 = major metro, 2 = city, 1 = town/village
  radiusKm: number;
  weight: number; // relative brightness (1.0 - 1.65)
  seed: number;
  country: 'UA' | 'RU' | 'OTHER';
  oblastNorm?: string;
}

let cachedNightHaloStamp: HTMLCanvasElement | null = null;
let cachedNightCoreStamp: HTMLCanvasElement | null = null;
let cachedNightWhiteHotStamp: HTMLCanvasElement | null = null;
let cachedNightLampCombinedStamp: HTMLCanvasElement | null = null;

function ensureNightLightStamps() {
  if (!cachedNightHaloStamp && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255, 224, 146, 0.48)');
      grad.addColorStop(0.32, 'rgba(244, 176, 68, 0.24)');
      grad.addColorStop(0.68, 'rgba(205, 118, 28, 0.08)');
      grad.addColorStop(1, 'rgba(140, 62, 10, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    cachedNightHaloStamp = c;
  }
  if (!cachedNightCoreStamp && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 250, 224, 0.94)');
      grad.addColorStop(0.28, 'rgba(255, 222, 138, 0.56)');
      grad.addColorStop(0.64, 'rgba(232, 152, 42, 0.14)');
      grad.addColorStop(1, 'rgba(195, 96, 16, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    }
    cachedNightCoreStamp = c;
  }
  if (!cachedNightWhiteHotStamp && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, 'rgba(255, 252, 238, 0.98)');
      grad.addColorStop(0.38, 'rgba(255, 232, 160, 0.60)');
      grad.addColorStop(1, 'rgba(240, 175, 58, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
    }
    cachedNightWhiteHotStamp = c;
  }
  if (!cachedNightLampCombinedStamp && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      // NASA Black Marble matched sodium/LED street lamp sprite (ivory-white core -> warm gold -> amber edge)
      const outer = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      outer.addColorStop(0, 'rgba(255, 252, 236, 0.96)');
      outer.addColorStop(0.16, 'rgba(255, 228, 152, 0.78)');
      outer.addColorStop(0.36, 'rgba(242, 176, 66, 0.40)');
      outer.addColorStop(0.66, 'rgba(212, 120, 28, 0.14)');
      outer.addColorStop(1, 'rgba(140, 62, 10, 0)');
      g.fillStyle = outer;
      g.fillRect(0, 0, 64, 64);
    }
    cachedNightLampCombinedStamp = c;
  }
}

export function drawSatelliteCityLights(
  ctx: CanvasRenderingContext2D,
  projectPt: (lat: number, lng: number) => { x: number; y: number },
  viewW: number,
  viewH: number,
  zoomNow: number,
  pxPerKm: number,
  nightLightAlpha: number,
  blackoutOblasts: Set<string>,
  cities: NightCityLightNode[],
  timeSec: number,
  isZoomingFast = false,
) {
  if (nightLightAlpha <= 0.015 || cities.length === 0) return;
  // At regional zoom (<= 8.0), real NASA Black Marble handles major cities while subtle pinpoints accent smaller towns;
  // above zoom 8.2, fade out centroid circles completely so real street-grid night lights stay razor-sharp with zero blur.
  const fadeOutForRealStreets = Math.max(0, Math.min(1, (9.6 - zoomNow) / 1.4));
  const detailBlend = Math.min(0.45, Math.max(0.16, (zoomNow - 6.8) / 2.6)) * fadeOutForRealStreets;
  if (detailBlend <= 0.015) return;

  ensureNightLightStamps();
  const haloStamp = cachedNightHaloStamp;
  const coreStamp = cachedNightCoreStamp;
  const hotStamp = cachedNightWhiteHotStamp;
  const lampStamp = cachedNightLampCombinedStamp;
  if (!haloStamp || !coreStamp || !hotStamp || !lampStamp) return;

  const closeZoomT = Math.max(0, Math.min(1, (zoomNow - 6.8) / 5.2));
  const zoomClarityBoost = 0.85 + closeZoomT * 0.45;
  const lampBasePx = 1.9 + closeZoomT * 1.25;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < cities.length; i++) {
    const city = cities[i];

    const minPx =
      city.tier === 3
        ? 8.5
        : city.tier === 2
          ? 5.0
          : 3.0;
    const urbanPx = Math.max(minPx, city.radiusKm * pxPerKm);
    const margin = Math.max(55, urbanPx * 1.4);

    const pt = projectPt(city.lat, city.lng);
    if (pt.x < -margin || pt.x > viewW + margin || pt.y < -margin || pt.y > viewH + margin) {
      continue;
    }

    const isBlackout =
      city.country === 'UA' &&
      Boolean(city.oblastNorm) &&
      blackoutOblasts.has(city.oblastNorm!);

    // Blackout oblasts go dark (suppress lights completely except tiny faint ember if close)
    if (isBlackout) continue;

    const subtleTwinkle = 0.97 + 0.03 * Math.sin(timeSec * 1.1 + city.seed * 7.3);
    const alpha = Math.min(1, nightLightAlpha * detailBlend * subtleTwinkle);
    if (alpha <= 0.015) continue;

    const { x, y } = pt;

    // 1. Subtle core highlight matching NASA Black Marble center intensity
    const centerGlowR = Math.min(14, Math.max(2.6, urbanPx * 0.28));
    ctx.globalAlpha = Math.min(0.68, alpha * (city.tier === 3 ? 0.48 : 0.36) * zoomClarityBoost);
    ctx.drawImage(coreStamp, x - centerGlowR, y - centerGlowR, centerGlowR * 2, centerGlowR * 2);

    const centerDotR = Math.min(3.4, Math.max(1.4, lampBasePx * (city.tier === 3 ? 1.15 : 0.9)));
    ctx.globalAlpha = Math.min(0.78, alpha * 0.62 * zoomClarityBoost);
    ctx.drawImage(hotStamp, x - centerDotR, y - centerDotR, centerDotR * 2, centerDotR * 2);

    if (isZoomingFast) continue;

    // 2. Organic clustered street-lamp micro-points when zooming in (matches NASA Black Marble look)
    const closeFactor = Math.max(0, Math.min(1, (urbanPx - 10) / 160));
    if (urbanPx >= 14) {
      const poolCount =
        city.tier === 3
          ? Math.round(4 + closeFactor * 14)
          : city.tier === 2
            ? Math.round(3 + closeFactor * 8)
            : Math.round(2 + closeFactor * 5);
      const poolR = Math.max(7, Math.min(22, urbanPx * 0.14));
      for (let p = 0; p < poolCount; p++) {
        const frac = Math.sqrt((p + 0.5) / poolCount) * 0.88;
        const ang = p * 2.399963 + city.seed * 17.7;
        const warp =
          0.72 +
          0.22 * Math.sin(ang * 2 + city.seed * 8.1) +
          0.12 * Math.cos(ang * 3 - city.seed * 5.4);
        const dist = urbanPx * frac * warp;
        const px = x + Math.cos(ang) * dist;
        const py = y + Math.sin(ang) * dist;
        if (px < -poolR || px > viewW + poolR || py < -poolR || py > viewH + poolR) continue;
        ctx.globalAlpha = Math.min(0.42, alpha * 0.24 * (1 - frac * 0.35) * zoomClarityBoost);
        ctx.drawImage(haloStamp, px - poolR, py - poolR, poolR * 2, poolR * 2);
      }
    }

    if (urbanPx >= 8) {
      const dotCount =
        city.tier === 3
          ? Math.round(8 + closeFactor * 74)
          : city.tier === 2
            ? Math.round(5 + closeFactor * 40)
            : Math.round(4 + closeFactor * 20);

      for (let d = 0; d < dotCount; d++) {
        const frac = Math.sqrt((d + 0.35) / dotCount);
        const ang = d * 2.399963 + city.seed * 23.1;
        const shapeWarp =
          0.68 +
          0.26 * Math.sin(ang * 2 + city.seed * 9.3) +
          0.16 * Math.cos(ang * 5 - city.seed * 6.1);
        const radialJit = 0.86 + 0.26 * Math.sin(d * 1.9 + city.seed * 13.7);
        const dist = urbanPx * frac * shapeWarp * radialJit;
        const dx = x + Math.cos(ang) * dist;
        const dy = y + Math.sin(ang) * dist;
        if (dx < -18 || dx > viewW + 18 || dy < -18 || dy > viewH + 18) continue;

        const falloff = 1 - frac * 0.42;
        const lampSizeVar = 0.75 + (d % 4) * 0.14;
        const lampR = Math.min(9.5, lampBasePx * (2.1 + (d % 3) * 0.55) * lampSizeVar);

        ctx.globalAlpha = Math.min(0.84, alpha * (0.64 + (d % 2) * 0.16) * falloff * zoomClarityBoost);
        ctx.drawImage(lampStamp, dx - lampR, dy - lampR, lampR * 2, lampR * 2);
      }
    }
  }

  ctx.restore();
}





