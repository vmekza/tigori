import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { View, ActivityIndicator } from 'react-native';

type StartRoute =
  | '/coach-dashboard'
  | '/(playerTabs)'
  | '/player-egg-pick'
  | '/sport-pick';

export default function Index() {
  const [target, setTarget] = useState<StartRoute | null>(null);

  useEffect(() => {
    let alive = true;

    async function boot() {
      try {
        const token = await SecureStore.getItemAsync('token');
        const role = await SecureStore.getItemAsync('role');

        if (!alive) return;

        // Coach
        if (token && role === 'coach') {
          setTarget('/coach-dashboard');
          return;
        }

        // Player
        if (token && role === 'player') {
          const locked = await SecureStore.getItemAsync('playerEggLocked');

          if (locked === 'yes') {
            setTarget('/(playerTabs)');
            return;
          }

          setTarget('/player-egg-pick');
          return;
        }

        // Not logged in
        setTarget('/sport-pick');
      } catch {
        if (alive) setTarget('/sport-pick');
      }
    }

    boot();
    return () => {
      alive = false;
    };
  }, []);

  if (!target) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return <Redirect href={target} />;
}
