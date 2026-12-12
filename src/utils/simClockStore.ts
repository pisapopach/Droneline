import { useEffect, useState } from 'react';

let currentSimTimeMinutes = 120;
const listeners = new Set<(minutes: number) => void>();

export function getSimTimeMinutes(): number {
  return currentSimTimeMinutes;
}

export function publishSimTimeMinutes(minutes: number): void {
  currentSimTimeMinutes = minutes;
  for (const fn of listeners) {
    fn(minutes);
  }
}

export function subscribeSimTimeMinutes(listener: (minutes: number) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSimTimeMinutes(fallbackInitial = 120): number {
  const [val, setVal] = useState<number>(() => currentSimTimeMinutes ?? fallbackInitial);

  useEffect(() => {
    setVal(currentSimTimeMinutes);
    return subscribeSimTimeMinutes(setVal);
  }, []);

  return val;
}
