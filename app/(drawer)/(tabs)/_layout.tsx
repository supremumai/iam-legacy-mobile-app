import { Tabs } from 'expo-router';

/** The four main sections. They are switched from the sidebar, so there is no tab bar. */
export default function TabsLayout() {
  return (
    <Tabs tabBar={() => null} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="community" />
      <Tabs.Screen name="events" />
      <Tabs.Screen name="education" />
    </Tabs>
  );
}
