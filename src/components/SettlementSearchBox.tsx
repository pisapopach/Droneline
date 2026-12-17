import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import type { AppLang } from '../utils/i18n';
import {
  getLocalSettlementSuggestions,
  mergeSettlementResults,
  searchSettlementsRemote,
  stripSettlementKindPrefix,
  type SettlementCountryFilter,
  type SettlementSearchResult,
} from '../utils/settlementSearch';
import { soundFx } from '../utils/soundFx';

interface SettlementSearchBoxProps {
  lang: AppLang;
  variant: 'desktop' | 'mobile';
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  onSelect: (item: SettlementSearchResult) => void;
}

const COUNTRY_TABS: Array<{ id: SettlementCountryFilter; ru: string; uk: string; en: string }> = [
  { id: 'all', ru: 'Все', uk: 'Усі', en: 'All' },
  { id: 'ua', ru: 'Украина', uk: 'Україна', en: 'UA' },
  { id: 'ru', ru: 'Россия', uk: 'Росія', en: 'RU' },
];

export const SettlementSearchBox: React.FC<SettlementSearchBoxProps> = ({
  lang,
  variant,
  mobileOpen = false,
  onMobileClose,
  onSelect,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState<SettlementCountryFilter>('all');
  const [remoteResults, setRemoteResults] = useState<SettlementSearchResult[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [popoverPos, setPopoverPos] = useState<{ top: number; right: number }>({
    top: 56,
    right: 12,
  });

  const isExpanded = variant === 'mobile' ? mobileOpen : open;

  const placeholderText =
    lang === 'uk'
      ? 'Пошук села, смт або міста...'
      : lang === 'en'
        ? 'Search village, town, city (UA / RU)...'
        : 'Поиск села, посёлка или города...';

  const triggerLabel =
    lang === 'uk' ? 'Пошук НП' : lang === 'en' ? 'Find place' : 'Поиск';

  // Instant local suggestions (0 ms)
  const localResults = useMemo(
    () => getLocalSettlementSuggestions(query, countryFilter, 12),
    [query, countryFilter],
  );

  // Merged local + remote OSM results
  const mergedResults = useMemo(
    () => mergeSettlementResults(query, localResults, remoteResults, 18),
    [query, localResults, remoteResults],
  );

  // Keep highlight index in bounds
  useEffect(() => {
    setHighlightedIdx(0);
  }, [query, countryFilter, mergedResults.length]);

  // Focus input & compute fixed popover position when opened
  useEffect(() => {
    if (!isExpanded) return;
    if (variant === 'desktop' && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setPopoverPos({
        top: Math.round(rect.bottom + 8),
        right: Math.max(12, Math.round(window.innerWidth - rect.right)),
      });
    }
    const tId = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(tId);
  }, [isExpanded, variant]);

  // Close desktop popover on outside click
  useEffect(() => {
    if (variant !== 'desktop' || !open) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const inTrigger = rootRef.current?.contains(target) ?? false;
      const inDropdown = dropdownRef.current?.contains(target) ?? false;
      if (!inTrigger && !inDropdown) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    return () => window.removeEventListener('mousedown', onMouseDown);
  }, [variant, open]);

  // Debounced remote geocoding for villages/settlements across UA & RU
  useEffect(() => {
    if (!isExpanded) return;
    const clean = stripSettlementKindPrefix(query);
    if (clean.length < 2) {
      setRemoteResults([]);
      setLoadingRemote(false);
      return;
    }

    const controller = new AbortController();
    setLoadingRemote(true);
    const timerId = window.setTimeout(async () => {
      try {
        const items = await searchSettlementsRemote(query, countryFilter, controller.signal);
        if (!controller.signal.aborted) {
          setRemoteResults(items);
          setLoadingRemote(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setLoadingRemote(false);
        }
      }
    }, 260);

    return () => {
      controller.abort();
      window.clearTimeout(timerId);
    };
  }, [isExpanded, query, countryFilter]);

  const handleClose = () => {
    if (variant === 'mobile') {
      onMobileClose?.();
    } else {
      setOpen(false);
    }
  };

  const handlePickItem = (item: SettlementSearchResult) => {
    soundFx.playUiClick('confirm');
    onSelect(item);
    handleClose();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Prevent global game hotkeys (Space, M, WASD, Enter launch, etc.) while typing
    e.stopPropagation();

    if (e.key === 'Escape') {
      e.preventDefault();
      handleClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (mergedResults.length > 0) {
        setHighlightedIdx((prev) => (prev + 1) % mergedResults.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (mergedResults.length > 0) {
        setHighlightedIdx((prev) => (prev - 1 + mergedResults.length) % mergedResults.length);
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const target = mergedResults[highlightedIdx] ?? mergedResults[0];
      if (target) {
        handlePickItem(target);
      }
    }
  };

  const renderPanelContent = () => (
    <div className="flex flex-col">
      {/* Search Input Row */}
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
        <Search className="h-4 w-4 text-sky-300 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder={placeholderText}
          aria-label={placeholderText}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-xs sm:text-[13px] text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        {loadingRemote && (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300 shrink-0" />
        )}
        {query.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setRemoteResults([]);
              inputRef.current?.focus();
            }}
            aria-label="Очистить"
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        {variant === 'mobile' && (
          <button
            type="button"
            onClick={handleClose}
            aria-label="Закрыть поиск"
            className="ml-1 rounded-md border border-white/12 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            {lang === 'en' ? 'Close' : 'Закрыть'}
          </button>
        )}
      </div>

      {/* Country Filter Switcher */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#09111D]/90 px-3 py-1.5">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#060B13] p-0.5">
          {COUNTRY_TABS.map((tab) => {
            const active = countryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundFx.playUiClick('tab');
                  setCountryFilter(tab.id);
                  inputRef.current?.focus();
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                  active
                    ? tab.id === 'ua'
                      ? 'bg-emerald-400 text-slate-950 shadow'
                      : tab.id === 'ru'
                        ? 'bg-rose-500 text-white shadow'
                        : 'bg-sky-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {lang === 'uk' ? tab.uk : lang === 'en' ? tab.en : tab.ru}
              </button>
            );
          })}
        </div>
        <span className="text-[10.5px] text-slate-500 font-mono-tabular">
          {query.trim().length < 2
            ? lang === 'uk'
              ? 'Швидкий перехід'
              : lang === 'en'
                ? 'Quick jump'
                : 'Быстрый переход'
            : `${mergedResults.length}`}
        </span>
      </div>

      {/* Results List */}
      <div className="max-h-[54vh] sm:max-h-[340px] overflow-y-auto divide-y divide-white/[0.06]">
        {mergedResults.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-slate-400">
            {loadingRemote
              ? lang === 'uk'
                ? 'Пошук населеного пункту...'
                : lang === 'en'
                  ? 'Searching settlements...'
                  : 'Поиск населённого пункта...'
              : lang === 'uk'
                ? 'Населений пункт не знайдено'
                : lang === 'en'
                  ? 'No settlements found'
                  : 'Населённый пункт не найден'}
          </div>
        ) : (
          mergedResults.map((item, idx) => {
            const isHighlighted = idx === highlightedIdx;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setHighlightedIdx(idx)}
                onClick={() => handlePickItem(item)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors cursor-pointer ${
                  isHighlighted ? 'bg-sky-500/18' : 'hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <MapPin
                    className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${
                      item.country === 'UA' ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                        {item.kind}
                      </span>
                      <span className="text-xs sm:text-[13px] font-semibold text-slate-100 truncate">
                        {item.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {item.oblast}
                      {item.raion ? ` · ${item.raion}` : ''}
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold shrink-0 ${
                    item.country === 'UA'
                      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                      : 'border-rose-400/35 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  {item.country}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  if (variant === 'mobile') {
    if (!mobileOpen) return null;
    return (
      <div
        className="fixed inset-x-0 top-11 md:top-12 z-40 px-2 pt-1.5"
        role="dialog"
        aria-label={placeholderText}
      >
        <div
          ref={rootRef}
          className="mx-auto w-full max-w-lg overflow-hidden rounded-xl border border-sky-400/30 bg-[#0D1726]/98 backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.8)]"
        >
          {renderPanelContent()}
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          soundFx.playUiClick('tap');
          setOpen((v) => !v);
        }}
        title={placeholderText}
        aria-label={placeholderText}
        aria-expanded={open}
        className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95 ${
          open
            ? 'border-sky-400/75 bg-sky-500/22 text-sky-100 shadow-[0_0_14px_rgba(56,189,248,0.22)]'
            : 'border-white/12 bg-[#152235] text-slate-200 hover:border-sky-400/50 hover:text-white'
        }`}
      >
        <Search className="h-3.5 w-3.5 shrink-0 text-sky-300" />
        <span className="hidden lg:inline">{triggerLabel}</span>
      </button>

      {open && (
        <div
          ref={dropdownRef}
          style={{ top: popoverPos.top, right: popoverPos.right }}
          className="fixed z-[60] w-[360px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-sky-400/30 bg-[#0D1726]/98 backdrop-blur-md shadow-[0_20px_54px_rgba(0,0,0,0.85)]"
          role="dialog"
          aria-label={placeholderText}
        >
          {renderPanelContent()}
        </div>
      )}
    </div>
  );
};
