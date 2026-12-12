import { memo } from 'react';
import {
  formatSimClock,
  formatSimDateShort,
  formatSimTimeShort,
  type AppLang,
} from '../utils/i18n';
import { useSimTimeMinutes } from '../utils/simClockStore';

interface LiveSimClockProps {
  mode: 'full' | 'time' | 'date' | 'dateTime';
  lang: AppLang;
  fallbackMinutes?: number;
}

export const LiveSimClock = memo(function LiveSimClock({
  mode,
  lang,
  fallbackMinutes = 120,
}: LiveSimClockProps) {
  const minutes = useSimTimeMinutes(fallbackMinutes);
  if (mode === 'time') return <>{formatSimTimeShort(minutes)}</>;
  if (mode === 'date') return <>{formatSimDateShort(minutes, lang)}</>;
  if (mode === 'dateTime') {
    return (
      <>
        {formatSimDateShort(minutes, lang)} · {formatSimTimeShort(minutes)}
      </>
    );
  }
  return <>{formatSimClock(minutes, lang)}</>;
});
