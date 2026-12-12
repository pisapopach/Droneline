import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import stNicholasArt from '../assets/images/postcard_st_nicholas_1796804756367.jpg';
import newYearArt from '../assets/images/postcard_new_year_1796804757128.jpg';
import winterChristmasArt from '../assets/images/postcard_winter_christmas_1796804757309.jpg';
import { AppLang, getUiText } from '../utils/i18n';
import { soundFx } from '../utils/soundFx';

export type WinterPostcardTheme = 'st_nicholas' | 'new_year' | 'winter_christmas';

interface WinterPostcardModalProps {
  open: boolean;
  lang: AppLang;
  theme: WinterPostcardTheme;
  boxId: number;
  geran5Found: boolean;
  onClose: () => void;
}

const POSTCARD_ART_SRC: Record<WinterPostcardTheme, string> = {
  st_nicholas: stNicholasArt,
  new_year: newYearArt,
  winter_christmas: winterChristmasArt,
};

const POSTCARD_STYLE: Record<
  WinterPostcardTheme,
  {
    inkHex: string;
    accentClass: string;
    stampColor: string;
    stampTint: string;
    dividerColor: string;
    fallbackBg: string;
    buttonClass: string;
  }
> = {
  st_nicholas: {
    inkHex: '#1D3566',
    accentClass: 'text-[#1D3566]',
    stampColor: '#23427D',
    stampTint: '#EDF3FC',
    dividerColor: 'rgba(29, 53, 102, 0.18)',
    fallbackBg: 'from-[#102042] via-[#1B3466] to-[#264682]',
    buttonClass:
      'bg-[#1D3566] hover:bg-[#162950] text-[#FCF8EE] shadow-[0_6px_18px_rgba(29,53,102,0.24)]',
  },
  new_year: {
    inkHex: '#184A32',
    accentClass: 'text-[#184A32]',
    stampColor: '#1E5B3D',
    stampTint: '#EEF7F1',
    dividerColor: 'rgba(24, 74, 50, 0.18)',
    fallbackBg: 'from-[#0D2421] via-[#153B34] to-[#1D4E45]',
    buttonClass:
      'bg-[#184A32] hover:bg-[#123826] text-[#FCF8EE] shadow-[0_6px_18px_rgba(24,74,50,0.24)]',
  },
  winter_christmas: {
    inkHex: '#7F1D2B',
    accentClass: 'text-[#7F1D2B]',
    stampColor: '#8B2232',
    stampTint: '#FDF1F3',
    dividerColor: 'rgba(127, 29, 43, 0.18)',
    fallbackBg: 'from-[#1D1B30] via-[#2B2947] to-[#41395E]',
    buttonClass:
      'bg-[#7F1D2B] hover:bg-[#661621] text-[#FCF8EE] shadow-[0_6px_18px_rgba(127,29,43,0.24)]',
  },
};

export const WinterPostcardModal: React.FC<WinterPostcardModalProps> = ({
  open,
  lang,
  theme,
  boxId,
  geran5Found,
  onClose,
}) => {
  const t = getUiText(lang);
  const card = t.holidayPostcards[theme];
  const palette = POSTCARD_STYLE[theme];
  const artSrc = POSTCARD_ART_SRC[theme];
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [theme, boxId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundFx.playUiClick('back');
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleDismiss = () => {
    soundFx.playUiClick('confirm');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-black/78 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={card.title}
      onClick={handleDismiss}
    >
      {/* Tactile Printed Archival Holiday Postcard */}
      <div
        className="secret-popup-card relative w-full max-w-[490px] bg-[#F6EFE0] text-[#1F2421] shadow-[0_34px_84px_rgba(0,0,0,0.85),0_2px_6px_rgba(0,0,0,0.35)] border border-[#D8C8A6] rounded-[4px] p-3.5 sm:p-4 select-none"
        style={{
          backgroundImage:
            'radial-gradient(rgba(120,90,45,0.045) 1px, transparent 0), radial-gradient(rgba(90,65,30,0.03) 1px, transparent 0)',
          backgroundSize: '18px 18px, 11px 11px',
          backgroundPosition: '0 0, 6px 5px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Inner Embossed Gold-Sepia Postcard Hairline */}
        <div className="border border-[#C9B387]/65 rounded-[2px] p-2.5 sm:p-3.5 bg-[#FAF4E8]/80">
          {/* Close button tucked discreetly on top-right corner of mat */}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={t.holidayPostcardCloseBtn}
            className="absolute right-5 top-5 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-[#1F2421]/65 hover:bg-[#1F2421]/85 text-[#FAF4E8] shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Framed Vintage Gouache Painting (Cropped past baked paper edge into clean archival print frame) */}
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] border border-[#C6B185] bg-[#161B26] shadow-[inset_0_1px_4px_rgba(0,0,0,0.22)]">
            {!imgFailed ? (
              <img
                src={artSrc}
                alt={card.title}
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover object-center scale-[1.07]"
              />
            ) : (
              <div
                className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-b ${palette.fallbackBg} p-6 text-center text-[#FAF4E8]`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-10 w-10 mb-2 opacity-90"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path
                    d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07L19.07 4.93"
                    strokeLinecap="round"
                  />
                </svg>
                <span
                  className="text-lg font-semibold"
                  style={{ fontFamily: "Georgia, 'Palatino Linotype', 'Book Antiqua', serif" }}
                >
                  {card.label}
                </span>
              </div>
            )}
            {/* Subtle warm vintage print vignette */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 shadow-[inset_0_0_24px_rgba(24,18,10,0.22)]"
            />
          </div>

          {/* Stationery Message Body */}
          <div className="relative pt-4 pb-1 px-1 sm:px-1.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium tracking-wide text-[#6A6355]">
                  <span>{t.holidayPostcardKicker(boxId + 1)}</span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-semibold ${palette.accentClass}`}>{card.label}</span>
                </div>

                <h3
                  className={`mt-1.5 text-xl sm:text-[25px] font-bold leading-[1.18] ${palette.accentClass}`}
                  style={{
                    fontFamily: "Georgia, 'Palatino Linotype', 'Book Antiqua', serif",
                    textWrap: 'balance',
                  }}
                >
                  {card.title}
                </h3>
              </div>

              {/* Real Postage Stamp + Wavy Postal Cancellation Mark */}
              <div className="relative shrink-0 flex items-center pt-0.5" aria-hidden="true">
                {/* Circular Ink Postmark overlapping stamp edge */}
                <svg
                  viewBox="0 0 68 38"
                  className="pointer-events-none -mr-4 h-9 w-14 opacity-45"
                  fill="none"
                  stroke={palette.inkHex}
                >
                  <circle cx="20" cy="19" r="14" strokeWidth="1.1" />
                  <circle cx="20" cy="19" r="10.5" strokeWidth="0.7" strokeDasharray="2 2" />
                  <path d="M35 12 Q42 9 49 12 T63 12" strokeWidth="1" />
                  <path d="M35 19 Q42 16 49 19 T63 19" strokeWidth="1" />
                  <path d="M35 26 Q42 23 49 26 T63 26" strokeWidth="1" />
                </svg>

                {/* Perforated Vintage Postage Stamp */}
                <div
                  className="relative flex flex-col items-center justify-center w-11 h-[52px] border border-dashed px-1 py-1 shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                  style={{
                    borderColor: palette.stampColor,
                    backgroundColor: palette.stampTint,
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-4 h-4"
                    fill="none"
                    stroke={palette.stampColor}
                    strokeWidth="1.6"
                  >
                    <path
                      d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07L19.07 4.93"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span
                    className="mt-1 font-mono-tabular text-[9px] font-bold tracking-tight"
                    style={{ color: palette.stampColor }}
                  >
                    {card.stampCode}
                  </span>
                </div>
              </div>
            </div>

            <div
              className="my-3.5 h-px w-full"
              style={{ backgroundColor: palette.dividerColor }}
            />

            <p
              className="text-[15.5px] sm:text-base leading-[1.6] text-[#2D2A24]"
              style={{ fontFamily: "Georgia, 'Palatino Linotype', 'Book Antiqua', serif" }}
            >
              {card.wish}
            </p>

            <p
              className="mt-3 text-[13px] italic text-[#5F584A] text-right"
              style={{ fontFamily: "Georgia, 'Palatino Linotype', 'Book Antiqua', serif" }}
            >
              — {card.signoff}
            </p>

            <button
              type="button"
              onClick={handleDismiss}
              className={`mt-4 w-full rounded-[3px] px-5 py-2.5 text-sm font-semibold tracking-wide transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1F2421] ${palette.buttonClass}`}
            >
              {geran5Found ? t.holidayPostcardCloseBtn : t.holidayPostcardContinueBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
