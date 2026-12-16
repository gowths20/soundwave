import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarStyle: { backgroundColor: '#000', borderTopColor: '#18181b' }, tabBarActiveTintColor: '#FF5500', headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Friends', tabBarIcon: ({ color }) => <Ionicons name="musical-notes" size={22} color={color as string} /> }} />
      <Tabs.Screen name="find" options={{ title: 'Find', tabBarIcon: ({ color }) => <Ionicons name="person-add" size={22} color={color as string} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'You', tabBarIcon: ({ color }) => <Ionicons name="person" size={22} color={color as string} /> }} />
    </Tabs>
  );
}
