import { Radar } from 'lucide-react';
import { getUiText, type AppLang } from '../utils/i18n';

interface TacticalLoadingOverlayProps {
  variant: 'boot' | 'map';
  mode?: 'sandbox' | 'ai' | 'frontline';
  lang: AppLang;
  progress: number;
  visible: boolean;
}

export function TacticalLoadingOverlay({
  variant,
  mode = 'sandbox',
  lang,
  progress,
  visible,
}: TacticalLoadingOverlayProps) {
  const t = getUiText(lang);
  const clampedPct = Math.max(0, Math.min(100, Math.round(progress)));

  const title =
    variant === 'boot'
      ? t.appName
      : mode === 'ai'
        ? t.loadingMapAiTitle
        : mode === 'frontline'
          ? t.loadingMapFrontlineTitle
          : t.loadingMapSandboxTitle;

  const stageLabel =
    clampedPct >= 96
      ? t.loadingStageReady
      : variant === 'boot'
        ? clampedPct < 45
          ? t.loadingBootSub
          : clampedPct < 80
            ? t.loadingStageTiles
            : t.loadingStageModels
        : clampedPct < 38
          ? t.loadingStageTiles
          : clampedPct < 78
            ? t.loadingStageModels
            : t.loadingStageSystems;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={title}
      className={`fixed inset-0 z-[90] flex flex-col items-center justify-center px-5 transition-opacity duration-300 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      } ${
        variant === 'boot'
          ? 'bg-[#070B12]'
          : 'bg-[#070B12]/88 backdrop-blur-md'
      }`}
    >
      {/* Subtle tactical radar glow backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.11) 0%, rgba(234, 179, 8, 0.05) 28%, rgba(7, 11, 18, 0.96) 70%)',
        }}
      />

      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-white/12 bg-[#0D1522]/95 px-6 py-6 shadow-[0_28px_80px_rgba(0,0,0,0.85)]">
        <div className="flex items-center gap-3.5">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#FACC15]/35 bg-[#121E30] shadow-inner">
            <Radar className="h-6 w-6 text-[#FACC15] animate-pulse" />
            <span
              aria-hidden="true"
              className="absolute inset-1 rounded-lg border border-sky-400/25 animate-ping"
              style={{ animationDuration: '2.1s' }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide text-white truncate">
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 truncate">{stageLabel}</p>
          </div>
        </div>

        {/* Smooth Tactical Progress Bar */}
        <div className="mt-5">
          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-300 mb-1.5">
            <span className="uppercase tracking-wider text-slate-400">
              {clampedPct >= 96 ? 'OK' : 'SYNC'}
            </span>
            <span className="font-bold text-[#FACC15]">{clampedPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#172234] border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#FACC15] to-[#F59E0B] transition-[width] duration-150 ease-out"
              style={{ width: `${clampedPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
