import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  TextInput,
  View,
  ActivityIndicator,
  Text,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function PlayerLoginScreen() {
  const router = useRouter();

  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [booting, setBooting] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState<string | null>(null);
  const [firstName, setFirstName] = useState<string | null>(null);
  const [lastName, setLastName] = useState<string | null>(null);

  const isReady = useMemo(() => pin.length === 4, [pin]);

  useEffect(() => {
    async function boot() {
      try {
        const storedJoinCode = await SecureStore.getItemAsync('playerJoinCode');
        const storedFirstName =
          await SecureStore.getItemAsync('playerFirstName');
        const storedLastName = await SecureStore.getItemAsync('playerLastName');

        setJoinCode(storedJoinCode);
        setFirstName(storedFirstName);
        setLastName(storedLastName);
      } finally {
        setBooting(false);
      }
    }

    boot();
  }, []);

  async function login() {
    setError(null);

    if (!API_URL) return setError('API URL missing');
    if (!joinCode || !firstName || !lastName) {
      setError('Profile data missing. Please join the team again.');
      return;
    }

    if (pin.length !== 4) return setError('PIN must be 4 digits');

    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/auth/player/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          joinCode,
          firstName,
          lastName,
          pin,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error ?? 'Login failed');
        return;
      }

      await SecureStore.setItemAsync('token', data.token);
      await SecureStore.setItemAsync('role', 'player');

      const eggPicked = await SecureStore.getItemAsync('playerEggPicked');

      if (eggPicked === 'yes') {
        router.replace('/player-home');
        return;
      }

      router.replace('/player-egg-pick');
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }

  async function restartJoin() {
    await SecureStore.deleteItemAsync('token');
    await SecureStore.deleteItemAsync('role');

    await SecureStore.deleteItemAsync('playerJoinCode');
    await SecureStore.deleteItemAsync('playerFirstName');
    await SecureStore.deleteItemAsync('playerLastName');

    router.replace('/player-join');
  }

  if (booting) {
    return (
      <View className='flex-1 items-center justify-center bg-[#F0F8FF]'>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View className='flex-1 bg-[#F0F8FF]'>
      {/* Header */}
      <View
        className='px-6 pt-28 pb-8'
        style={{
          backgroundColor: '#FAFFFF',
          borderBottomLeftRadius: 40,
          borderBottomRightRadius: 40,
        }}
      >
        <View className='flex-row items-center justify-center'>
          <Pressable
            onPress={() => router.back()}
            className='w-10 h-10 items-center justify-center'
            style={{ position: 'absolute', left: 0 }}
          >
            <Text style={{ fontSize: 22 }}>←</Text>
          </Pressable>

          <AppText
            weight='semibold'
            className='text-lg font-extrabold tracking-widest'
          >
            PLAYER LOGIN
          </AppText>
        </View>
      </View>

      <View className='flex-1 px-6 pt-10'>
        {!!firstName && (
          <AppText className='text-black/70 text-base font-medium'>
            Welcome back, {firstName} 👋
          </AppText>
        )}

        <AppText className='text-black/60 mt-2'>
          Enter your 4-digit PIN to continue.
        </AppText>

        {/* PIN */}
        <TextInput
          value={pin}
          onChangeText={(t) => {
            setError(null);
            setPin(t.replace(/\D/g, '').slice(0, 4));
          }}
          keyboardType='number-pad'
          maxLength={4}
          placeholder='PIN'
          secureTextEntry
          className='bg-white rounded-2xl px-4 py-4 mt-6'
        />

        {!!error && <AppText className='text-red-600 mt-4'>{error}</AppText>}

        {/* Login button */}
        <Pressable
          disabled={!isReady || loading}
          onPress={login}
          className='rounded-full py-5 items-center mt-6'
          style={{
            backgroundColor: isReady ? '#7A72B8' : '#CAC8DD',
            opacity: loading ? 0.7 : 1,
          }}
        >
          <AppText className='text-white text-lg'>
            {loading ? 'Logging in...' : 'Login'}
          </AppText>
        </Pressable>

        {/* If something is missing */}
        <Pressable onPress={restartJoin} className='mt-6 items-center'>
          <AppText className='text-[#7A72B8]'>
            I don’t remember my profile → Join team again
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
