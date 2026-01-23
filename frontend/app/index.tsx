import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { View, ActivityIndicator } from 'react-native';

type StartRoute =
  | '/coach-dashboard'
  | '/player-home'
  | '/player-egg-pick'
  | '/sport-pick';

export default function Index() {
  const [target, setTarget] = useState<StartRoute | null>(null);

  useEffect(() => {
    async function boot() {
      try {
        const token = await SecureStore.getItemAsync('token');
        const role = await SecureStore.getItemAsync('role');

        // Coach
        if (token && role === 'coach') {
          setTarget('/coach-dashboard');
          return;
        }

        // Player
        if (token && role === 'player') {
          const locked = await SecureStore.getItemAsync('playerEggLocked');

          if (locked === 'yes') {
            setTarget('/player-home');
            return;
          }

          setTarget('/player-egg-pick');
          return;
        }

        // Not logged in
        setTarget('/sport-pick');
      } catch {
        // fallback
        setTarget('/sport-pick');
      }
    }

    boot();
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
