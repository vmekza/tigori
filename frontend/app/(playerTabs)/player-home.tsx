import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Pressable,
  View,
  Image,
  ActivityIndicator,
  Modal,
  Animated,
} from 'react-native';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

const eggWhole = require('../../assets/images/egg-placeholder.png');
const eggCracks = require('../../assets/images/egg-cracks.png');
const eggHardCracks = require('../../assets/images/egg-hard-cracks.png');
const babyBear = require('../../assets/images/baby-bear.png');

type Progress = {
  pointsTotal: number;
  pointsAvailable: number;
  level: number;
  eggStage: number;
  eggSpent: number;
};

const EGG_COST_TO_HATCH = 30;

type TapFx = {
  id: string;
  x: number;
  y: number;
  anim: Animated.Value;
};

export default function PlayerHomeScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<Progress | null>(null);

  const [firstName, setFirstName] = useState<string>('Player');
  const [infoModal, setInfoModal] = useState<string | null>(null);

  // tutorial
  const [tutorialStep, setTutorialStep] = useState<number | null>(null);

  // check-in status for today
  const [checkinDoneToday, setCheckinDoneToday] = useState(false);
  const [checkinDoneModal, setCheckinDoneModal] = useState(false);

  // hatched modal
  const [hatchedModalOpen, setHatchedModalOpen] = useState(false);

  const [tapFx, setTapFx] = useState<TapFx[]>([]);

  // level helpers
  const pointsTotal = progress?.pointsTotal ?? 0;
  const pointsAvailable = progress?.pointsAvailable ?? 0;

  const nextLevelThreshold = useMemo(() => {
    if (pointsTotal < 30) return 30;
    if (pointsTotal < 200) return 200;
    if (pointsTotal < 500) return 500;
    return null;
  }, [pointsTotal]);

  const nextLevelIn = useMemo(() => {
    if (nextLevelThreshold == null) return 0;
    return Math.max(0, nextLevelThreshold - pointsTotal);
  }, [nextLevelThreshold, pointsTotal]);

  // egg progress bar:
  const eggSpent = progress?.eggSpent ?? 0;

  const eggProgressPercent = useMemo(() => {
    const pct = Math.floor((eggSpent / EGG_COST_TO_HATCH) * 100);
    return Math.max(0, Math.min(100, pct));
  }, [eggSpent]);

  // egg visuals based on eggSpent
  const eggSource = useMemo(() => {
    if (eggSpent >= 30) return babyBear; // hatched -> baby appears
    if (eggSpent >= 20) return eggHardCracks; // strong cracks
    if (eggSpent >= 10) return eggCracks; // light cracks
    return eggWhole; // whole
  }, [eggSpent]);

  // tutorial key helper
  const getTutorialKey = useCallback(async () => {
    const playerId = await SecureStore.getItemAsync('playerId');
    if (playerId && playerId.trim().length > 0) {
      return `playerTutorialDone_${playerId}`;
    }
    return 'playerTutorialDone';
  }, []);

  // hatched modal key (one-time per player)
  const getHatchedKey = useCallback(async () => {
    const playerId = await SecureStore.getItemAsync('playerId');
    if (playerId && playerId.trim().length > 0) {
      return `playerHatchedShown_${playerId}`;
    }
    return 'playerHatchedShown';
  }, []);

  const loadHome = useCallback(async () => {
    setLoading(true);

    try {
      const storedName = await SecureStore.getItemAsync('playerFirstName');
      if (storedName) setFirstName(storedName);

      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        router.replace('/sport-pick');
        return;
      }

      // progress
      const res = await fetch(`${API_URL}/player/progress`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (res.ok) setProgress(data);
      else setProgress(null);

      // check-in today
      const checkRes = await fetch(`${API_URL}/player/checkins/today`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const checkData = await checkRes.json();
      if (checkRes.ok) setCheckinDoneToday(!!checkData.done);
      else setCheckinDoneToday(false);

      // tutorial
      const tutKey = await getTutorialKey();
      const tutDone = await SecureStore.getItemAsync(tutKey);
      if (!tutDone) setTutorialStep(0);
      else setTutorialStep(null);
    } catch {
      setProgress(null);
      setCheckinDoneToday(false);
      setTutorialStep(null);
    } finally {
      setLoading(false);
    }
  }, [router, getTutorialKey]);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  useFocusEffect(
    useCallback(() => {
      loadHome();
    }, [loadHome]),
  );

  async function nextTutorial() {
    setTutorialStep((prev) => (prev == null ? null : prev + 1));
  }

  async function finishTutorial() {
    const tutKey = await getTutorialKey();
    await SecureStore.setItemAsync(tutKey, 'yes');
    setTutorialStep(null);
  }

  const spawnMinusOne = useCallback(
    (x: number, y: number) => {
      const id = `${Date.now()}_${Math.random()}`;
      const anim = new Animated.Value(0);

      const fx: TapFx = { id, x, y, anim };
      setTapFx((prev) => [...prev, fx]);

      Animated.timing(anim, {
        toValue: 1,
        duration: 650,
        useNativeDriver: true,
      }).start(() => {
        setTapFx((prev) => prev.filter((p) => p.id !== id));
      });
    },
    [setTapFx],
  );

  // tap egg: spend 1 point
  const tapEgg = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        router.replace('/sport-pick');
        return;
      }

      const res = await fetch(`${API_URL}/player/egg/tap`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ count: 1 }),
      });

      const data = await res.json();

      if (!res.ok) {
        setInfoModal(data?.error ?? 'Not enough points');
        return;
      }

      if (data?.progress) {
        setProgress(data.progress);
      } else {
        loadHome();
      }
    } catch {
      setInfoModal('Network error');
    }
  }, [router, loadHome]);

  // show “Hurrah!” once when eggSpent reaches 30+
  useEffect(() => {
    async function maybeShowHatched() {
      if (!progress) return;
      if ((progress.eggSpent ?? 0) < 30) return;

      const key = await getHatchedKey();
      const already = await SecureStore.getItemAsync(key);

      if (!already) {
        setHatchedModalOpen(true);
        await SecureStore.setItemAsync(key, 'yes');
      }
    }

    maybeShowHatched();
  }, [progress?.eggSpent, progress, getHatchedKey]);

  if (loading) {
    return (
      <View className='flex-1 bg-[#F0F8FF] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View className='flex-1 bg-[#F0F8FF]'>
      {/* Greeting */}
      <View className='px-6 pt-20'>
        <AppText weight='bold' className='text-3xl text-black/80'>
          Hi, {firstName}!
        </AppText>
      </View>

      {/* Card */}
      <View
        className='mx-6 mt-6 bg-white rounded-3xl'
        style={{
          padding: 18,
          shadowColor: '#000',
          shadowOpacity: 0.06,
          shadowRadius: 10,
          elevation: 3,
        }}
      >
        {/* Next level + stats */}
        <View className='flex-row justify-between'>
          <Pressable
            onPress={() =>
              setInfoModal(
                'This is how many points you need to reach the next level.',
              )
            }
            style={{
              backgroundColor: '#BFE7E6',
              paddingVertical: 10,
              paddingHorizontal: 18,
              borderRadius: 999,
              minWidth: 140,
              alignItems: 'center',
            }}
          >
            <AppText className='text-black/70 text-sm'>Next level in</AppText>
            <AppText weight='bold' className='text-black/80'>
              {nextLevelIn}
            </AppText>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(playerTabs)/player-stats')}
            style={{
              backgroundColor: '#BFE7E6',
              paddingVertical: 14,
              paddingHorizontal: 26,
              borderRadius: 999,
              alignItems: 'center',
            }}
          >
            <AppText className='text-black/70'>Stats</AppText>
          </Pressable>
        </View>

        {/* Points */}
        <View className='mt-5 items-center'>
          <AppText className='text-black/50'>Points:</AppText>
          <AppText weight='bold' className='text-3xl text-black/80'>
            {pointsAvailable}
          </AppText>
        </View>

        {/* Egg progress bar (from spent taps) */}
        <View className='mt-4'>
          <View className='flex-row justify-between'>
            <AppText className='text-black/40 text-xs'>
              {eggProgressPercent}%
            </AppText>
            <AppText className='text-black/40 text-xs'>Level progress</AppText>
          </View>

          <View
            style={{
              marginTop: 10,
              height: 14,
              width: '100%',
              borderRadius: 999,
              backgroundColor: '#E9EDF2',
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                height: '100%',
                width: `${eggProgressPercent}%`,
                backgroundColor: '#7A72B8',
              }}
            />
          </View>

          <AppText className='text-black/35 text-xs mt-2 text-center'>
            Tap the egg to spend points and hatch it.
          </AppText>
        </View>

        {/* Egg / Baby */}
        <View className='items-center mt-8'>
          <Pressable
            onPressIn={() => {
              if ((progress?.pointsAvailable ?? 0) <= 0) return;
              spawnMinusOne(120, 120);
            }}
            onPress={tapEgg}
            style={{
              width: 240,
              height: 240,
              borderRadius: 120,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(0,0,0,0.03)',
            }}
          >
            <View
              pointerEvents='none'
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 10,
              }}
            >
              {tapFx.map((p) => {
                const translateY = p.anim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -34],
                });

                const opacity = p.anim.interpolate({
                  inputRange: [0, 0.25, 1],
                  outputRange: [0, 1, 0],
                });

                const scale = p.anim.interpolate({
                  inputRange: [0, 0.2, 1],
                  outputRange: [0.8, 1.0, 1.05],
                });

                return (
                  <Animated.View
                    key={p.id}
                    pointerEvents='none'
                    style={{
                      position: 'absolute',
                      left: p.x - 10,
                      top: p.y - 16,
                      transform: [{ translateY }, { scale }],
                      opacity,
                    }}
                  >
                    <AppText weight='bold' className='text-black/70'>
                      -1
                    </AppText>
                  </Animated.View>
                );
              })}
            </View>

            <Image
              source={eggSource}
              style={{ width: 170, height: 210 }}
              resizeMode='contain'
            />
          </Pressable>
        </View>

        {/* Check-in button */}
        <Pressable
          disabled={checkinDoneToday}
          onPress={() => {
            if (checkinDoneToday) {
              setCheckinDoneModal(true);
              return;
            }
            router.replace('/(playerTabs)/player-checkin');
          }}
          style={{
            marginTop: 20,
            backgroundColor: checkinDoneToday ? '#CAC8DD' : '#7A72B8',
            borderRadius: 999,
            paddingVertical: 18,
            alignItems: 'center',
          }}
        >
          <AppText weight='medium' className='text-white text-lg'>
            {checkinDoneToday ? "Today's check-in done" : "Do today's check-in"}
          </AppText>
        </Pressable>
      </View>

      {/* Info modal */}
      <Modal visible={!!infoModal} transparent animationType='fade'>
        <View className='flex-1 bg-black/50 items-center justify-center px-8'>
          <View
            style={{
              backgroundColor: '#F6FAFF',
              borderRadius: 18,
              padding: 18,
              width: '100%',
              maxWidth: 360,
              alignItems: 'center',
            }}
          >
            <AppText className='text-center text-black/80'>{infoModal}</AppText>

            <Pressable
              onPress={() => setInfoModal(null)}
              style={{
                marginTop: 14,
                backgroundColor: '#7A72B8',
                borderRadius: 999,
                paddingVertical: 10,
                paddingHorizontal: 28,
              }}
            >
              <AppText weight='medium' className='text-white'>
                Got it
              </AppText>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ✅ Hurrah modal */}
      <Modal visible={hatchedModalOpen} transparent animationType='fade'>
        <View className='flex-1 bg-black/50 items-center justify-center px-8'>
          <View
            style={{
              backgroundColor: '#F6FAFF',
              borderRadius: 18,
              padding: 22,
              width: '100%',
              maxWidth: 360,
              alignItems: 'center',
            }}
          >
            <AppText weight='semibold' className='text-black/90 text-lg'>
              Hurrah!
            </AppText>

            <AppText className='text-black/70 mt-3 text-center'>
              Your Bear hatched!
            </AppText>

            <Pressable
              onPress={() => setHatchedModalOpen(false)}
              style={{
                marginTop: 16,
                backgroundColor: '#7A72B8',
                borderRadius: 999,
                paddingVertical: 10,
                paddingHorizontal: 28,
              }}
            >
              <AppText weight='medium' className='text-white'>
                Got it
              </AppText>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Check-in done modal */}
      <Modal visible={checkinDoneModal} transparent animationType='fade'>
        <View className='flex-1 bg-black/50 items-center justify-center px-8'>
          <View
            style={{
              backgroundColor: '#F6FAFF',
              borderRadius: 18,
              padding: 18,
              width: '100%',
              maxWidth: 360,
              alignItems: 'center',
            }}
          >
            <AppText weight='semibold' className='text-black/90 text-lg'>
              Check-in is done for today
            </AppText>

            <AppText className='text-center text-black/70 mt-3'>
              Come back tomorrow to earn more points.
            </AppText>

            <Pressable
              onPress={() => setCheckinDoneModal(false)}
              style={{
                marginTop: 14,
                backgroundColor: '#7A72B8',
                borderRadius: 999,
                paddingVertical: 10,
                paddingHorizontal: 28,
              }}
            >
              <AppText weight='medium' className='text-white'>
                Got it
              </AppText>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Tutorial modal */}
      <Modal visible={tutorialStep !== null} transparent animationType='fade'>
        <View className='flex-1 bg-black/50 items-center justify-center px-8'>
          <View
            style={{
              backgroundColor: '#F6FAFF',
              borderRadius: 18,
              padding: 22,
              width: '100%',
              maxWidth: 360,
              alignItems: 'center',
            }}
          >
            <AppText className='text-center text-black/80'>
              {tutorialStep === 0 && 'Tap the egg to hatch it.'}
              {tutorialStep === 1 && 'Each tap spends 1 point.'}
              {tutorialStep === 2 &&
                'Collect points with short daily check-ins.'}
            </AppText>

            <Pressable
              onPress={async () => {
                if (tutorialStep === 2) await finishTutorial();
                else await nextTutorial();
              }}
              style={{
                marginTop: 14,
                backgroundColor: '#7A72B8',
                borderRadius: 999,
                paddingVertical: 10,
                paddingHorizontal: 28,
              }}
            >
              <AppText weight='medium' className='text-white'>
                Got it
              </AppText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
