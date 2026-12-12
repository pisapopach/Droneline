import React, { useEffect, useId, useRef, useState } from 'react';
import { soundFx } from '../utils/soundFx';

export type GarlandLightMode = 'twinkle' | 'wave';

const BULB_PALETTE = [
  { glass: '#FB7185', core: '#FFE4E6', glow: 'rgba(251, 113, 133, 0.72)' }, // Ruby crimson
  { glass: '#FACC15', core: '#FEF9C3', glow: 'rgba(250, 204, 21, 0.76)' },  // Warm gold
  { glass: '#34D399', core: '#D1FAE5', glow: 'rgba(52, 211, 153, 0.72)' },  // Emerald pine
  { glass: '#38BDF8', core: '#E0F2FE', glow: 'rgba(56, 189, 248, 0.75)' },  // Ice blue
  { glass: '#FB923C', core: '#FFEDD5', glow: 'rgba(251, 146, 60, 0.72)' },  // Tangerine amber
];

/**
 * Northern aurora borealis + gentle winter snowbank horizon behind the menu.
 */
export const ChristmasAuroraSky: React.FC = () => (
  <>
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 h-[55vh] overflow-hidden opacity-60"
    >
      <div
        className="festive-aurora-ribbon absolute -top-24 left-[8%] h-72 w-[78vw] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(ellipse at 35% 50%, rgba(16, 185, 129, 0.24) 0%, rgba(56, 189, 248, 0.14) 42%, rgba(250, 204, 21, 0.08) 70%, transparent 100%)',
        }}
      />
      <div
        className="festive-aurora-ribbon-alt absolute -top-16 right-[5%] h-64 w-[60vw] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(ellipse at 60% 45%, rgba(250, 204, 21, 0.16) 0%, rgba(244, 63, 94, 0.08) 45%, rgba(16, 185, 129, 0.12) 75%, transparent 100%)',
        }}
      />
    </div>

    {/* Soft snowy ridge anchoring the bottom horizon */}
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 140"
      preserveAspectRatio="none"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[4] h-16 sm:h-24 w-full opacity-80"
    >
      <defs>
        <linearGradient id="snowRidgeBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="snowRidgeFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.14" />
          <stop offset="55%" stopColor="#94A3B8" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#090D12" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      <path
        d="M0 78 Q 220 26 490 68 T 990 48 T 1440 72 L 1440 140 L 0 140 Z"
        fill="url(#snowRidgeBack)"
      />
      <path
        d="M0 98 Q 310 58 640 92 T 1210 66 Q 1340 60 1440 84 L 1440 140 L 0 140 Z"
        fill="url(#snowRidgeFront)"
      />
    </svg>
  </>
);

interface TopMusicalGarlandProps {
  mode: GarlandLightMode;
  hintTitle: string;
}

/**
 * Draped top pine & interactive glowing Christmas garland bar.
 * Bulbs stop safely left of top-right sound/language controls so nothing collides.
 */
export const TopMusicalGarland: React.FC<TopMusicalGarlandProps> = ({ mode, hintTitle }) => {
  const [poppedIdx, setPoppedIdx] = useState<number | null>(null);
  const popTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (popTimerRef.current !== null) {
        window.clearTimeout(popTimerRef.current);
      }
    };
  }, []);

  const handlePluckBulb = (idx: number) => {
    soundFx.playHolidayBulbChime(idx);
    setPoppedIdx(idx);
    if (popTimerRef.current !== null) {
      window.clearTimeout(popTimerRef.current);
    }
    popTimerRef.current = window.setTimeout(() => {
      setPoppedIdx(null);
      popTimerRef.current = null;
    }, 420);
  };

  // 12 bulbs: 7 visible on compact mobile, all 12 on tablet/desktop
  const bulbDrops = [15, 22, 26, 23, 16, 20, 25, 22, 16, 21, 26, 17];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[18] h-14 overflow-visible">
      {/* Subtle full-width draped pine & wire silhouette behind top controls */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 56"
        preserveAspectRatio="none"
        className="h-12 w-full opacity-95"
      >
        <defs>
          <linearGradient id="topGarlandPine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#14532D" />
            <stop offset="60%" stopColor="#0F3F23" />
            <stop offset="100%" stopColor="#082414" />
          </linearGradient>
        </defs>
        {/* Evergreen draped fringe */}
        <path
          d="M0 0 L1200 0 L1200 12 Q1110 28 1020 13 Q930 29 840 12 Q750 28 660 12 Q570 29 480 12 Q390 28 300 13 Q210 29 120 12 Q60 24 0 13 Z"
          fill="url(#topGarlandPine)"
          fillOpacity="0.88"
        />
        {/* Twisted dark-emerald cord */}
        <path
          d="M0 10 Q110 30 220 12 Q330 30 440 12 Q550 30 660 12 Q770 30 880 12 Q990 30 1100 12 Q1150 22 1200 11"
          fill="none"
          stroke="#1E293B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M0 10 Q110 30 220 12 Q330 30 440 12 Q550 30 660 12 Q770 30 880 12 Q990 30 1100 12 Q1150 22 1200 11"
          fill="none"
          stroke="#FACC15"
          strokeWidth="0.7"
          strokeOpacity="0.45"
          strokeDasharray="6 10"
        />
      </svg>

      {/* Interactive clickable bulb buttons, cleanly cleared of top-right Sound/Language controls */}
      <div className="pointer-events-none absolute top-0 left-2 right-[188px] sm:left-4 sm:right-[210px] flex items-start justify-between">
        {bulbDrops.map((dropPx, idx) => {
          const palette = BULB_PALETTE[idx % BULB_PALETTE.length];
          const isPopped = poppedIdx === idx;
          const hiddenOnMobile = idx >= 7 ? 'hidden md:flex' : 'flex';
          const animStyle: React.CSSProperties =
            mode === 'wave'
              ? {
                  animation: `festiveBulbWave 1.6s ease-in-out ${(idx * 0.14).toFixed(2)}s infinite`,
                }
              : {
                  animation: `festiveBulbTwinkle ${(1.8 + (idx % 3) * 0.55).toFixed(2)}s ease-in-out ${((idx % 4) * 0.38).toFixed(2)}s infinite`,
                };

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handlePluckBulb(idx)}
              title={hintTitle}
              aria-label={hintTitle}
              style={{ marginTop: `${Math.max(4, dropPx - 10)}px` }}
              className={`${hiddenOnMobile} pointer-events-auto group relative h-9 w-8 items-start justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] rounded-full`}
            >
              <span
                className="relative flex flex-col items-center transition-transform duration-150 group-hover:scale-125 group-active:scale-95"
                style={isPopped ? { transform: 'scale(1.36)' } : animStyle}
              >
                {/* Brass socket */}
                <span className="h-1.5 w-2 rounded-t-[2px] bg-gradient-to-b from-[#FDE68A] to-[#B45309]" />
                {/* Teardrop glowing bulb */}
                <span
                  className="relative h-4 w-3 rounded-b-full rounded-t-[4px] border border-white/35"
                  style={{
                    background: `radial-gradient(circle at 38% 35%, ${palette.core} 0%, ${palette.glass} 70%)`,
                    boxShadow: isPopped
                      ? `0 0 18px ${palette.glow}, 0 0 28px #FFFFFF`
                      : `0 0 11px ${palette.glow}`,
                  }}
                >
                  <span className="absolute top-[2px] left-[2px] h-1.5 w-1 rounded-full bg-white/75" />
                </span>
              </span>
              {isPopped && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2 h-6 w-6 rounded-full border border-white/80 animate-ping"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface SantaSleighFlybyProps {
  ariaLabel: string;
  onSantaClick: () => void;
}

/**
 * Playful animated Santa tactical sleigh + festive drone escort gliding across the winter sky.
 */
export const SantaSleighFlyby: React.FC<SantaSleighFlybyProps> = ({ ariaLabel, onSantaClick }) => {
  const [sparked, setSparked] = useState(false);

  const handleClick = () => {
    soundFx.playSantaSleighChime();
    setSparked(true);
    window.setTimeout(() => setSparked(false), 750);
    onSantaClick();
  };

  return (
    <div
      aria-hidden="false"
      className="pointer-events-none fixed inset-x-0 top-10 sm:top-12 z-[12] h-20 overflow-hidden"
    >
      <div className="santa-sleigh-cruise pointer-events-none absolute top-2 left-0">
        <button
          type="button"
          onClick={handleClick}
          aria-label={ariaLabel}
          title={ariaLabel}
          className="pointer-events-auto group relative flex items-center cursor-pointer rounded-full px-2 py-1 transition-transform duration-200 hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
        >
          <svg
            viewBox="0 0 220 56"
            className="h-11 w-[176px] sm:h-12 sm:w-[210px] drop-shadow-[0_4px_14px_rgba(250,204,21,0.32)]"
            fill="none"
          >
            {/* Golden magic stardust trail */}
            <path
              d="M6 42 Q 36 39 64 41"
              stroke="#FDE047"
              strokeWidth="1.5"
              strokeOpacity="0.45"
              strokeDasharray="3 4"
            />
            <circle cx="14" cy="39" r="1.5" fill="#FEF08A" fillOpacity="0.8" />
            <circle cx="28" cy="44" r="1.2" fill="#BAE6FD" fillOpacity="0.75" />
            <circle cx="44" cy="37" r="1.6" fill="#FDE047" fillOpacity="0.85" />

            {/* Reins */}
            <path
              d="M96 30 Q 126 33 158 29"
              stroke="#FBBF24"
              strokeWidth="1"
              strokeOpacity="0.75"
            />
            <path
              d="M96 33 Q 145 36 184 26"
              stroke="#FDE047"
              strokeWidth="0.9"
              strokeOpacity="0.65"
            />

            {/* Crimson & Gold Sleigh */}
            <path
              d="M52 44 L98 44 Q107 44 110 38"
              stroke="#FACC15"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path d="M62 44 L64 38 M88 44 L89 38" stroke="#F59E0B" strokeWidth="1.8" />
            <path
              d="M58 28 L66 38 L94 38 Q103 38 104 28 Q94 31 85 28 L60 28 Z"
              fill="#DC2626"
              stroke="#FDE047"
              strokeWidth="1.2"
            />
            {/* Gift sack */}
            <circle cx="67" cy="24" r="6" fill="#15803D" stroke="#FACC15" strokeWidth="1" />
            <rect x="64" y="16" width="5" height="4" rx="1" fill="#FACC15" />

            {/* Santa silhouette & hat */}
            <circle cx="81" cy="23" r="4.5" fill="#F8FAFC" />
            <path d="M77 20 L82 12 L88 19 Z" fill="#EF4444" />
            <circle cx="88" cy="18" r="1.6" fill="#FFFFFF" />
            {/* Sleigh front lantern */}
            <circle cx="104" cy="27" r="2.2" fill="#FEF08A" />

            {/* Reindeer 1 */}
            <g transform="translate(132, 22)">
              <ellipse cx="10" cy="11" rx="7" ry="4" fill="#92400E" />
              <path d="M15 9 L19 3 L23 4 L21 7 Z" fill="#B45309" />
              <path d="M18 3 L16 -2 M18 3 L21 -1" stroke="#FDE68A" strokeWidth="1.1" strokeLinecap="round" />
              <path d="M6 14 L3 20 M14 14 L18 19" stroke="#78350F" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="23" cy="4.5" r="1.5" fill="#FB7185" />
            </g>

            {/* Lead Festive Scout Mini-Drone with twinkling nav lights */}
            <g transform="translate(178, 18)">
              <path d="M0 7 L14 3 L24 7 L14 11 Z" fill="#CBD5E1" stroke="#FACC15" strokeWidth="0.9" />
              <circle cx="4" cy="7" r="1.8" fill="#34D399" />
              <circle cx="24" cy="7" r="2" fill="#EF4444" />
              {/* Tiny red Santa cap on drone */}
              <path d="M10 4 L15 -1 L18 4 Z" fill="#EF4444" />
              <circle cx="18" cy="3.8" r="1.1" fill="#FFFFFF" />
            </g>
          </svg>

          {sparked && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border border-[#FDE047]/80 bg-[#FACC15]/15 animate-ping"
            />
          )}
        </button>
      </div>
    </div>
  );
};

interface HeroCardChristmasGarlandProps {
  mode: GarlandLightMode;
}

/**
 * Draped pine swag, frosted icicles, holly berries, and hanging ornaments
 * along the upper edge of the main menu card.
 */
export const HeroCardChristmasGarland: React.FC<HeroCardChristmasGarlandProps> = ({ mode }) => {
  const uid = useId().replace(/:/g, '');
  const cardBulbs = [
    { x: 44, y: 20, c: '#FB7185', glow: '#F43F5E' },
    { x: 108, y: 26, c: '#FACC15', glow: '#EAB308' },
    { x: 176, y: 21, c: '#38BDF8', glow: '#0EA5E9' },
    { x: 248, y: 25, c: '#34D399', glow: '#10B981' },
    { x: 320, y: 27, c: '#FB923C', glow: '#F97316' },
    { x: 394, y: 22, c: '#FB7185', glow: '#F43F5E' },
    { x: 468, y: 26, c: '#FACC15', glow: '#EAB308' },
    { x: 540, y: 20, c: '#38BDF8', glow: '#0EA5E9' },
    { x: 604, y: 25, c: '#34D399', glow: '#10B981' },
  ];

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-20 overflow-visible">
      <svg viewBox="0 0 640 58" preserveAspectRatio="none" className="h-12 sm:h-14 w-full">
        <defs>
          <linearGradient id={`pineSwag_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#166534" />
            <stop offset="55%" stopColor="#14532D" />
            <stop offset="100%" stopColor="#052E16" />
          </linearGradient>
          <linearGradient id={`snowCap_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.45" />
          </linearGradient>
          <radialGradient id={`ornRed_${uid}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FDA4AF" />
            <stop offset="48%" stopColor="#E11D48" />
            <stop offset="100%" stopColor="#881337" />
          </radialGradient>
          <radialGradient id={`ornGold_${uid}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="50%" stopColor="#EAB308" />
            <stop offset="100%" stopColor="#854D0E" />
          </radialGradient>
        </defs>

        {/* Draped pine boughs */}
        <path
          d="M-6 0 L646 0 L646 18 Q585 32 520 15 Q445 34 370 15 Q295 34 220 14 Q145 33 75 16 Q32 27 -6 16 Z"
          fill={`url(#pineSwag_${uid})`}
          fillOpacity="0.95"
        />

        {/* Light snow-cap dusting on corner arcs & crystal icicles */}
        <path
          d="M0 0 L132 0 Q94 9 54 6 Q24 12 0 7 Z M508 0 L640 0 L640 8 Q604 12 574 6 Q542 9 508 0 Z"
          fill={`url(#snowCap_${uid})`}
        />
        <path
          d="M28 8 L31 24 L34 8 M54 7 L56 19 L58 7 M590 7 L593 23 L596 7 M615 8 L617 18 L619 8"
          fill="#E0F2FE"
          fillOpacity="0.55"
        />

        {/* Golden garland wire */}
        <path
          d="M0 11 Q80 30 165 14 Q250 32 325 14 Q400 32 480 14 Q560 30 640 12"
          fill="none"
          stroke="#FACC15"
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />

        {/* Holly berry clusters */}
        {[82, 224, 372, 518].map((hx) => (
          <g key={hx} transform={`translate(${hx}, 12)`}>
            <circle cx="-3" cy="2" r="2.7" fill="#EF4444" />
            <circle cx="3" cy="1.5" r="2.6" fill="#DC2626" />
            <circle cx="0" cy="-2" r="2.5" fill="#F87171" />
          </g>
        ))}

        {/* Two gentle swaying corner ornaments */}
        <g className="ornament-sway-1">
          <line x1="20" y1="12" x2="20" y2="27" stroke="#FDE68A" strokeWidth="1.1" />
          <rect x="17" y="26" width="6" height="3" rx="1" fill="#FACC15" />
          <circle cx="20" cy="36" r="8" fill={`url(#ornRed_${uid})`} />
          <circle cx="17.5" cy="33.5" r="2.2" fill="#FFFFFF" fillOpacity="0.5" />
        </g>
        <g className="ornament-sway-2">
          <line x1="620" y1="12" x2="620" y2="26" stroke="#FDE68A" strokeWidth="1.1" />
          <rect x="617" y="25" width="6" height="3" rx="1" fill="#FACC15" />
          <circle cx="620" cy="35" r="7.5" fill={`url(#ornGold_${uid})`} />
          <circle cx="617.5" cy="32.5" r="2" fill="#FFFFFF" fillOpacity="0.55" />
        </g>

        {/* Glowing LED holiday bulbs */}
        {cardBulbs.map((b, i) => (
          <g
            key={b.x}
            style={{
              transformOrigin: `${b.x}px ${b.y}px`,
              animation:
                mode === 'wave'
                  ? `festiveBulbWave 1.55s ease-in-out ${(i * 0.16).toFixed(2)}s infinite`
                  : `festiveBulbTwinkle ${(1.9 + (i % 3) * 0.5).toFixed(2)}s ease-in-out ${((i % 4) * 0.42).toFixed(2)}s infinite`,
            }}
          >
            <circle cx={b.x} cy={b.y} r="7.5" fill={b.glow} fillOpacity="0.28" />
            <circle cx={b.x} cy={b.y} r="3.4" fill={b.c} />
            <circle cx={b.x - 1} cy={b.y - 1} r="1.2" fill="#FFFFFF" fillOpacity="0.9" />
          </g>
        ))}
      </svg>
    </div>
  );
};

/**
 * Clean snowy & pine trim for sub-menu headers (Modes & Leaders).
 */
export const SubmenuChristmasTrim: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none relative h-1.5 w-full overflow-hidden">
    <div
      className="h-full w-full"
      style={{
        background:
          'linear-gradient(90deg, #15803D 0%, #FACC15 24%, #DC2626 50%, #38BDF8 76%, #15803D 100%)',
        opacity: 0.72,
      }}
    />
  </div>
);

/**
 * Ultra-slim festive winter & garland hairline trim for the in-game HUD top bars.
 */
export const HudWinterGarlandBar: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] z-20 overflow-hidden"
  >
    <div
      className="h-full w-full"
      style={{
        background:
          'linear-gradient(90deg, #10B981 0%, #FACC15 18%, #FB7185 36%, #38BDF8 54%, #34D399 72%, #FACC15 88%, #38BDF8 100%)',
        opacity: 0.85,
      }}
    />
  </div>
);

/**
 * Festive evergreen sprig & crimson holly berries perched on menu button corners.
 */
export const ButtonHollySprig: React.FC<{ variant?: 'gold' | 'pine' | 'frost' }> = ({
  variant = 'gold',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 42 28"
    className="pointer-events-none h-6 w-9 shrink-0 opacity-95"
    fill="none"
  >
    {/* Pine needles */}
    <path
      d="M6 16 Q16 5 29 7 Q22 14 27 21 Q16 17 6 16 Z"
      fill={variant === 'frost' ? '#0284C7' : '#15803D'}
      stroke={variant === 'gold' ? '#14532D' : variant === 'frost' ? '#BAE6FD' : '#34D399'}
      strokeWidth="0.9"
    />
    <path
      d="M15 20 Q23 11 36 14 Q29 19 32 25 Q22 21 15 20 Z"
      fill={variant === 'frost' ? '#0369A1' : '#166534'}
    />
    {/* Three holly berries */}
    <circle cx="13" cy="14" r="3" fill={variant === 'frost' ? '#E0F2FE' : '#EF4444'} />
    <circle cx="17.5" cy="17.5" r="2.8" fill={variant === 'frost' ? '#7DD3FC' : '#DC2626'} />
    <circle cx="11.5" cy="18.5" r="2.5" fill={variant === 'frost' ? '#FFFFFF' : '#F87171'} />
    <circle cx="12.2" cy="13" r="0.9" fill="#FFFFFF" fillOpacity="0.85" />
  </svg>
);

/**
 * Lightweight menu confetti burst triggered on demand via the "Хлопушка" button.
 */
export const MenuHolidayConfettiCanvas: React.FC<{ burstTick: number }> = ({ burstTick }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (burstTick <= 0) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const colors = ['#FACC15', '#FB7185', '#34D399', '#38BDF8', '#FFFFFF', '#FB923C'];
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

    const pieces = Array.from({ length: 120 }, () => {
      const fromLeft = Math.random() < 0.5;
      const originX = fromLeft ? width * 0.25 : width * 0.75;
      const originY = height * 0.55;
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const speed = 290 + Math.random() * 540;
      return {
        x: originX + (Math.random() - 0.5) * 32,
        y: originY + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        rotV: (Math.random() - 0.5) * 10,
        alpha: 1,
        gravity: 480 + Math.random() * 210,
      };
    });

    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.045, Math.max(0.001, (now - last) / 1000));
      last = now;
      ctx.clearRect(0, 0, width, height);

      let alive = 0;
      for (const p of pieces) {
        p.vx *= Math.pow(0.988, dt * 60);
        p.vy = p.vy * Math.pow(0.988, dt * 60) + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.rotV * dt;
        if (p.y > height * 0.76) {
          p.alpha = Math.max(0, p.alpha - dt * 1.35);
        }
        if (p.alpha <= 0.01 || p.y > height + 30) continue;
        alive += 1;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (alive > 0) {
        rafId = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [burstTick]);

  if (burstTick <= 0) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1405] h-full w-full"
    />
  );
};
