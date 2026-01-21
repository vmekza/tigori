import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function PlayerLoginScreen() {
  const router = useRouter();

  const [joinCode, setJoinCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [pin, setPin] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function login() {
    setError(null);

    if (!API_URL) return setError('API URL missing');
    if (joinCode.trim().length !== 6)
      return setError('Join code must be 6 digits');
    if (!firstName.trim() || !lastName.trim())
      return setError('Name is required');
    if (pin.length !== 4) return setError('PIN must be 4 digits');

    setLoading(true);

    try {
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

  return (
    <View className='flex-1 bg-[#F0F8FF] px-6 pt-20'>
      <AppText weight='bold' className='text-3xl'>
        Player Login
      </AppText>

      <TextInput
        value={joinCode}
        onChangeText={(t) => setJoinCode(t.replace(/\D/g, ''))}
        keyboardType='number-pad'
        maxLength={6}
        placeholder='Team code'
        className='bg-white rounded-2xl px-4 py-4 mt-6'
      />

      <TextInput
        value={firstName}
        onChangeText={setFirstName}
        placeholder='First name'
        className='bg-white rounded-2xl px-4 py-4 mt-4'
      />

      <TextInput
        value={lastName}
        onChangeText={setLastName}
        placeholder='Last name'
        className='bg-white rounded-2xl px-4 py-4 mt-4'
      />

      <TextInput
        value={pin}
        onChangeText={(t) => setPin(t.replace(/\D/g, ''))}
        keyboardType='number-pad'
        maxLength={4}
        placeholder='PIN'
        className='bg-white rounded-2xl px-4 py-4 mt-4'
      />

      {!!error && <AppText className='text-red-600 mt-4'>{error}</AppText>}

      <Pressable
        disabled={loading}
        onPress={login}
        className='rounded-full py-5 items-center mt-6'
        style={{ backgroundColor: '#7A72B8', opacity: loading ? 0.6 : 1 }}
      >
        <AppText className='text-white text-lg'>
          {loading ? 'Logging in...' : 'Login'}
        </AppText>
      </Pressable>
    </View>
  );
}
