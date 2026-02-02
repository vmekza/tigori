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

  // cached values
  const [playerId, setPlayerId] = useState<string | null>(null);

  // manual / cached (first login on a new phone)
  const [joinCode, setJoinCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  const hasPlayerId = !!playerId;

  const isReady = useMemo(() => {
    if (pin.length !== 4) return false;

    // If we already have playerId -> PIN only
    if (hasPlayerId) return true;

    // If no playerId -> need fields too
    return (
      joinCode.trim().length > 0 &&
      firstName.trim().length > 0 &&
      lastName.trim().length > 0
    );
  }, [pin, hasPlayerId, joinCode, firstName, lastName]);

  useEffect(() => {
    async function boot() {
      try {
        const storedPlayerId = await SecureStore.getItemAsync('playerId');
        const storedJoinCode = await SecureStore.getItemAsync('playerJoinCode');
        const storedFirstName =
          await SecureStore.getItemAsync('playerFirstName');
        const storedLastName = await SecureStore.getItemAsync('playerLastName');

        if (storedPlayerId) setPlayerId(storedPlayerId);

        // optional: preload inputs to be nice
        if (storedJoinCode) setJoinCode(storedJoinCode);
        if (storedFirstName) setFirstName(storedFirstName);
        if (storedLastName) setLastName(storedLastName);
      } finally {
        setBooting(false);
      }
    }

    boot();
  }, []);

  async function routeAfterLogin() {
    const token = await SecureStore.getItemAsync('token');
    if (!token) {
      router.replace('/sport-pick');
      return;
    }

    // truth source = backend, not SecureStore
    const res = await fetch(`${API_URL}/player/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await res.json();

    if (!res.ok) {
      // token invalid or player missing -> force restart
      await SecureStore.deleteItemAsync('token');
      await SecureStore.deleteItemAsync('role');
      await SecureStore.deleteItemAsync('playerId');
      router.replace('/sport-pick');
      return;
    }

    if (data.hasSelectedEgg) {
      router.replace('/(playerTabs)');
    } else {
      router.replace('/player-egg-pick');
    }
  }

  async function login() {
    setError(null);

    if (!API_URL) return setError('API URL missing');
    if (pin.length !== 4) return setError('PIN must be 4 digits');

    setLoading(true);

    try {
      // MODE A: PIN-only (playerId exists)
      if (playerId) {
        const res = await fetch(`${API_URL}/auth/player/login-pin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId, pin }),
        });

        const data = await res.json();
        if (!res.ok) {
          setError(data?.error ?? 'Login failed');
          return;
        }

        await SecureStore.setItemAsync('token', data.token);
        await SecureStore.setItemAsync('role', 'player');

        // keep playerId
        await SecureStore.setItemAsync('playerId', data.playerId);

        await routeAfterLogin();
        return;
      }

      // MODE B: First login on this device (no playerId)
      if (!joinCode.trim() || !firstName.trim() || !lastName.trim()) {
        setError('Enter join code + first and last name (first login here).');
        return;
      }

      const res = await fetch(`${API_URL}/auth/player/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          joinCode: joinCode.trim(),
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          pin,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? 'Login failed');
        return;
      }

      // save auth
      await SecureStore.setItemAsync('token', data.token);
      await SecureStore.setItemAsync('role', 'player');

      // IMPORTANT: after first login, you still need playerId for next time.
      // Your /login already returns playerId — so store it:
      await SecureStore.setItemAsync('playerId', data.playerId);

      // optional cache for greeting
      await SecureStore.setItemAsync('playerJoinCode', joinCode.trim());
      await SecureStore.setItemAsync('playerFirstName', firstName.trim());
      await SecureStore.setItemAsync('playerLastName', lastName.trim());

      await routeAfterLogin();
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }

  // “I changed phone / don’t remember”
  async function resetDeviceLogin() {
    await SecureStore.deleteItemAsync('token');
    await SecureStore.deleteItemAsync('role');

    // remove playerId so we show fields again
    await SecureStore.deleteItemAsync('playerId');

    // optional: clear cached profile
    await SecureStore.deleteItemAsync('playerJoinCode');
    await SecureStore.deleteItemAsync('playerFirstName');
    await SecureStore.deleteItemAsync('playerLastName');

    // keep egg state? usually not needed here, but safe to clear:
    await SecureStore.deleteItemAsync('playerEggPicked');
    await SecureStore.deleteItemAsync('playerEggKey');
    await SecureStore.deleteItemAsync('playerEggLocked');

    setPlayerId(null);
    setJoinCode('');
    setFirstName('');
    setLastName('');
    setPin('');
    setError(null);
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
        {/* If NO playerId -> show full fields */}
        {!hasPlayerId && (
          <>
            <AppText className='text-black/60'>
              First login on this phone — enter team code and your name.
            </AppText>

            <TextInput
              value={joinCode}
              onChangeText={(t) => {
                setError(null);
                setJoinCode(t);
              }}
              placeholder='Join code'
              className='bg-white rounded-2xl px-4 py-4 mt-6'
              autoCapitalize='characters'
              autoCorrect={false}
            />

            <TextInput
              value={firstName}
              onChangeText={(t) => {
                setError(null);
                setFirstName(t);
              }}
              placeholder='First name'
              className='bg-white rounded-2xl px-4 py-4 mt-3'
              autoCapitalize='words'
              autoCorrect={false}
            />

            <TextInput
              value={lastName}
              onChangeText={(t) => {
                setError(null);
                setLastName(t);
              }}
              placeholder='Last name'
              className='bg-white rounded-2xl px-4 py-4 mt-3'
              autoCapitalize='words'
              autoCorrect={false}
            />
          </>
        )}

        <AppText className='text-black/60 mt-6'>
          Enter your 4-digit PIN to continue.
        </AppText>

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
          className='bg-white rounded-2xl px-4 py-4 mt-3'
        />

        {!!error && <AppText className='text-red-600 mt-4'>{error}</AppText>}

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

        {/* Reset / changed phone */}
        <Pressable onPress={resetDeviceLogin} className='mt-6 items-center'>
          <AppText className='text-[#7A72B8]'>
            Not this player / new phone → Reset login
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
