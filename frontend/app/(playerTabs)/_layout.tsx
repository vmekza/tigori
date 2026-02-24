import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function PlayerTabsLayout() {
  return (
    <Tabs
      initialRouteName='player-home'
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: {
          height: 70,
          paddingTop: 10,
          paddingBottom: 12,
          backgroundColor: '#F6FAFF',
          borderTopWidth: 1,
          borderTopColor: 'rgba(0,0,0,0.06)',
        },
      }}
    >
      <Tabs.Screen name='index' options={{ href: null }} />

      <Tabs.Screen
        name='player-home'
        options={{
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={28}
              color={focused ? '#111' : 'rgba(0,0,0,0.25)'}
            />
          ),
        }}
      />

      <Tabs.Screen
        name='player-checkin'
        options={{
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'checkmark-circle' : 'checkmark-circle-outline'}
              size={28}
              color={focused ? '#111' : 'rgba(0,0,0,0.25)'}
            />
          ),
        }}
      />

      {/* ✅ My Stats (player check-ins) stays in tabs */}
      <Tabs.Screen
        name='player-stats'
        options={{
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'analytics' : 'analytics-outline'}
              size={28}
              color={focused ? '#111' : 'rgba(0,0,0,0.25)'}
            />
          ),
        }}
      />

      {/* ✅ Avatar stats exists as a screen, but NOT shown in tabs */}
      <Tabs.Screen name='player-avatar-stats' options={{ href: null }} />

      <Tabs.Screen
        name='player-profile'
        options={{
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              size={28}
              color={focused ? '#111' : 'rgba(0,0,0,0.25)'}
            />
          ),
        }}
      />
    </Tabs>
  );
}
