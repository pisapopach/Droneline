import React from 'react';
import { Gift, X } from 'lucide-react';
import { AppLang, getUiText } from '../utils/i18n';
import { soundFx } from '../utils/soundFx';
import { ChristmasTreeStage } from './ChristmasTreeStage';

interface ChristmasTreeModalProps {
  open: boolean;
  lang: AppLang;
  unlocked: boolean;
  onUnlockGeran5: () => void;
  onClose: () => void;
}

export const ChristmasTreeModal: React.FC<ChristmasTreeModalProps> = ({
  open,
  lang,
  unlocked,
  onUnlockGeran5,
  onClose,
}) => {
  const t = getUiText(lang);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t.holidayTreeModalTitle}
    >
      <div className="relative w-full max-w-2xl rounded-2xl border border-emerald-400/25 bg-gradient-to-b from-[#081322] via-[#0B192C] to-[#0E1F34] shadow-[0_32px_90px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="relative z-10 flex items-center justify-between gap-4 border-b border-white/10 bg-[#07101C]/80 px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 shrink-0">
              <Gift className="h-5 w-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide text-white truncate">
                {t.holidayTreeModalTitle}
              </h2>
              <p className="text-xs text-slate-300 truncate">{t.holidayTreeModalSub}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playUiClick('back');
              onClose();
            }}
            aria-label={t.exitTrackBtn}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/5 hover:bg-white/12 text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative z-10 px-4 pt-3 pb-5 sm:px-6 sm:pb-6">
          <ChristmasTreeStage
            lang={lang}
            unlocked={unlocked}
            onUnlockGeran5={onUnlockGeran5}
            onAfterClaim={onClose}
          />
        </div>
      </div>
    </div>
  );
};
