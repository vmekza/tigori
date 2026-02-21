import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Pressable,
  View,
  Image,
  ActivityIndicator,
  Modal,
  Animated,
  TextInput,
  ScrollView,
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

  // spent after hatch
  avatarSpent: number;
};

type Profile = {
  hasHatched: boolean;
  avatarName: string | null;
  avatarNumber: number | null;
};

const EGG_COST_TO_HATCH = 30;
const AVATAR_GROW_COST = 200;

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
  const [profile, setProfile] = useState<Profile | null>(null);

  const [firstName, setFirstName] = useState<string>('Player');
  const [infoModal, setInfoModal] = useState<string | null>(null);

  const [tutorialStep, setTutorialStep] = useState<number | null>(null);

  const [checkinDoneToday, setCheckinDoneToday] = useState(false);
  const [checkinDoneModal, setCheckinDoneModal] = useState(false);

  const [hatchedModalOpen, setHatchedModalOpen] = useState(false);

  const [tapFx, setTapFx] = useState<TapFx[]>([]);

  // avatar name and number modal
  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [bearName, setBearName] = useState('');
  const [bearNumber, setBearNumber] = useState<number | null>(null);
  const [savingName, setSavingName] = useState(false);

  const pointsAvailable = progress?.pointsAvailable ?? 0;
  const eggSpent = progress?.eggSpent ?? 0;
  const avatarSpent = progress?.avatarSpent ?? 0;

  const isHatched = eggSpent >= EGG_COST_TO_HATCH;

  // egg visuals by spent
  const eggSource = useMemo(() => {
    if (eggSpent >= 30) return babyBear;
    if (eggSpent >= 20) return eggHardCracks;
    if (eggSpent >= 10) return eggCracks;
    return eggWhole;
  }, [eggSpent]);

  // bar percent
  const barPercent = useMemo(() => {
    if (!isHatched) {
      const pct = Math.floor((eggSpent / EGG_COST_TO_HATCH) * 100);
      return Math.max(0, Math.min(100, pct));
    }
    const inside = avatarSpent % AVATAR_GROW_COST; // 0..199
    const pct = Math.floor((inside / AVATAR_GROW_COST) * 100);
    return Math.max(0, Math.min(100, pct));
  }, [isHatched, eggSpent, avatarSpent]);

  // bar label and hint
  const barLabel = isHatched ? 'Growth progress' : 'Hatch progress';

  const hintText = useMemo(() => {
    if (!isHatched) return 'Tap the egg to spend points and hatch it.';
    return 'Tap your Bear to spend points and grow.';
  }, [isHatched]);

  const nextStepLabel = isHatched ? 'Next level in' : 'Hatch in';

  const nextStepIn = useMemo(() => {
    if (!isHatched) {
      return Math.max(0, EGG_COST_TO_HATCH - eggSpent);
    }
    const inside = avatarSpent % AVATAR_GROW_COST;
    return Math.max(0, AVATAR_GROW_COST - inside);
  }, [isHatched, eggSpent, avatarSpent]);

  const getTutorialKey = useCallback(async () => {
    const playerId = await SecureStore.getItemAsync('playerId');
    if (playerId && playerId.trim().length > 0)
      return `playerTutorialDone_${playerId}`;
    return 'playerTutorialDone';
  }, []);

  const getHatchedKey = useCallback(async () => {
    const playerId = await SecureStore.getItemAsync('playerId');
    if (playerId && playerId.trim().length > 0)
      return `playerHatchedShown_${playerId}`;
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
      const progData = await res.json().catch(() => ({}));

      if (res.ok) {
        setProgress({
          pointsTotal: progData.pointsTotal ?? 0,
          pointsAvailable: progData.pointsAvailable ?? 0,
          level: progData.level ?? 0,
          eggStage: progData.eggStage ?? 0,
          eggSpent: progData.eggSpent ?? 0,
          avatarSpent: progData.avatarSpent ?? 0,
        });
      } else {
        setProgress(null);
      }

      // profile
      const profRes = await fetch(`${API_URL}/player/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const profData = await profRes.json().catch(() => ({}));

      if (profRes.ok) {
        const p: Profile = {
          hasHatched: !!profData.hasHatched,
          avatarName: profData.avatarName ?? null,
          avatarNumber: profData.avatarNumber ?? null,
        };
        setProfile(p);

        const hatchedNow = (progData?.eggSpent ?? 0) >= 30;
        if (hatchedNow && (!p.avatarName || p.avatarNumber == null)) {
          setNameModalOpen(true);
        }
      } else {
        setProfile(null);
      }

      // check-in today
      const checkRes = await fetch(`${API_URL}/player/checkins/today`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const checkData = await checkRes.json().catch(() => ({}));
      setCheckinDoneToday(checkRes.ok ? !!checkData.done : false);

      // tutorial
      const tutKey = await getTutorialKey();
      const tutDone = await SecureStore.getItemAsync(tutKey);
      setTutorialStep(!tutDone ? 0 : null);
    } catch {
      setProgress(null);
      setProfile(null);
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

  const spawnMinusOne = useCallback((x: number, y: number) => {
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
  }, []);

  // tap egg/bear: spend points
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

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setInfoModal(data?.error ?? `Not enough points (HTTP ${res.status})`);
        return;
      }

      if (data?.progress) {
        setProgress({
          pointsTotal: data.progress.pointsTotal ?? 0,
          pointsAvailable: data.progress.pointsAvailable ?? 0,
          level: data.progress.level ?? 0,
          eggStage: data.progress.eggStage ?? 0,
          eggSpent: data.progress.eggSpent ?? 0,
          avatarSpent: data.progress.avatarSpent ?? 0,
        });
      } else {
        loadHome();
      }
    } catch (e: any) {
      setInfoModal(`Network error: ${e?.message ?? 'Unknown error'}`);
    }
  }, [router, loadHome]);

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

  const suggestedNames = useMemo(
    () => [
      'Storm',
      'Ice',
      'Koda',
      'Blaze',
      'Shadow',
      'Nova',
      'Frost',
      'Rocket',
      'Ace',
      'Thunder',
    ],
    [],
  );

  const surpriseName = useCallback(() => {
    const pick =
      suggestedNames[Math.floor(Math.random() * suggestedNames.length)];
    setBearName(pick);
  }, [suggestedNames]);

  // save avatar name and number
  const saveAvatarIdentity = useCallback(async () => {
    if (!bearName.trim()) {
      setInfoModal('Pick a name for your Bear 🙂');
      return;
    }
    if (bearNumber == null) {
      setInfoModal('Pick a number 🙂');
      return;
    }

    setSavingName(true);
    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        setInfoModal('No token. Please log in again.');
        return;
      }

      const res = await fetch(`${API_URL}/player/avatar/customize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          avatarName: bearName.trim(),
          avatarNumber: bearNumber,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setInfoModal(data?.error ?? `Error saving (HTTP ${res.status})`);
        return;
      }

      setProfile((prev) => ({
        ...(prev ?? {}),
        hasHatched: true,
        avatarName: data.avatarName,
        avatarNumber: data.avatarNumber,
      }));

      setNameModalOpen(false);
    } catch (e: any) {
      setInfoModal(`Network error: ${e?.message ?? 'Unknown error'}`);
    } finally {
      setSavingName(false);
    }
  }, [bearName, bearNumber]);

  if (loading) {
    return (
      <View className='flex-1 bg-[#F0F8FF] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View className='flex-1 bg-[#F0F8FF]'>
      <View className='px-6 pt-20'>
        <AppText weight='bold' className='text-3xl text-black/80'>
          Hi, {firstName}!
        </AppText>

        {profile?.avatarName && profile?.avatarNumber != null && (
          <AppText className='text-black/55 mt-2'>
            {profile.avatarName} #{profile.avatarNumber}
          </AppText>
        )}
      </View>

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
        <View className='flex-row justify-between'>
          <Pressable
            onPress={() =>
              setInfoModal(
                isHatched
                  ? 'Spend points to fill the growth bar and level up.'
                  : 'Spend points to hatch your Bear.',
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
            <AppText className='text-black/70 text-sm'>{nextStepLabel}</AppText>
            <AppText weight='bold' className='text-black/80'>
              {nextStepIn}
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

        <View className='mt-5 items-center'>
          <AppText className='text-black/50'>Points:</AppText>
          <AppText weight='bold' className='text-3xl text-black/80'>
            {pointsAvailable}
          </AppText>
        </View>

        {/* PROGRESS BAR */}
        <View className='mt-4'>
          <View className='flex-row justify-between'>
            <AppText className='text-black/40 text-xs'>{barPercent}%</AppText>
            <AppText className='text-black/40 text-xs'>{barLabel}</AppText>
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
                width: `${barPercent}%`,
                backgroundColor: '#7A72B8',
              }}
            />
          </View>

          <AppText className='text-black/35 text-xs mt-2 text-center'>
            {hintText}
          </AppText>
        </View>

        {/* Egg/Bear */}
        <View className='items-center mt-8'>
          <Pressable
            onPressIn={(e) => {
              if ((progress?.pointsAvailable ?? 0) <= 0) return;
              const { locationX, locationY } = e.nativeEvent;
              spawnMinusOne(locationX, locationY);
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
              style={{ position: 'absolute', inset: 0, zIndex: 10 }}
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
                  outputRange: [0.85, 1.0, 1.05],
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

        {/* Check-in */}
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

      {/* Hurrah modal */}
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
              onPress={() => {
                setHatchedModalOpen(false);
                if (!profile?.avatarName || profile?.avatarNumber == null) {
                  setNameModalOpen(true);
                }
              }}
              style={{
                marginTop: 16,
                backgroundColor: '#7A72B8',
                borderRadius: 999,
                paddingVertical: 10,
                paddingHorizontal: 28,
              }}
            >
              <AppText weight='medium' className='text-white'>
                Next
              </AppText>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Name modal */}
      <Modal visible={nameModalOpen} transparent animationType='fade'>
        <View className='flex-1 bg-black/50 items-center justify-center px-6'>
          <View
            style={{
              backgroundColor: '#F6FAFF',
              borderRadius: 18,
              padding: 18,
              width: '100%',
              maxWidth: 420,
            }}
          >
            <AppText
              weight='semibold'
              className='text-black/90 text-lg text-center'
            >
              Name your Bear 🐻
            </AppText>

            <AppText className='text-black/60 text-center mt-2'>
              Pick a name and your jersey number.
            </AppText>

            <View style={{ marginTop: 14 }}>
              <AppText className='text-black/70 mb-2'>Bear name</AppText>
              <TextInput
                value={bearName}
                onChangeText={setBearName}
                placeholder='e.g. Storm'
                maxLength={20}
                autoCapitalize='words'
                style={{
                  backgroundColor: 'white',
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderWidth: 1,
                  borderColor: 'rgba(0,0,0,0.08)',
                }}
              />

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                <Pressable
                  onPress={surpriseName}
                  style={{
                    backgroundColor: '#BFE7E6',
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                  }}
                >
                  <AppText className='text-black/75'>Surprise me 🎲</AppText>
                </Pressable>

                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  {suggestedNames.slice(0, 4).map((n) => (
                    <Pressable
                      key={n}
                      onPress={() => setBearName(n)}
                      style={{
                        backgroundColor: 'white',
                        borderWidth: 1,
                        borderColor: 'rgba(0,0,0,0.08)',
                        paddingVertical: 8,
                        paddingHorizontal: 12,
                        borderRadius: 999,
                      }}
                    >
                      <AppText className='text-black/70'>{n}</AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            <View style={{ marginTop: 14 }}>
              <AppText className='text-black/70 mb-2'>Jersey number</AppText>

              <ScrollView style={{ maxHeight: 220 }}>
                <View
                  style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
                >
                  {Array.from({ length: 99 }, (_, i) => i + 1).map((n) => {
                    const selected = bearNumber === n;
                    return (
                      <Pressable
                        key={n}
                        onPress={() => setBearNumber(n)}
                        style={{
                          width: '18%',
                          paddingVertical: 10,
                          borderRadius: 12,
                          alignItems: 'center',
                          backgroundColor: selected ? '#7A72B8' : '#FFFFFF',
                          borderWidth: 1,
                          borderColor: selected
                            ? '#7A72B8'
                            : 'rgba(0,0,0,0.08)',
                        }}
                      >
                        <AppText
                          className={selected ? 'text-white' : 'text-black/70'}
                        >
                          {n}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            <Pressable
              onPress={saveAvatarIdentity}
              disabled={savingName}
              style={{
                marginTop: 16,
                backgroundColor: savingName ? '#CAC8DD' : '#7A72B8',
                borderRadius: 999,
                paddingVertical: 12,
                alignItems: 'center',
              }}
            >
              <AppText weight='medium' className='text-white'>
                {savingName ? 'Saving...' : 'Done'}
              </AppText>
            </Pressable>

            <AppText className='text-black/35 text-xs mt-10 text-center'>
              You must choose a name and number to continue.
            </AppText>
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
