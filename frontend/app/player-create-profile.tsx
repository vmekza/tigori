import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function PlayerCreateProfileScreen() {
  const router = useRouter();
  const { joinCode } = useLocalSearchParams<{ joinCode?: string }>();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function register() {
    setError(null);

    if (!API_URL) return setError('API URL missing');
    if (!joinCode) return setError('Join code missing');

    if (!firstName.trim() || !lastName.trim())
      return setError('First name and last name are required');

    if (pin.length !== 4 || pinConfirm.length !== 4)
      return setError('PIN must be 4 digits');

    if (pin !== pinConfirm) return setError('PIN does not match');

    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/auth/player/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          joinCode,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          pin,
          pinConfirm,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error ?? 'Registration failed');
        return;
      }

      // save auth
      await SecureStore.setItemAsync('token', data.token);
      await SecureStore.setItemAsync('role', 'player');
      await SecureStore.setItemAsync('playerId', data.playerId);

      // player data for login
      await SecureStore.setItemAsync('playerJoinCode', String(joinCode));
      await SecureStore.setItemAsync('playerFirstName', firstName.trim());
      await SecureStore.setItemAsync('playerLastName', lastName.trim());

      // egg not picked yet
      await SecureStore.deleteItemAsync('playerEggPicked');
      await SecureStore.deleteItemAsync('playerEggKey');
      await SecureStore.deleteItemAsync('playerEggLocked');

      // to egg pick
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
        Create your profile
      </AppText>

      {/* First name */}
      <View className='mt-8'>
        <AppText className='text-black/50 mb-2 text-sm'>First name</AppText>
        <TextInput
          value={firstName}
          onChangeText={setFirstName}
          placeholder='e.g. Max'
          className='bg-white rounded-2xl px-4 py-4'
          autoCapitalize='words'
          autoCorrect={false}
          returnKeyType='next'
        />
      </View>

      {/* Last name */}
      <View className='mt-4'>
        <AppText className='text-black/50 mb-2 text-sm'>Last name</AppText>
        <TextInput
          value={lastName}
          onChangeText={setLastName}
          placeholder='e.g. Mad'
          className='bg-white rounded-2xl px-4 py-4'
          autoCapitalize='words'
          autoCorrect={false}
          returnKeyType='next'
        />
      </View>

      {/* PIN */}
      <View className='mt-4'>
        <AppText className='text-black/50 mb-2 text-sm'>PIN (4 digits)</AppText>
        <TextInput
          value={pin}
          onChangeText={(t) => setPin(t.replace(/\D/g, ''))}
          keyboardType='number-pad'
          maxLength={4}
          placeholder='••••'
          className='bg-white rounded-2xl px-4 py-4'
          returnKeyType='next'
          secureTextEntry
        />
      </View>

      {/* Confirm PIN */}
      <View className='mt-4'>
        <AppText className='text-black/50 mb-2 text-sm'>Confirm PIN</AppText>
        <TextInput
          value={pinConfirm}
          onChangeText={(t) => setPinConfirm(t.replace(/\D/g, ''))}
          keyboardType='number-pad'
          maxLength={4}
          placeholder='••••'
          className='bg-white rounded-2xl px-4 py-4'
          returnKeyType='done'
          secureTextEntry
        />
      </View>

      {!!error && <AppText className='text-red-600 mt-4'>{error}</AppText>}

      <Pressable
        disabled={loading}
        onPress={register}
        className='rounded-full py-5 items-center mt-8'
        style={{ backgroundColor: '#7A72B8', opacity: loading ? 0.6 : 1 }}
      >
        <AppText className='text-white text-lg'>
          {loading ? 'Creating...' : 'Continue'}
        </AppText>
      </Pressable>
    </View>
  );
}
