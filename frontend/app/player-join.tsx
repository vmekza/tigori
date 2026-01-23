import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  Text,
  TextInput,
  View,
  Keyboard,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppText } from '@/components/ui/AppText';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function PlayerJoinScreen() {
  const router = useRouter();

  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<TextInput>(null);

  const digits = useMemo(() => {
    const onlyDigits = code.replace(/\D/g, '').slice(0, 6);
    return onlyDigits;
  }, [code]);

  const isReady = digits.length === 6;

  function onChange(t: string) {
    setError(null);
    setCode(t.replace(/\D/g, '').slice(0, 6));
  }

  async function next() {
    setError(null);

    if (!API_URL) {
      setError('API URL missing');
      return;
    }

    if (!isReady) return;

    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/teams/join/${digits}`);
      const data = await res.json();

      if (!res.ok) {
        setError(
          'Oops, no team found with this code. Try again or ask your coach.',
        );
        setCode('');
        inputRef.current?.focus();
        return;
      }

      Keyboard.dismiss();

      router.push({
        pathname: '/player-create-profile',
        params: { joinCode: digits },
      });
    } catch {
      setError('Network error (backend not running?)');
    } finally {
      setLoading(false);
    }
  }

  const boxBorderColor = error ? '#FF3B30' : '#7A72B8';

  useEffect(() => {
    const t = setTimeout(() => {
      inputRef.current?.focus();
    }, 250);
    return () => clearTimeout(t);
  }, []);

  return (
    <View className='flex-1 bg-[#F0F8FF]'>
      {/* Top header */}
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
            JOIN YOUR TEAM
          </AppText>
        </View>
      </View>

      {/* Content card */}
      <View className='flex-1 px-6 pt-10'>
        <AppText className='text-black/70 text-base font-medium'>
          Got team code from your coach?
        </AppText>

        <AppText className='text-black/70 text-base font-medium mt-2'>
          Enter it below and jump in.
        </AppText>

        {/* Hidden input (real keyboard input) */}
        <TextInput
          ref={inputRef}
          value={digits}
          onChangeText={onChange}
          keyboardType='number-pad'
          maxLength={6}
          style={{
            position: 'absolute',
            opacity: 0,
            height: 0,
            width: 0,
          }}
        />

        {/* 6 boxes */}
        <Pressable
          onPress={() => inputRef.current?.focus()}
          className='mt-10 flex-row justify-center'
          style={{ gap: 14 }}
        >
          {Array.from({ length: 6 }).map((_, i) => {
            const char = digits[i] ?? '';

            return (
              <View
                key={i}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 10,
                  borderWidth: 2,
                  borderColor: boxBorderColor,
                  backgroundColor: '#FAFFFF',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <AppText weight='semibold' className='text-lg'>
                  {char}
                </AppText>
              </View>
            );
          })}
        </Pressable>

        {/* Error text */}
        {!!error && (
          <AppText className='text-[#FF3B30] mt-4 text-sm'>{error}</AppText>
        )}

        {/* Next button */}
        <View className='mt-8'>
          <Pressable
            disabled={!isReady || loading}
            onPress={next}
            className='rounded-full py-5 items-center'
            style={{
              backgroundColor: isReady ? '#7A72B8' : '#CAC8DD',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? (
              <ActivityIndicator />
            ) : (
              <AppText weight='medium' className='text-white text-lg'>
                Next
              </AppText>
            )}
          </Pressable>
        </View>

        {/* Optional: login link */}
        <Pressable
          onPress={() => router.push('/player-login')}
          className='mt-6 items-center'
        >
          <AppText className='text-[#7A72B8]'>
            Already have a profile? Log in
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
