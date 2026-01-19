import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { View, ActivityIndicator } from 'react-native';

type StartRoute = '/coach-dashboard' | '/sport-pick';

export default function Index() {
  const [target, setTarget] = useState<StartRoute | null>(null);

  useEffect(() => {
    async function boot() {
      const token = await SecureStore.getItemAsync('token');
      const role = await SecureStore.getItemAsync('role');

      if (token && role === 'coach') {
        setTarget('/coach-dashboard');
        return;
      }
      setTarget('/sport-pick');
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
