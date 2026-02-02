import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  Text,
  View,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';

import { Alert } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

type EggKey = 'bear' | 'fox' | 'wolf' | 'lynx' | 'elk' | 'bison';

const EGGS: { key: EggKey; label: string; enabled: boolean }[] = [
  { key: 'bear', label: 'Bear', enabled: true },
  { key: 'wolf', label: 'Wolf', enabled: false },
  { key: 'fox', label: 'Fox', enabled: false },
  { key: 'lynx', label: 'Lynx', enabled: false },
  { key: 'elk', label: 'Elk', enabled: false },
  { key: 'bison', label: 'Bison', enabled: false },
];

const eggPlaceholder = require('../assets/images/egg-placeholder.png');

export default function PlayerEggPickScreen() {
  const router = useRouter();

  const [selected, setSelected] = useState<EggKey | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [checkingLock, setCheckingLock] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canConfirm = useMemo(() => selected === 'bear', [selected]);

  //if egg was already selected before
  useEffect(() => {
    let alive = true;

    async function guard() {
      try {
        const locked = await SecureStore.getItemAsync('playerEggLocked');
        const picked = await SecureStore.getItemAsync('playerEggPicked');

        // if egg was selected before then straight to the tabs
        if ((locked === 'yes' || picked === 'yes') && alive) {
          router.replace('/(playerTabs)');
          return;
        }
      } finally {
        if (alive) setCheckingLock(false);
      }
    }

    guard();

    return () => {
      alive = false;
    };
  }, [router]);

  if (checkingLock) {
    return (
      <View className='flex-1 bg-[#F0F8FF] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  function pickEgg(item: { key: EggKey; enabled: boolean }) {
    setError(null);

    if (!item.enabled) {
      setError('Coming soon 👀 Only Bear is available in this test version.');
      return;
    }

    setSelected(item.key);
  }

  async function confirmEgg() {
    setError(null);

    if (!API_URL) {
      setError('API URL missing (check .env)');
      return;
    }

    if (!canConfirm || !selected) {
      setError('Please select Bear to continue.');
      return;
    }

    setSaving(true);

    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        setError('No token found. Please login again.');
        router.replace('/sport-pick');
        return;
      }

      const res = await fetch(`${API_URL}/player/egg`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ animal: selected }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error ?? 'Failed to save egg choice');
        return;
      }

      await SecureStore.setItemAsync('playerEggPicked', 'yes');
      await SecureStore.setItemAsync('playerEggKey', selected);

      await SecureStore.setItemAsync('playerEggLocked', 'yes');

      setModalOpen(true);
    } catch {
      setError('Network error (backend not running?)');
    } finally {
      setSaving(false);
    }
  }

  function goNext() {
    setModalOpen(false);
    router.replace('/(playerTabs)');
  }

  // for dev purposes only
  async function devReset() {
    await SecureStore.deleteItemAsync('token');
    await SecureStore.deleteItemAsync('role');

    await SecureStore.deleteItemAsync('playerId');

    await SecureStore.deleteItemAsync('playerJoinCode');
    await SecureStore.deleteItemAsync('playerFirstName');
    await SecureStore.deleteItemAsync('playerLastName');

    await SecureStore.deleteItemAsync('playerEggPicked');
    await SecureStore.deleteItemAsync('playerEggKey');
    await SecureStore.deleteItemAsync('playerEggLocked');

    router.replace('/sport-pick');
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
          <AppText
            weight='semibold'
            className='text-lg font-extrabold tracking-widest'
          >
            PICK YOUR EGG
          </AppText>
        </View>
      </View>

      {/* Content */}
      <View className='flex-1 px-6 pt-10'>
        <AppText className='text-center text-black/70'>
          This will be your avatar in TIGORI.
        </AppText>

        {/* Eggs grid */}
        <View className='mt-10' style={{ gap: 26 }}>
          {/* Row 1 */}
          <View className='flex-row justify-between'>
            {EGGS.slice(0, 3).map((item) => {
              const isSelected = selected === item.key;
              const disabled = !item.enabled;

              return (
                <Pressable
                  key={item.key}
                  onPress={() => pickEgg(item)}
                  style={{
                    width: 95,
                    alignItems: 'center',
                    opacity: disabled ? 0.35 : 1,
                  }}
                >
                  <Image
                    source={eggPlaceholder}
                    style={{ width: 78, height: 95 }}
                    resizeMode='contain'
                  />

                  {/* underline glow */}
                  <View
                    style={{
                      marginTop: -14,
                      width: 70,
                      height: 12,
                      borderRadius: 10,
                      backgroundColor: isSelected ? '#B6E3E6' : '#E7E7E7',
                    }}
                  />

                  <AppText className='mt-1 text-xs text-black/70'>
                    {item.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {/* center circle */}
          <View className='items-center'>
            <View
              style={{
                width: 84,
                height: 84,
                borderRadius: 42,
                borderWidth: 1,
                borderColor: 'rgba(0,0,0,0.08)',
                backgroundColor: 'rgba(255,255,255,0.25)',
              }}
            />
          </View>

          {/* Row 2 */}
          <View className='flex-row justify-between'>
            {EGGS.slice(3, 6).map((item) => {
              const isSelected = selected === item.key;
              const disabled = !item.enabled;

              return (
                <Pressable
                  key={item.key}
                  onPress={() => pickEgg(item)}
                  style={{
                    width: 95,
                    alignItems: 'center',
                    opacity: disabled ? 0.35 : 1,
                  }}
                >
                  <Image
                    source={eggPlaceholder}
                    style={{ width: 78, height: 95 }}
                    resizeMode='contain'
                  />

                  <View
                    style={{
                      marginTop: -14,
                      width: 70,
                      height: 12,
                      borderRadius: 10,
                      backgroundColor: isSelected ? '#B6E3E6' : '#E7E7E7',
                    }}
                  />

                  <AppText className='mt-1 text-xs text-black/70'>
                    {item.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Error */}
        {!!error && (
          <AppText className='text-[#FF3B30] mt-5 text-sm text-center'>
            {error}
          </AppText>
        )}

        {/* Confirm button */}
        <View className='mt-8'>
          <Pressable
            disabled={!canConfirm || saving}
            onPress={confirmEgg}
            className='rounded-full py-5 items-center'
            style={{
              backgroundColor: canConfirm ? '#7A72B8' : '#CAC8DD',
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? (
              <ActivityIndicator />
            ) : (
              <AppText weight='medium' className='text-white text-lg'>
                Confirm egg
              </AppText>
            )}
          </Pressable>

          <AppText className='mt-3 text-center text-xs text-black/40'>
            After you confirm, you can’t change the avatar.
          </AppText>

          <Pressable
            onPress={() =>
              Alert.alert('Dev reset', 'Clear local storage and restart?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Reset', style: 'destructive', onPress: devReset },
              ])
            }
            className='mt-6 items-center'
          >
            <AppText className='text-black/40 text-xs'>
              DEV RESET (temporary)
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* Overlay */}
      <Modal
        visible={modalOpen}
        transparent
        animationType='fade'
        onRequestClose={() => setModalOpen(false)}
      >
        <View className='flex-1 items-center justify-center bg-black/50 px-8'>
          <View
            className='bg-white w-full rounded-3xl px-6 py-8 items-center'
            style={{ maxWidth: 340 }}
          >
            <View
              style={{
                width: 46,
                height: 46,
                borderRadius: 23,
                borderWidth: 2,
                borderColor: '#34C759',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 22, color: '#34C759' }}>✓</Text>
            </View>

            <AppText weight='semibold' className='mt-4 text-lg'>
              Great pick!
            </AppText>

            <AppText className='mt-3 text-center text-black/70'>
              You have 10 TIGORI points to start cracking your egg.
            </AppText>

            <Pressable
              onPress={goNext}
              className='rounded-full py-4 items-center mt-6 w-full'
              style={{ backgroundColor: '#7A72B8' }}
            >
              <AppText weight='medium' className='text-white text-lg'>
                Next
              </AppText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
