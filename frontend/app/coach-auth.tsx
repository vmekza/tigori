// import { useState } from 'react';
// import { Pressable, TextInput, View } from 'react-native';
// import { useRouter } from 'expo-router';
// import * as SecureStore from 'expo-secure-store';
// import { AppText } from '@/components/ui/AppText';

// const API_URL = process.env.EXPO_PUBLIC_API_URL!;

// export default function CoachAuthScreen() {
//   const router = useRouter();

//   const [mode, setMode] = useState<'login' | 'register'>('register');
//   const [name, setName] = useState('');
//   const [email, setEmail] = useState('');
//   const [password, setPassword] = useState('');

//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState<string | null>(null);

//   async function submit() {
//     setError(null);
//     setLoading(true);

//     try {
//       const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';

//       const body =
//         mode === 'register' ? { name, email, password } : { email, password };

//       const res = await fetch(`${API_URL}${endpoint}`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify(body),
//       });

//       const data = await res.json();

//       if (!res.ok) {
//         setError(data?.error ?? 'Something went wrong');
//         return;
//       }

//       await SecureStore.setItemAsync('token', data.token);
//       await SecureStore.setItemAsync('role', 'coach');

//       router.replace('/coach-dashboard');
//     } catch (e) {
//       setError('Network error');
//     } finally {
//       setLoading(false);
//     }
//   }

//   return (
//     <View className='flex-1 bg-[#F6F2EA] px-6 pt-20'>
//       <AppText weight='bold' className='text-3xl mb-6'>
//         {mode === 'register' ? 'Coach Sign up' : 'Coach Login'}
//       </AppText>

//       {/* Mode switch */}
//       <View className='flex-row gap-3 mb-6'>
//         <Pressable
//           onPress={() => setMode('register')}
//           className='px-4 py-2 rounded-full'
//           style={{
//             backgroundColor: mode === 'register' ? '#7A72B8' : '#CAC8DD',
//           }}
//         >
//           <AppText className='text-white'>Sign up</AppText>
//         </Pressable>

//         <Pressable
//           onPress={() => setMode('login')}
//           className='px-4 py-2 rounded-full'
//           style={{ backgroundColor: mode === 'login' ? '#7A72B8' : '#CAC8DD' }}
//         >
//           <AppText className='text-white'>Login</AppText>
//         </Pressable>
//       </View>

//       {/* name only for register */}
//       {mode === 'register' && (
//         <TextInput
//           value={name}
//           onChangeText={setName}
//           placeholder='Name'
//           className='bg-white rounded-2xl px-4 py-4 mb-3'
//         />
//       )}

//       <TextInput
//         value={email}
//         onChangeText={setEmail}
//         placeholder='Email'
//         autoCapitalize='none'
//         className='bg-white rounded-2xl px-4 py-4 mb-3'
//       />

//       <TextInput
//         value={password}
//         onChangeText={setPassword}
//         placeholder='Password'
//         secureTextEntry
//         className='bg-white rounded-2xl px-4 py-4 mb-3'
//       />

//       {error && <AppText className='text-red-600 mb-3'>{error}</AppText>}

//       <Pressable
//         disabled={loading}
//         onPress={submit}
//         className='rounded-full py-5 items-center mt-2'
//         style={{ backgroundColor: '#7A72B8', opacity: loading ? 0.6 : 1 }}
//       >
//         <AppText className='text-white text-lg'>
//           {loading ? 'Loading...' : 'Continue'}
//         </AppText>
//       </Pressable>
//     </View>
//   );
// }

import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { AppText } from '@/components/ui/AppText';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function CoachAuthScreen() {
  const router = useRouter();

  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    if (!email.trim()) return false;
    if (!password.trim()) return false;
    if (mode === 'register' && !name.trim()) return false;
    if (password.trim().length < 8) return false;
    return true;
  }, [mode, name, email, password]);

  async function submit() {
    setError(null);

    if (!API_URL) {
      setError('API URL is missing (check .env)');
      return;
    }

    if (password.trim().length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    setLoading(true);

    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';

      const body =
        mode === 'register'
          ? { name: name.trim(), email: email.trim(), password }
          : { email: email.trim(), password };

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

      // if (data.token) {
      //   await SecureStore.setItemAsync('token', data.token);
      //   await SecureStore.setItemAsync('role', 'coach');

      //   router.replace('/coach-dashboard');
      //   return;
      // }

      // ✅ если сервер вернул token — сохраняем и идём дальше
      if (!data?.token) {
        setError('No token returned from server');
        return;
      }

      await SecureStore.setItemAsync('token', data.token);

      if (data.coachId) {
        await SecureStore.setItemAsync('coachId', data.coachId);
      }

      await SecureStore.setItemAsync('role', 'coach');

      router.replace('/coach-dashboard');
    } catch {
      setError('Network error (check API URL and backend running)');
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

      {/* Name (register only) */}
      {mode === 'register' && (
        <View className='mb-3'>
          <AppText className='mb-2 text-sm text-black/70'>Name</AppText>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder='Your name'
            className='bg-white rounded-2xl px-4 py-4'
          />
        </View>
      )}

      {/* Email */}
      <View className='mb-3'>
        <AppText className='mb-2 text-sm text-black/70'>Email</AppText>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder='coach@email.com'
          autoCapitalize='none'
          keyboardType='email-address'
          className='bg-white rounded-2xl px-4 py-4'
        />
      </View>

      {/* Password */}
      <View className='mb-2'>
        <AppText className='mb-2 text-sm text-black/70'>Password</AppText>
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder='Min 8 characters'
          secureTextEntry
          className='bg-white rounded-2xl px-4 py-4'
        />
        <AppText className='mt-2 text-xs text-black/50'>
          Password must be at least 8 characters.
        </AppText>
      </View>

      {/* Forgot password*/}
      {mode === 'login' && (
        <Pressable
          onPress={() => setError('Password recovery will be added later')}
          className='mt-2 self-end'
        >
          <AppText className='text-sm text-[#7A72B8]'>Forgot password?</AppText>
        </Pressable>
      )}

      {error && <AppText className='text-red-600 mt-4'>{error}</AppText>}

      {/* Submit */}
      <Pressable
        disabled={loading || !canSubmit}
        onPress={submit}
        className='rounded-full py-5 items-center mt-6'
        style={{
          backgroundColor: canSubmit ? '#7A72B8' : '#CAC8DD',
          opacity: loading ? 0.6 : 1,
        }}
      >
        <AppText className='text-white text-lg'>
          {loading ? 'Loading...' : 'Continue'}
        </AppText>
      </Pressable>
    </View>
  );
}
