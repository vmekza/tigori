import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  Text,
  View,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';
import LottieView from 'lottie-react-native';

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

const bearEggAnimation = require('../assets/lottie/egg-sway.json');
const disabledEggPlaceholder = require('../assets/images/plain-egg.png');
const puckIcon = require('../assets/images/puck.png');

export default function PlayerEggPickScreen() {
  const router = useRouter();

  const [selected, setSelected] = useState<EggKey | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [checkingLock, setCheckingLock] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canConfirm = useMemo(() => selected === 'bear', [selected]);

  useEffect(() => {
    let alive = true;

    async function guard() {
      try {
        const locked = await SecureStore.getItemAsync('playerEggLocked');
        const picked = await SecureStore.getItemAsync('playerEggPicked');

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

  function renderEgg(item: { key: EggKey; label: string; enabled: boolean }) {
    const isSelected = selected === item.key;
    const disabled = !item.enabled;

    return (
      <Pressable
        key={item.key}
        onPress={() => pickEgg(item)}
        style={{
          width: 95,
          alignItems: 'center',
          opacity: disabled ? 0.45 : 1,
        }}
      >
        {/* egg area */}
        <View
          style={{
            width: 80,
            height: 92,
            alignItems: 'center',
            justifyContent: 'flex-end',
          }}
        >
          {item.enabled ? (
            <LottieView
              source={bearEggAnimation}
              autoPlay
              loop
              style={{ width: 80, height: 105, marginBottom: -14 }}
            />
          ) : (
            <Image
              source={disabledEggPlaceholder}
              style={{ width: 90, height: 85, marginBottom: -5 }}
              resizeMode='contain'
            />
          )}
        </View>
        {/* strip */}
        <View
          style={{
            marginTop: -18,
            marginRight: 4,
            width: 60,
            height: 18,
            borderRadius: 10,
            backgroundColor: isSelected ? '#B6E3E6' : '#E7E7E7',
          }}
        />

        {/* puck under strip */}
        <View
          style={{
            height: 22,
            marginTop: 2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {isSelected && (
            <Image
              source={puckIcon}
              style={{
                width: 24,
                height: 24,
                marginTop: 0,
              }}
              resizeMode='contain'
            />
          )}
        </View>
        {/* label */}
        <AppText
          className='text-sm text-black/70'
          style={{
            marginTop: -43,
            color: isSelected ? '#0a0a0a' : '#6c6868',
          }}
        >
          {item.label}
        </AppText>
      </Pressable>
    );
  }

  if (checkingLock) {
    return (
      <View className='flex-1 bg-[#F0F8FF] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View className='flex-1 bg-[#F0F8FF]'>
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

      <View className='flex-1 px-6 pt-10'>
        <AppText className='text-center text-black/70'>
          This will be your avatar in TIGORI.
        </AppText>

        <View className='mt-10' style={{ gap: 26 }}>
          <View className='flex-row justify-between'>
            {EGGS.slice(0, 3).map(renderEgg)}
          </View>

          <View className='items-center'>
            <View
              style={{
                width: 90,
                height: 90,
                borderRadius: 45,
                borderWidth: 1,
                borderColor: 'rgba(0,0,0,0.08)',
                backgroundColor: 'rgba(255,255,255,0.25)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {!selected && (
                <Image
                  source={puckIcon}
                  style={{
                    width: 24,
                    height: 24,
                  }}
                  resizeMode='contain'
                />
              )}
            </View>
          </View>

          <View className='flex-row justify-between'>
            {EGGS.slice(3, 6).map(renderEgg)}
          </View>
        </View>

        {!!error && (
          <AppText className='text-[#FF3B30] mt-5 text-sm text-center'>
            {error}
          </AppText>
        )}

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
        </View>
      </View>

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
