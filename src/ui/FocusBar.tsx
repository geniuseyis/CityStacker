import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from 'expo-router';

// Sekmeler açık kalır; durum çubuğunun rengini yalnızca öndeki ekran belirler.
export function FocusBar({ style }: { style: 'light' | 'dark' }) {
  return useIsFocused() ? <StatusBar style={style} /> : null;
}
