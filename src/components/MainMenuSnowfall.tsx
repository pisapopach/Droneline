import React, { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  alpha: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  layer: 'bg' | 'mid' | 'bokeh';
  spriteIdx: number;
  rotation: number;
  rotSpeed: number;
}

function createCrystalSprites(): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  for (let variant = 0; variant < 4; variant += 1) {
    const size = 28;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) {
      sprites.push(c);
      continue;
    }
    const cx = size / 2;
    const cy = size / 2;

    // Soft halo
    const halo = g.createRadialGradient(cx, cy, 0, cx, cy, 12);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    halo.addColorStop(0.45, 'rgba(226, 240, 255, 0.45)');
    halo.addColorStop(1, 'rgba(226, 240, 255, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(cx, cy, 12, 0, Math.PI * 2);
    g.fill();

    // Organic irregular snowflake cluster dots so flakes match natural falling snow
    const lobes = 4 + variant;
    for (let i = 0; i < lobes; i += 1) {
      const ang = (i / lobes) * Math.PI * 2 + variant * 0.7;
      const dist = 2.1 + ((i + variant) % 3) * 1.15;
      const r = 2.4 + ((i * 2 + variant) % 3) * 0.75;
      g.fillStyle = 'rgba(255, 255, 255, 0.88)';
      g.beginPath();
      g.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, r, 0, Math.PI * 2);
      g.fill();
    }

    sprites.push(c);
  }
  return sprites;
}

function createBokehSprite(): HTMLCanvasElement {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const cx = size / 2;
    const cy = size / 2;
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, 46);
    grad.addColorStop(0, 'rgba(235, 244, 255, 0.34)');
    grad.addColorStop(0.55, 'rgba(210, 228, 250, 0.16)');
    grad.addColorStop(0.82, 'rgba(190, 215, 245, 0.05)');
    grad.addColorStop(1, 'rgba(190, 215, 245, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, 46, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

export const MainMenuSnowfall: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const crystalSprites = createCrystalSprites();
    const bokehSprite = createBokehSprite();

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const flakes: Snowflake[] = [];
    const spawnFlake = (layer: Snowflake['layer'], randomY = true): Snowflake => {
      if (layer === 'bg') {
        return {
          x: Math.random() * (width + 80) - 40,
          y: randomY ? Math.random() * height : -12 - Math.random() * 40,
          radius: 1.0 + Math.random() * 1.35,
          vx: -10 - Math.random() * 16,
          vy: 28 + Math.random() * 24,
          alpha: 0.34 + Math.random() * 0.42,
          swayAmp: 6 + Math.random() * 10,
          swayFreq: 0.5 + Math.random() * 0.7,
          phase: Math.random() * Math.PI * 2,
          layer,
          spriteIdx: Math.floor(Math.random() * crystalSprites.length),
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.6,
        };
      }
      if (layer === 'mid') {
        return {
          x: Math.random() * (width + 120) - 40,
          y: randomY ? Math.random() * height : -18 - Math.random() * 60,
          radius: 2.8 + Math.random() * 3.1,
          vx: -18 - Math.random() * 24,
          vy: 48 + Math.random() * 42,
          alpha: 0.52 + Math.random() * 0.42,
          swayAmp: 12 + Math.random() * 18,
          swayFreq: 0.7 + Math.random() * 0.9,
          phase: Math.random() * Math.PI * 2,
          layer,
          spriteIdx: Math.floor(Math.random() * crystalSprites.length),
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 1.4,
        };
      }
      return {
        x: Math.random() * (width + 180) - 60,
        y: randomY ? Math.random() * height : -60 - Math.random() * 90,
        radius: 18 + Math.random() * 26,
        vx: -28 - Math.random() * 36,
        vy: 76 + Math.random() * 58,
        alpha: 0.28 + Math.random() * 0.34,
        swayAmp: 18 + Math.random() * 24,
        swayFreq: 0.45 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        layer: 'bokeh',
        spriteIdx: 0,
        rotation: 0,
        rotSpeed: 0,
      };
    };

    const densityScale = Math.max(0.6, Math.min(1.25, (width * height) / (1440 * 900)));
    const bgCount = Math.round(120 * densityScale);
    const midCount = Math.round(78 * densityScale);
    const bokehCount = Math.round(18 * densityScale);

    for (let i = 0; i < bgCount; i += 1) flakes.push(spawnFlake('bg', true));
    for (let i = 0; i < midCount; i += 1) flakes.push(spawnFlake('mid', true));
    for (let i = 0; i < bokehCount; i += 1) flakes.push(spawnFlake('bokeh', true));

    let animId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      if (!prefersReducedMotion) {
        elapsed += dt;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        if (!prefersReducedMotion) {
          f.x += (f.vx + Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp) * dt;
          f.y += f.vy * dt;
          f.rotation += f.rotSpeed * dt;

          const pad = f.layer === 'bokeh' ? f.radius * 2 : 24;
          if (f.y > height + pad) {
            f.y = -pad;
            f.x = Math.random() * (width + 140) - 20;
          }
          if (f.x < -pad) {
            f.x = width + pad;
          } else if (f.x > width + pad + 80) {
            f.x = -pad;
          }
        }

        ctx.globalAlpha = f.alpha;

        if (f.layer === 'bg') {
          ctx.fillStyle = '#EBF4FF';
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          ctx.fill();
        } else if (f.layer === 'mid') {
          const sprite = crystalSprites[f.spriteIdx];
          const drawSize = f.radius * 2.5;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rotation);
          ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
          ctx.restore();
        } else {
          const drawSize = f.radius * 2;
          ctx.drawImage(bokehSprite, f.x - f.radius, f.y - f.radius, drawSize, drawSize);
        }
      }

      ctx.globalAlpha = 1;
      if (!prefersReducedMotion) {
        animId = requestAnimationFrame(drawFrame);
      }
    };

    animId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5] h-full w-full"
    />
  );
};
