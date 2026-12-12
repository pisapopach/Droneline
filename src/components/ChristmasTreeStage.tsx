import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { type MunitionId } from '../data/munitions';
import { AppLang, getMunitionLocalized, getUiText } from '../utils/i18n';
import { setGeran5Unlocked } from '../utils/holidayUnlock';
import { getMunitionSpriteDataUrl } from '../utils/realisticSprites';
import { bakeMunitionMenu3DCanvas } from '../utils/threeModelBaker';
import { soundFx } from '../utils/soundFx';
import { WinterPostcardModal, WinterPostcardTheme } from './WinterPostcardModal';

interface ChristmasTreeStageProps {
  lang: AppLang;
  unlocked: boolean;
  onUnlockGeran5: () => void;
  onAfterClaim?: () => void;
  compact?: boolean;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  rotSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  alpha: number;
  shape: 'rect' | 'circle' | 'ribbon';
  gravity: number;
  drag: number;
}

const CONFETTI_COLORS = [
  '#FACC15',
  '#FEF08A',
  '#34D399',
  '#38BDF8',
  '#F43F5E',
  '#FB923C',
  '#FFFFFF',
  '#A78BFA',
];

const WINTER_CONFETTI_COLORS = [
  '#FFFFFF',
  '#E0F2FE',
  '#BAE6FD',
  '#FACC15',
  '#FDE68A',
  '#DC2626',
  '#34D399',
  '#F8FAFC',
];

const SecretConfettiBurst: React.FC<{ variant?: 'gold' | 'winter' }> = ({ variant = 'gold' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const palette = variant === 'winter' ? WINTER_CONFETTI_COLORS : CONFETTI_COLORS;

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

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

    const pieces: ConfettiPiece[] = [];
    const spawnBurst = (originX: number, originY: number, baseAngleRad: number, spreadRad: number, count: number, minSpeed: number, maxSpeed: number) => {
      for (let i = 0; i < count; i += 1) {
        const angle = baseAngleRad + (Math.random() - 0.5) * spreadRad;
        const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
        const shapeRoll = Math.random();
        const shape: ConfettiPiece['shape'] =
          shapeRoll < 0.62 ? 'rect' : shapeRoll < 0.85 ? 'ribbon' : 'circle';
        pieces.push({
          x: originX + (Math.random() - 0.5) * 26,
          y: originY + (Math.random() - 0.5) * 20,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          w: shape === 'ribbon' ? 5 + Math.random() * 4 : 7 + Math.random() * 6,
          h: shape === 'ribbon' ? 12 + Math.random() * 8 : 5 + Math.random() * 4,
          color: palette[Math.floor(Math.random() * palette.length)],
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 11,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 5 + Math.random() * 9,
          alpha: 1,
          shape,
          gravity: 460 + Math.random() * 240,
          drag: 0.986,
        });
      }
    };

    // Main central + dual side celebratory salvo
    const cx = width * 0.5;
    const cy = height * 0.46;
    spawnBurst(cx, cy, -Math.PI / 2, Math.PI * 1.15, 95, 280, 740);
    spawnBurst(cx - 140, cy + 40, -Math.PI * 0.38, 0.85, 36, 360, 780);
    spawnBurst(cx + 140, cy + 40, -Math.PI * 0.62, 0.85, 36, 360, 780);

    // Delayed upper corner festive shower
    const salvoTimer = window.setTimeout(() => {
      spawnBurst(cx - 90, cy - 40, -Math.PI * 0.44, 1.05, 32, 260, 620);
      spawnBurst(cx + 90, cy - 40, -Math.PI * 0.56, 1.05, 32, 260, 620);
    }, 220);

    let animId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.045, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      ctx.clearRect(0, 0, width, height);

      let active = 0;
      for (let i = 0; i < pieces.length; i += 1) {
        const p = pieces[i];
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.rotSpeed * dt;
        p.flipPhase += p.flipSpeed * dt;

        if (p.y > height * 0.78) {
          p.alpha = Math.max(0, p.alpha - dt * 1.3);
        }

        if (p.alpha <= 0.01 || p.y > height + 40) continue;
        active += 1;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const flipScale = Math.cos(p.flipPhase);
        ctx.scale(1, Math.abs(flipScale) * 0.85 + 0.15);
        ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.48, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }

      if (active > 0) {
        animId = requestAnimationFrame(frame);
      }
    };

    animId = requestAnimationFrame(frame);

    return () => {
      window.clearTimeout(salvoTimer);
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [palette]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1410] h-full w-full"
    />
  );
};

interface GiftCrateSpec {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  bodyColor: string;
  bodyShade: string;
  lidColor: string;
  ribbon: string;
  ribbonShade: string;
}

const GIFT_CRATES: GiftCrateSpec[] = [
  {
    id: 0,
    x: 68,
    y: 358,
    w: 56,
    h: 40,
    bodyColor: '#3E4F27',
    bodyShade: '#2C391B',
    lidColor: '#485C2D',
    ribbon: '#DC2626',
    ribbonShade: '#991B1B',
  },
  {
    id: 1,
    x: 118,
    y: 374,
    w: 38,
    h: 28,
    bodyColor: '#42532B',
    bodyShade: '#2F3D1E',
    lidColor: '#4D6133',
    ribbon: '#38BDF8',
    ribbonShade: '#0284C7',
  },
  {
    id: 2,
    x: 162,
    y: 368,
    w: 48,
    h: 34,
    bodyColor: '#384723',
    bodyShade: '#273318',
    lidColor: '#43542B',
    ribbon: '#F8FAFC',
    ribbonShade: '#94A3B8',
  },
  {
    id: 3,
    x: 274,
    y: 360,
    w: 58,
    h: 40,
    bodyColor: '#46582B',
    bodyShade: '#32401E',
    lidColor: '#526733',
    ribbon: '#FACC15',
    ribbonShade: '#CA8A04',
  },
];

interface BaubleSpec {
  cx: number;
  cy: number;
  r: number;
  gradId: 'red' | 'gold' | 'blue' | 'purple' | 'green' | 'orange' | 'pink' | 'silver';
  swayClass: string;
}

const TREE_BAUBLES: BaubleSpec[] = [
  { cx: 204, cy: 114, r: 9.5, gradId: 'red', swayClass: 'ornament-sway-1' },
  { cx: 146, cy: 146, r: 9.5, gradId: 'gold', swayClass: 'ornament-sway-2' },
  { cx: 230, cy: 148, r: 9.5, gradId: 'blue', swayClass: 'ornament-sway-3' },
  { cx: 162, cy: 174, r: 9.5, gradId: 'purple', swayClass: 'ornament-sway-4' },
  { cx: 150, cy: 222, r: 10, gradId: 'green', swayClass: 'ornament-sway-5' },
  { cx: 224, cy: 222, r: 10, gradId: 'orange', swayClass: 'ornament-sway-2' },
  { cx: 212, cy: 252, r: 10, gradId: 'pink', swayClass: 'ornament-sway-6' },
  { cx: 88, cy: 294, r: 10.5, gradId: 'silver', swayClass: 'ornament-sway-3' },
  { cx: 148, cy: 300, r: 10, gradId: 'blue', swayClass: 'ornament-sway-1' },
  { cx: 164, cy: 288, r: 10, gradId: 'red', swayClass: 'ornament-sway-4' },
  { cx: 218, cy: 300, r: 10, gradId: 'purple', swayClass: 'ornament-sway-5' },
  { cx: 250, cy: 288, r: 10, gradId: 'gold', swayClass: 'ornament-sway-2' },
  { cx: 104, cy: 348, r: 10, gradId: 'green', swayClass: 'ornament-sway-6' },
  { cx: 186, cy: 348, r: 10, gradId: 'orange', swayClass: 'ornament-sway-3' },
  { cx: 266, cy: 348, r: 10, gradId: 'pink', swayClass: 'ornament-sway-1' },
];

interface DroneOrnamentSpec {
  id: MunitionId;
  x: number;
  y: number;
  w: number;
  h: number;
  rotateDeg: number;
  swayClass: string;
}

const TREE_DRONE_ORNAMENTS: DroneOrnamentSpec[] = [
  // Tier 1 top: Shahed-136
  { id: 'shahed-136', x: 166, y: 92, w: 34, h: 34, rotateDeg: 90, swayClass: 'ornament-sway-2' },
  // Tier 2: Iskander + Bober
  { id: 'iskander', x: 174, y: 122, w: 38, h: 38, rotateDeg: 90, swayClass: 'ornament-sway-4' },
  { id: 'bober', x: 204, y: 160, w: 34, h: 34, rotateDeg: 90, swayClass: 'ornament-sway-1' },
  // Tier 3: Kalibr, Lyutyi, Kh-101, Palyanytsya
  { id: 'kalibr', x: 102, y: 206, w: 38, h: 38, rotateDeg: 90, swayClass: 'ornament-sway-5' },
  { id: 'lyutyi', x: 174, y: 204, w: 36, h: 36, rotateDeg: 90, swayClass: 'ornament-sway-3' },
  { id: 'kh101', x: 244, y: 206, w: 38, h: 38, rotateDeg: 90, swayClass: 'ornament-sway-6' },
  { id: 'palyanytsya', x: 138, y: 242, w: 34, h: 34, rotateDeg: 90, swayClass: 'ornament-sway-2' },
  // Tier 4: Iskander, black Shahed-238, Storm Shadow
  { id: 'sapsan', x: 110, y: 274, w: 38, h: 38, rotateDeg: 90, swayClass: 'ornament-sway-1' },
  { id: 'shahed-238', x: 178, y: 274, w: 38, h: 38, rotateDeg: 90, swayClass: 'ornament-sway-3' },
  { id: 'storm-shadow', x: 272, y: 274, w: 38, h: 38, rotateDeg: 90, swayClass: 'ornament-sway-4' },
  // Tier 5 bottom edge fringes
  { id: 'kalibr', x: 56, y: 336, w: 36, h: 36, rotateDeg: 90, swayClass: 'ornament-sway-5' },
  { id: 'shahed-136', x: 128, y: 334, w: 36, h: 36, rotateDeg: 90, swayClass: 'ornament-sway-2' },
  { id: 'neptune', x: 212, y: 336, w: 38, h: 38, rotateDeg: 90, swayClass: 'ornament-sway-6' },
  { id: 'bober', x: 288, y: 336, w: 34, h: 34, rotateDeg: 90, swayClass: 'ornament-sway-1' },
];

const GARLAND_BULBS: Array<{ cx: number; cy: number; color: string; glow: string; cls: string }> = [
  { cx: 186, cy: 76, color: '#BAE6FD', glow: '#38BDF8', cls: 'tree-bulb-a' },
  { cx: 204, cy: 84, color: '#FDE047', glow: '#FACC15', cls: 'tree-bulb-b' },
  { cx: 218, cy: 74, color: '#FDA4AF', glow: '#FB7185', cls: 'tree-bulb-c' },
  { cx: 158, cy: 112, color: '#A7F3D0', glow: '#34D399', cls: 'tree-bulb-b' },
  { cx: 194, cy: 118, color: '#BAE6FD', glow: '#38BDF8', cls: 'tree-bulb-c' },
  { cx: 234, cy: 110, color: '#FDE047', glow: '#FACC15', cls: 'tree-bulb-a' },
  { cx: 132, cy: 158, color: '#FDA4AF', glow: '#FB7185', cls: 'tree-bulb-c' },
  { cx: 168, cy: 166, color: '#BAE6FD', glow: '#38BDF8', cls: 'tree-bulb-a' },
  { cx: 206, cy: 168, color: '#FDE047', glow: '#FACC15', cls: 'tree-bulb-b' },
  { cx: 252, cy: 158, color: '#A7F3D0', glow: '#34D399', cls: 'tree-bulb-c' },
  { cx: 108, cy: 214, color: '#BAE6FD', glow: '#38BDF8', cls: 'tree-bulb-a' },
  { cx: 146, cy: 228, color: '#FDA4AF', glow: '#FB7185', cls: 'tree-bulb-b' },
  { cx: 190, cy: 234, color: '#A7F3D0', glow: '#34D399', cls: 'tree-bulb-c' },
  { cx: 236, cy: 228, color: '#FDE047', glow: '#FACC15', cls: 'tree-bulb-a' },
  { cx: 274, cy: 212, color: '#BAE6FD', glow: '#38BDF8', cls: 'tree-bulb-b' },
  { cx: 88, cy: 276, color: '#FDE047', glow: '#FACC15', cls: 'tree-bulb-c' },
  { cx: 132, cy: 292, color: '#BAE6FD', glow: '#38BDF8', cls: 'tree-bulb-a' },
  { cx: 186, cy: 300, color: '#FDA4AF', glow: '#FB7185', cls: 'tree-bulb-b' },
  { cx: 242, cy: 294, color: '#A7F3D0', glow: '#34D399', cls: 'tree-bulb-c' },
  { cx: 292, cy: 276, color: '#FDE047', glow: '#FACC15', cls: 'tree-bulb-a' },
];

const POSTCARD_THEMES: WinterPostcardTheme[] = [
  'st_nicholas',
  'new_year',
  'winter_christmas',
];

export const ChristmasTreeStage: React.FC<ChristmasTreeStageProps> = ({
  lang,
  unlocked,
  onUnlockGeran5,
  onAfterClaim,
  compact = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const t = getUiText(lang);
  const geran5 = useMemo(() => getMunitionLocalized('geran-5', lang), [lang]);

  const [winningBox] = useState<number>(() => Math.floor(Math.random() * GIFT_CRATES.length));
  const [openedBoxes, setOpenedBoxes] = useState<number[]>([]);
  const [justWon, setJustWon] = useState(false);
  const [secretPopupOpen, setSecretPopupOpen] = useState(false);
  const [activePostcard, setActivePostcard] = useState<{
    boxId: number;
    theme: WinterPostcardTheme;
  } | null>(null);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [lastDecoyPicked, setLastDecoyPicked] = useState<number | null>(null);
  const [nudgedOrnaments, setNudgedOrnaments] = useState<Record<string, number>>({});

  const isRevealed = unlocked || justWon;

  const postcardThemeByBox = useMemo(() => {
    const decoyIds = GIFT_CRATES.map((c) => c.id).filter((id) => id !== winningBox);
    const map: Record<number, WinterPostcardTheme> = {};
    decoyIds.forEach((id, idx) => {
      map[id] = POSTCARD_THEMES[idx % POSTCARD_THEMES.length];
    });
    return map;
  }, [winningBox]);

  // Bake crisp 3D 3/4 Geran-5 render for the Secret Gift Popup
  const geran5ShowcaseUrl = useMemo(() => {
    try {
      const canvas = bakeMunitionMenu3DCanvas('geran-5');
      if (canvas) return canvas.toDataURL('image/png');
    } catch {
      // Fallback below
    }
    return getMunitionSpriteDataUrl('geran-5');
  }, []);

  const droneSprites = useMemo(() => {
    const map: Partial<Record<MunitionId, string>> = {};
    const ids = new Set<MunitionId>(TREE_DRONE_ORNAMENTS.map((d) => d.id));
    ids.forEach((id) => {
      map[id] = getMunitionSpriteDataUrl(id);
    });
    return map;
  }, []);

  const handleGiftClick = (idx: number) => {
    if (idx === winningBox) {
      if (!openedBoxes.includes(idx)) {
        setOpenedBoxes((prev) => [...prev, idx]);
      }
      if (!isRevealed) {
        setGeran5Unlocked(true);
        setJustWon(true);
        setLastDecoyPicked(null);
        onUnlockGeran5();
      }
      setActivePostcard(null);
      setConfettiBurstKey((k) => k + 1);
      setSecretPopupOpen(true);
      soundFx.playConfettiCelebration();
      return;
    }

    if (!openedBoxes.includes(idx)) {
      setOpenedBoxes((prev) => [...prev, idx]);
    }
    const theme = postcardThemeByBox[idx] ?? 'new_year';
    setLastDecoyPicked(idx);
    setConfettiBurstKey((k) => k + 1);
    setActivePostcard({
      boxId: idx,
      theme,
    });
    soundFx.playWinterPostcardSound(theme);
  };

  const handleOrnamentTap = (key: string) => {
    soundFx.playUiClick('tap');
    setNudgedOrnaments((prev) => ({
      ...prev,
      [key]: (prev[key] ?? 0) + 1,
    }));
  };

  const handleCloseSecretPopup = () => {
    soundFx.playUiClick('confirm');
    setSecretPopupOpen(false);
    if (onAfterClaim) {
      onAfterClaim();
    }
  };

  const sunRays = useMemo(() => {
    const rays: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const cx = 192;
    const cy = 44;
    const count = 16;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const rIn = 18;
      const rOut = i % 2 === 0 ? 44 : 33;
      rays.push({
        x1: cx + Math.cos(angle) * rIn,
        y1: cy + Math.sin(angle) * rIn,
        x2: cx + Math.cos(angle) * rOut,
        y2: cy + Math.sin(angle) * rOut,
      });
    }
    return rays;
  }, []);

  return (
    <>
      <div className="relative flex flex-col items-center w-full select-none">
        <svg
          viewBox="0 0 384 422"
          className={`w-full h-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.68)] ${
            compact ? 'max-w-[400px] xl:max-w-[440px]' : 'max-w-[420px]'
          }`}
          role="img"
          aria-label={t.holidayTreeModalTitle}
        >
          <defs>
            {/* Pine needle crosshatch weave */}
            <pattern id={`${uid}-pine`} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <rect width="10" height="10" fill="#136F34" />
              <path d="M 0 5 L 10 5 M 5 0 L 5 10" stroke="#0B4D22" strokeWidth="1.2" opacity="0.65" />
              <path d="M 0 0 L 10 10" stroke="#1E8B45" strokeWidth="0.7" opacity="0.45" />
            </pattern>

            <radialGradient id={`${uid}-starGlow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#FACC15" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#FACC15" stopOpacity="0" />
            </radialGradient>

            {/* Bauble 3D sphere gradients */}
            <radialGradient id={`${uid}-bauble-red`} cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#FCA5A5" />
              <stop offset="35%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </radialGradient>
            <radialGradient id={`${uid}-bauble-gold`} cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="38%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#854D0E" />
            </radialGradient>
            <radialGradient id={`${uid}-bauble-blue`} cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="38%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#075985" />
            </radialGradient>
            <radialGradient id={`${uid}-bauble-purple`} cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#F3E8FF" />
              <stop offset="38%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#4C1D95" />
            </radialGradient>
            <radialGradient id={`${uid}-bauble-green`} cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#BBF7D0" />
              <stop offset="38%" stopColor="#22C55E" />
              <stop offset="100%" stopColor="#14532D" />
            </radialGradient>
            <radialGradient id={`${uid}-bauble-orange`} cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#FFEDD5" />
              <stop offset="38%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#9A3412" />
            </radialGradient>
            <radialGradient id={`${uid}-bauble-pink`} cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#FCE7F3" />
              <stop offset="38%" stopColor="#EC4899" />
              <stop offset="100%" stopColor="#831843" />
            </radialGradient>
            <radialGradient id={`${uid}-bauble-silver`} cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#475569" />
            </radialGradient>

            <linearGradient id={`${uid}-goldCap`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#CA8A04" />
              <stop offset="50%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#A16207" />
            </linearGradient>

            <radialGradient id={`${uid}-floorShadow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#020617" stopOpacity="0.82" />
              <stop offset="70%" stopColor="#0F172A" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Soft dark snow shadow disc beneath tree & gifts */}
          <ellipse cx="192" cy="396" rx="168" ry="22" fill={`url(#${uid}-floorShadow)`} />

          {/* Tree Trunk */}
          <rect x="176" y="346" width="32" height="50" rx="3" fill="#6D3F1E" stroke="#3E210D" strokeWidth="1.5" />
          <rect x="182" y="348" width="8" height="44" fill="#8A5229" opacity="0.55" />

          {/* 5 Layered Pine Tiers with White Frosted Scallops */}
          {/* Tier 5 (Bottom broadest) */}
          <path d="M192 246 L26 352 Q192 362 358 352 Z" fill={`url(#${uid}-pine)`} stroke="#073818" strokeWidth="2" />
          <path
            d="M26 352 Q44 343 62 352 Q80 343 98 352 Q116 343 134 352 Q152 343 170 352 Q188 343 206 352 Q224 343 242 352 Q260 343 278 352 Q296 343 314 352 Q336 343 358 352"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* Tier 4 */}
          <path d="M192 192 L48 292 Q192 302 336 292 Z" fill={`url(#${uid}-pine)`} stroke="#073818" strokeWidth="2" />
          <path
            d="M48 292 Q66 283 84 292 Q102 283 120 292 Q138 283 156 292 Q174 283 192 292 Q210 283 228 292 Q246 283 264 292 Q282 283 300 292 Q318 283 336 292"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Tier 3 */}
          <path d="M192 142 L74 234 Q192 243 310 234 Z" fill={`url(#${uid}-pine)`} stroke="#073818" strokeWidth="1.9" />
          <path
            d="M74 234 Q90 225 106 234 Q122 225 138 234 Q154 225 170 234 Q186 225 202 234 Q218 225 234 234 Q250 225 266 234 Q288 225 310 234"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Tier 2 */}
          <path d="M192 96 L98 176 Q192 184 286 176 Z" fill={`url(#${uid}-pine)`} stroke="#073818" strokeWidth="1.8" />
          <path
            d="M98 176 Q114 168 130 176 Q146 168 162 176 Q178 168 194 176 Q210 168 226 176 Q242 168 258 176 Q272 168 286 176"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Tier 1 (Top crown) */}
          <path d="M192 52 L126 124 Q192 132 258 124 Z" fill={`url(#${uid}-pine)`} stroke="#073818" strokeWidth="1.7" />
          <path
            d="M126 124 Q142 117 158 124 Q174 117 190 124 Q206 117 222 124 Q240 117 258 124"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Golden Beaded Tinsel Garlands */}
          <path d="M148 106 Q192 124 236 106" fill="none" stroke="#FDE047" strokeWidth="4.6" strokeLinecap="round" strokeDasharray="1 6.5" opacity="0.92" />
          <path d="M118 158 Q192 182 266 158" fill="none" stroke="#FDE047" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 7" opacity="0.92" />
          <path d="M92 214 Q192 244 292 214" fill="none" stroke="#FDE047" strokeWidth="5.2" strokeLinecap="round" strokeDasharray="1 7.2" opacity="0.92" />
          <path d="M68 274 Q192 310 316 274" fill="none" stroke="#FDE047" strokeWidth="5.4" strokeLinecap="round" strokeDasharray="1 7.5" opacity="0.92" />
          <path d="M48 332 Q192 366 336 332" fill="none" stroke="#FDE047" strokeWidth="5.4" strokeLinecap="round" strokeDasharray="1 7.5" opacity="0.9" />

          {/* Dark String Light Wire Arcs */}
          <path d="M168 72 Q204 86 226 70" fill="none" stroke="#0F172A" strokeWidth="1.1" opacity="0.7" />
          <path d="M142 108 Q192 126 244 108" fill="none" stroke="#0F172A" strokeWidth="1.1" opacity="0.7" />
          <path d="M116 154 Q192 178 268 154" fill="none" stroke="#0F172A" strokeWidth="1.1" opacity="0.7" />
          <path d="M90 210 Q192 246 294 210" fill="none" stroke="#0F172A" strokeWidth="1.1" opacity="0.7" />
          <path d="M68 270 Q192 312 314 270" fill="none" stroke="#0F172A" strokeWidth="1.1" opacity="0.7" />

          {/* Glowing Multicolor Bokeh String Bulbs */}
          {GARLAND_BULBS.map((b, i) => (
            <g key={i} className={b.cls}>
              <circle cx={b.cx} cy={b.cy} r={8} fill={b.glow} opacity="0.28" />
              <circle cx={b.cx} cy={b.cy} r={3.1} fill={b.color} />
            </g>
          ))}

          {/* Hanging Swinging Baubles */}
          {TREE_BAUBLES.map((b, idx) => {
            const tapCount = nudgedOrnaments[`b-${idx}`] ?? 0;
            return (
              <g
                key={`b-${idx}`}
                className="cursor-pointer"
                onClick={() => handleOrnamentTap(`b-${idx}`)}
              >
                <g className={`${b.swayClass} ornament-jiggle-boost`}>
                  {/* Golden Cap & Hanging Ring */}
                  <circle cx={b.cx} cy={b.cy - b.r - 5} r="2.2" fill="none" stroke="#FDE047" strokeWidth="1.3" />
                  <rect x={b.cx - 3.2} y={b.cy - b.r - 3.5} width="6.4" height="4.2" rx="1" fill={`url(#${uid}-goldCap)`} />
                  {/* Glossy 3D Sphere */}
                  <circle cx={b.cx} cy={b.cy} r={b.r} fill={`url(#${uid}-bauble-${b.gradId})`} stroke="rgba(0,0,0,0.28)" strokeWidth="0.8" />
                  <ellipse
                    cx={b.cx - b.r * 0.32}
                    cy={b.cy - b.r * 0.34}
                    rx={b.r * 0.24}
                    ry={b.r * 0.14}
                    transform={`rotate(-28 ${b.cx - b.r * 0.32} ${b.cy - b.r * 0.34})`}
                    fill="#FFFFFF"
                    opacity={tapCount % 2 === 1 ? 0.88 : 0.68}
                  />
                </g>
              </g>
            );
          })}

          {/* Hanging Swinging Real Game Drones & Missiles */}
          {TREE_DRONE_ORNAMENTS.map((item, idx) => {
            const sprite = droneSprites[item.id];
            if (!sprite) return null;
            const hookX = item.x + item.w / 2;
            const hookY = item.y;
            return (
              <g
                key={`d-${idx}`}
                className="cursor-pointer"
                onClick={() => handleOrnamentTap(`d-${idx}`)}
              >
                <g className={`${item.swayClass} ornament-jiggle-boost`}>
                  {/* Golden Ornament Cap & Hook Ring */}
                  <circle cx={hookX} cy={hookY - 4} r="2.2" fill="none" stroke="#FDE047" strokeWidth="1.3" />
                  <rect x={hookX - 3} y={hookY - 2} width="6" height="5" rx="1" fill={`url(#${uid}-goldCap)`} />
                  <line x1={hookX} y1={hookY + 3} x2={hookX} y2={hookY + 6} stroke="#FDE047" strokeWidth="1.2" />
                  <g transform={`rotate(${item.rotateDeg} ${hookX} ${item.y + item.h / 2 + 2})`}>
                    <image
                      href={sprite}
                      x={item.x}
                      y={item.y + 2}
                      width={item.w}
                      height={item.h}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  </g>
                </g>
              </g>
            );
          })}

          {/* Golden Starburst Topper */}
          <g className="tree-star-rays">
            <circle cx="192" cy="44" r="34" fill={`url(#${uid}-starGlow)`} />
            {sunRays.map((r, i) => (
              <line
                key={i}
                x1={r.x1}
                y1={r.y1}
                x2={r.x2}
                y2={r.y2}
                stroke="#FDE68A"
                strokeWidth={i % 2 === 0 ? '2' : '1.3'}
                strokeLinecap="round"
                opacity="0.85"
              />
            ))}
          </g>
          <polygon
            points="192,22 197.5,35.5 212,36.5 201,46 204.5,60 192,52 179.5,60 183,46 172,36.5 186.5,35.5"
            fill="#FACC15"
            stroke="#FEF9C3"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />

          {/* 4 Military "БК" Gift Boxes Clustered Directly Under the Tree */}
          {GIFT_CRATES.map((crate) => {
            const isOpened = openedBoxes.includes(crate.id) || (unlocked && crate.id === winningBox);
            const isWinning = crate.id === winningBox && isOpened;
            const isDecoyOpened = isOpened && crate.id !== winningBox;
            const midX = crate.x + crate.w / 2;

            return (
              <g
                key={crate.id}
                role="button"
                tabIndex={0}
                aria-label={isWinning ? geran5.name : t.holidayGiftBoxLabel(crate.id + 1)}
                onClick={() => handleGiftClick(crate.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleGiftClick(crate.id);
                  }
                }}
                className="cursor-pointer group focus:outline-none"
              >
                {/* Glow behind winning opened gift */}
                {isWinning && (
                  <circle cx={midX} cy={crate.y + crate.h / 2} r={34} fill="#FACC15" opacity="0.24" />
                )}

                {/* Crate Body */}
                <rect
                  x={crate.x}
                  y={crate.y + 8}
                  width={crate.w}
                  height={crate.h - 8}
                  rx="2.5"
                  fill={crate.bodyColor}
                  stroke={isWinning ? '#FACC15' : 'rgba(255,255,255,0.2)'}
                  strokeWidth={isWinning ? '1.8' : '1'}
                />
                {/* Subtle shading on right half */}
                <rect x={midX} y={crate.y + 8} width={crate.w / 2} height={crate.h - 8} fill={crate.bodyShade} opacity="0.45" />

                {/* Vertical & Horizontal Ribbon */}
                <rect x={midX - 4.5} y={crate.y + 8} width="9" height={crate.h - 8} fill={crate.ribbon} />
                <rect x={midX} y={crate.y + 8} width="4.5" height={crate.h - 8} fill={crate.ribbonShade} opacity="0.35" />
                <rect x={crate.x} y={crate.y + crate.h * 0.48} width={crate.w} height="6" fill={crate.ribbon} opacity="0.92" />

                {/* Military "БК" Stencil Badge */}
                <rect
                  x={crate.x + 4}
                  y={crate.y + crate.h - 12}
                  width="15"
                  height="9"
                  rx="1.2"
                  fill="rgba(15,23,42,0.58)"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="0.6"
                />
                <text
                  x={crate.x + 11.5}
                  y={crate.y + crate.h - 5.2}
                  textAnchor="middle"
                  fontSize="6.2"
                  fontWeight="700"
                  fill="#E2E8F0"
                  fontFamily="monospace"
                >
                  {t.holidayGiftCrateTag}
                </text>

                {/* Hinged Crate Lid + Bow (Tilts open when clicked) */}
                <g
                  transform={
                    isDecoyOpened || isWinning
                      ? `translate(-4, -10) rotate(-20 ${crate.x} ${crate.y + 8})`
                      : 'translate(0, 0)'
                  }
                  className="transition-transform duration-300"
                >
                  <rect
                    x={crate.x - 2}
                    y={crate.y}
                    width={crate.w + 4}
                    height="9"
                    rx="2"
                    fill={crate.lidColor}
                    stroke={isWinning ? '#FDE047' : 'rgba(255,255,255,0.22)'}
                    strokeWidth={isWinning ? '1.4' : '0.9'}
                  />
                  <rect x={midX - 4.5} y={crate.y} width="9" height="9" fill={crate.ribbon} />
                  {/* Ribbon Bow */}
                  <path
                    d={`M${midX} ${crate.y} C${midX - 9} ${crate.y - 10}, ${midX - 18} ${crate.y - 6}, ${midX - 12} ${crate.y} Z`}
                    fill={crate.ribbon}
                    stroke={crate.ribbonShade}
                    strokeWidth="0.8"
                  />
                  <path
                    d={`M${midX} ${crate.y} C${midX + 9} ${crate.y - 10}, ${midX + 18} ${crate.y - 6}, ${midX + 12} ${crate.y} Z`}
                    fill={crate.ribbon}
                    stroke={crate.ribbonShade}
                    strokeWidth="0.8"
                  />
                  <circle cx={midX} cy={crate.y - 1} r="2.8" fill={crate.ribbon} stroke={crate.ribbonShade} strokeWidth="0.8" />
                </g>

                {/* Checkmark indicator on opened winning crate */}
                {isWinning && (
                  <g transform={`translate(${crate.x + crate.w - 8}, ${crate.y + 12})`}>
                    <circle cx="0" cy="0" r="7" fill="#FACC15" stroke="#0F172A" strokeWidth="1.2" />
                    <path d="M-3 0 L-0.8 2.4 L3.5 -2.2" fill="none" stroke="#111410" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Quiet Single-Line Status Caption Below the Gifts */}
        <div className="mt-1.5 text-center min-h-[22px]">
          {isRevealed ? (
            <button
              type="button"
              onClick={() => {
                soundFx.playConfettiCelebration();
                setSecretPopupOpen(true);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
            >
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>{t.holidayAlreadyUnlockedTitle}</span>
            </button>
          ) : (
            <p className="text-xs text-slate-300/90 drop-shadow-sm">
              {lastDecoyPicked !== null ? t.holidayGiftDecoyMsg : t.holidayOpenGiftHint}
            </p>
          )}
        </div>
      </div>

      {/* Shared Festive Confetti Cannon Overlay for Both Geran-5 & Winter Postcards */}
      {(secretPopupOpen || Boolean(activePostcard)) && confettiBurstKey > 0 && (
        <SecretConfettiBurst
          key={confettiBurstKey}
          variant={activePostcard ? 'winter' : 'gold'}
        />
      )}

      {/* Secret Gift Popup Card ("Ты нашёл секретный подарок!") */}
      {secretPopupOpen && (
        <div
          className="fixed inset-0 z-[1400] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.holidaySecretPopupTitle}
          onClick={handleCloseSecretPopup}
        >
          <div
            className="secret-popup-card relative w-full max-w-md rounded-2xl border border-amber-400/45 bg-gradient-to-b from-[#0E1B2E] via-[#0B1626] to-[#08101C] p-6 shadow-[0_32px_90px_rgba(0,0,0,0.88),0_0_48px_rgba(250,204,21,0.18)] text-center overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ambient radial glow behind the secret drone */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400/15 blur-3xl"
            />

            <button
              type="button"
              onClick={handleCloseSecretPopup}
              aria-label={t.holidaySecretCoolBtn}
              className="absolute right-3.5 top-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10 flex flex-col items-center">
              {/* Top Heading */}
              <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-bold uppercase tracking-wider mb-1.5">
                <Sparkles className="h-4 w-4" />
                <span>{t.holidayTreeMenuTitle}</span>
              </div>
              <h3
                className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-white leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {t.holidaySecretPopupTitle}
              </h3>

              {/* Center Hero Picture of Герань-5 */}
              <div className="relative my-5 flex h-44 w-full items-center justify-center rounded-xl border border-amber-400/25 bg-gradient-to-b from-[#0A1320] to-[#070E18] shadow-inner overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(250,204,21,0.22)_0%,rgba(244,63,94,0.1)_42%,transparent_72%)]"
                />
                {geran5ShowcaseUrl && (
                  <img
                    src={geran5ShowcaseUrl}
                    alt={geran5.name}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="secret-drone-float relative z-10 h-36 w-64 object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.85)] select-none"
                  />
                )}
              </div>

              {/* Name Strictly Below the Picture */}
              <div className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-wider text-amber-300 drop-shadow-[0_2px_10px_rgba(250,204,21,0.25)]">
                {geran5.name}
              </div>

              {/* Clean Unboxed Specs */}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs font-mono-tabular text-sky-300">
                <span>{geran5.realSpeedKmh} {t.kmhShort}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>90 кг</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>-{geran5.damage} HP</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>{t.ammoShort} {geran5.maxAmmo}</span>
              </div>

              <p className="mt-2.5 text-xs text-slate-300 leading-relaxed max-w-sm">
                {t.holidayGiftWinDesc}
              </p>

              {/* Big Close Button: Крутяк! */}
              <button
                type="button"
                onClick={handleCloseSecretPopup}
                className="mt-5 w-full rounded-xl bg-gradient-to-r from-[#FACC15] via-[#EAB308] to-[#D97706] hover:from-[#FDE047] hover:via-[#FACC15] hover:to-[#EAB308] px-6 py-3.5 font-display text-xl font-bold uppercase tracking-wider text-[#111410] shadow-[0_12px_30px_rgba(234,179,8,0.28)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {t.holidaySecretCoolBtn}
              </button>
            </div>
          </div>
        </div>
      )}
      <WinterPostcardModal
        open={Boolean(activePostcard)}
        lang={lang}
        theme={activePostcard?.theme ?? 'new_year'}
        boxId={activePostcard?.boxId ?? 0}
        geran5Found={isRevealed}
        onClose={() => setActivePostcard(null)}
      />
    </>
  );
};
