import { useEffect, useMemo, useState } from 'react';
import { Pressable, View, Image, ActivityIndicator, Modal } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

const eggPlaceholder = require('../../assets/images/egg-placeholder.png');

type Progress = {
  pointsTotal: number;
  pointsAvailable: number;
  level: number;
  eggStage: number;
};

export default function PlayerHomeScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<Progress | null>(null);

  const [firstName, setFirstName] = useState<string>('Player');
  const [infoModal, setInfoModal] = useState<string | null>(null);

  // ✅ tutorial
  const [tutorialStep, setTutorialStep] = useState<number | null>(null);

  // ✅ NEW: check-in status for today
  const [checkinDoneToday, setCheckinDoneToday] = useState(false);
  const [checkinDoneModal, setCheckinDoneModal] = useState(false);

  // Next level (пока оставляю твою логику как есть — ты просила не прыгать)
  const nextLevelIn = useMemo(() => {
    if (!progress) return 0;
    return Math.max(0, 20 - progress.pointsTotal);
  }, [progress]);

  useEffect(() => {
    async function boot() {
      try {
        const storedName = await SecureStore.getItemAsync('playerFirstName');
        if (storedName) setFirstName(storedName);

        const token = await SecureStore.getItemAsync('token');
        if (!token) {
          router.replace('/sport-pick');
          return;
        }

        // ---- 1) progress ----
        const res = await fetch(`${API_URL}/player/progress`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();

        if (res.ok) {
          setProgress(data);
        } else {
          setProgress(null);
        }

        // ---- 2) check-in today ----
        const checkRes = await fetch(`${API_URL}/player/checkins/today`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const checkData = await checkRes.json();

        if (checkRes.ok) {
          setCheckinDoneToday(!!checkData.done);
        } else {
          // если вдруг endpoint недоступен — не блокируем кнопку
          setCheckinDoneToday(false);
        }

        // ---- tutorial only once ----
        const tutDone = await SecureStore.getItemAsync('playerTutorialDone');
        if (!tutDone) {
          setTutorialStep(0);
        }
      } catch {
        setProgress(null);
        setCheckinDoneToday(false);
      } finally {
        setLoading(false);
      }
    }

    boot();
  }, [router]);

  async function nextTutorial() {
    setTutorialStep((prev) => {
      if (prev == null) return null;
      return prev + 1;
    });
  }

  async function finishTutorial() {
    await SecureStore.setItemAsync('playerTutorialDone', 'yes');
    setTutorialStep(null);
  }

  if (loading) {
    return (
      <View className='flex-1 bg-[#F0F8FF] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  const points = progress?.pointsAvailable ?? 10;
  const levelProgressPercent = 0;

  return (
    <View className='flex-1 bg-[#F0F8FF]'>
      <View className='px-6 pt-20'>
        <AppText weight='bold' className='text-3xl text-black/80'>
          Hi, {firstName}!
        </AppText>
      </View>

      {/* Background card*/}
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
        {/* top mini buttons */}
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
              justifyContent: 'center',
            }}
          >
            <AppText className='text-black/70'>Stats</AppText>
          </Pressable>
        </View>

        {/* Points row */}
        <View className='mt-5 items-center'>
          <AppText className='text-black/50'>Points:</AppText>
          <AppText weight='bold' className='text-3xl text-black/80'>
            {points}
          </AppText>
        </View>

        {/* Progress bar */}
        <View className='mt-4'>
          <View className='flex-row justify-between items-center'>
            <AppText className='text-black/40 text-xs'>
              {levelProgressPercent}%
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
                width: `${levelProgressPercent}%`,
                backgroundColor: '#7A72B8',
              }}
            />
          </View>
        </View>

        {/* Egg */}
        <View className='items-center mt-8'>
          <Pressable
            onPress={() =>
              setInfoModal('The egg will hatch when you collect enough points.')
            }
            style={{
              width: 240,
              height: 240,
              borderRadius: 120,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(0,0,0,0.03)',
            }}
          >
            <Image
              source={eggPlaceholder}
              style={{ width: 170, height: 210 }}
              resizeMode='contain'
            />
          </Pressable>
        </View>

        {/* ✅ Check-in button (disabled if already done today) */}
        <Pressable
          disabled={checkinDoneToday}
          onPress={() => {
            if (checkinDoneToday) {
              setCheckinDoneModal(true);
              return;
            }
            router.push('/(playerTabs)/player-checkin');
          }}
          style={{
            marginTop: 20,
            backgroundColor: checkinDoneToday ? '#CAC8DD' : '#7A72B8',
            borderRadius: 999,
            paddingVertical: 18,
            alignItems: 'center',
            opacity: checkinDoneToday ? 0.85 : 1,
          }}
        >
          <AppText weight='medium' className='text-white text-lg'>
            {checkinDoneToday ? "Today's check-in done" : "Do today's check-in"}
          </AppText>
        </Pressable>
      </View>

      {/* popup info window */}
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

      {/* ✅ modal: already done today */}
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

      {/* one-time tutorial overlay */}
      <Modal visible={tutorialStep !== null} transparent animationType='fade'>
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
            <AppText className='text-center text-black/80'>
              {tutorialStep === 0 &&
                'The egg will hatch when you collect enough points.'}
              {tutorialStep === 1 && 'Tap the egg to hatch it.'}
              {tutorialStep === 2 &&
                'Fill a short check-in to earn more points.'}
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
