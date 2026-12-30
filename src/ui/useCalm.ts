import { useReducedMotion } from 'react-native-reanimated';
import { useSettings } from '@/state/store';

// Hareket azaltılsın mı: oyunun kendi ayarı ya da telefonunki açıksa evet.
export function useCalm() {
  const system = useReducedMotion();
  return useSettings().reducedMotion || system;
}
