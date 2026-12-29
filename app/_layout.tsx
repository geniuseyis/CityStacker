import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initSound, pauseMusic, setMusicEnabled, setSoundEnabled, startMusic } from '@/services/sound';
import { getSettings, settleHeldRun, useSettings } from '@/state/store';
import { AdHost } from '@/ui/AdHost';
import { color } from '@/ui/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 350, fade: true });
SystemUI.setBackgroundColorAsync(color.bg).catch(() => {});

// önceki oturumda yarıda kalan koşunun skoru
settleHeldRun();

export default function RootLayout() {
  const [loaded, error] = useFonts({ ...Ionicons.font, ...MaterialCommunityIcons.font });
  const { sound, music } = useSettings();

  useEffect(() => {
    initSound().then(() => {
      if (getSettings().music && AppState.currentState === 'active') startMusic();
    });
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') startMusic();
      else pauseMusic();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => setSoundEnabled(sound), [sound]);
  useEffect(() => setMusicEnabled(music), [music]);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: color.bg }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: color.bg },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="play" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="settings" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="records" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="daily" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="shop" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="pro" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        </Stack>
        {__DEV__ && <AdHost />}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
