import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { AppText } from '@/components/ui/AppText';

const API_URL = 'http://192.168.1.130:4000';

export default function CoachAuthScreen() {
  const router = useRouter();

  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setLoading(true);

    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';

      const body =
        mode === 'register' ? { name, email, password } : { email, password };

      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error ?? 'Something went wrong');
        return;
      }

      await SecureStore.setItemAsync('token', data.token);
      await SecureStore.setItemAsync('role', 'coach');

      router.replace('/coach-dashboard');
    } catch (e) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View className='flex-1 bg-[#F6F2EA] px-6 pt-20'>
      <AppText weight='bold' className='text-3xl mb-6'>
        {mode === 'register' ? 'Coach Sign up' : 'Coach Login'}
      </AppText>

      {/* Mode switch */}
      <View className='flex-row gap-3 mb-6'>
        <Pressable
          onPress={() => setMode('register')}
          className='px-4 py-2 rounded-full'
          style={{
            backgroundColor: mode === 'register' ? '#7A72B8' : '#CAC8DD',
          }}
        >
          <AppText className='text-white'>Sign up</AppText>
        </Pressable>

        <Pressable
          onPress={() => setMode('login')}
          className='px-4 py-2 rounded-full'
          style={{ backgroundColor: mode === 'login' ? '#7A72B8' : '#CAC8DD' }}
        >
          <AppText className='text-white'>Login</AppText>
        </Pressable>
      </View>

      {/* name only for register */}
      {mode === 'register' && (
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder='Name'
          className='bg-white rounded-2xl px-4 py-4 mb-3'
        />
      )}

      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder='Email'
        autoCapitalize='none'
        className='bg-white rounded-2xl px-4 py-4 mb-3'
      />

      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder='Password'
        secureTextEntry
        className='bg-white rounded-2xl px-4 py-4 mb-3'
      />

      {error && <AppText className='text-red-600 mb-3'>{error}</AppText>}

      <Pressable
        disabled={loading}
        onPress={submit}
        className='rounded-full py-5 items-center mt-2'
        style={{ backgroundColor: '#7A72B8', opacity: loading ? 0.6 : 1 }}
      >
        <AppText className='text-white text-lg'>
          {loading ? 'Loading...' : 'Continue'}
        </AppText>
      </Pressable>
    </View>
  );
}
