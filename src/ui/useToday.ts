import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { todayKey } from '@/state/daily';

// Bugünün tarihi. Uygulama gece açık kalırsa ya da ertesi gün arkadan öne gelirse
// ekran kendiliğinden yeni güne geçer.
export function useToday() {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const check = () => setToday(todayKey());
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') check();
    });
    const midnight = new Date();
    midnight.setHours(24, 0, 1, 0);
    const timer = setTimeout(check, midnight.getTime() - Date.now());
    return () => {
      sub.remove();
      clearTimeout(timer);
    };
  }, [today]);
  return today;
}
