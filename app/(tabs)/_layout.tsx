import { Tabs } from 'expo-router/js-tabs';
import { GlassTabBar } from '@/ui/GlassTabBar';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        transitionSpec: { animation: 'timing', config: { duration: 200 } },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="daily" />
      <Tabs.Screen name="shop" />
      <Tabs.Screen name="records" />
    </Tabs>
  );
}
