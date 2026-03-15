import { useCallback, useMemo, useState, useRef, useEffect } from 'react';
import {
  View,
  Pressable,
  ActivityIndicator,
  Text,
  Alert,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useFocusEffect } from '@react-navigation/native';
import { AppText } from '@/components/ui/AppText';
import { trackPlayerEvent } from '@/src/utils/trackPlayerEvent';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

type Rating = 1 | 2 | 3 | 4 | 5;

function RatingRow({
  value,
  onChange,
  disabled,
}: {
  value: Rating | null;
  onChange: (v: Rating) => void;
  disabled?: boolean;
}) {
  return (
    <View className='flex-row justify-center mt-3' style={{ gap: 14 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const selected = value === n;
        return (
          <Pressable
            key={n}
            disabled={disabled}
            onPress={() => onChange(n as Rating)}
            style={{
              width: 18,
              height: 18,
              borderRadius: 9,
              borderWidth: 1.5,
              borderColor: selected ? '#7A72B8' : 'rgba(0,0,0,0.25)',
              backgroundColor: selected ? '#7A72B8' : 'transparent',
              opacity: disabled ? 0.45 : 1,
            }}
          />
        );
      })}
    </View>
  );
}

function Divider() {
  return (
    <View
      style={{
        height: 2,
        backgroundColor: 'rgba(182, 227, 230, 0.9)',
        borderRadius: 2,
        marginVertical: 14,
      }}
    />
  );
}

export default function PlayerCheckinScreen() {
  const router = useRouter();

  const [sleepQuality, setSleepQuality] = useState<Rating | null>(null);
  const [stressLoad, setStressLoad] = useState<Rating | null>(null);
  const [energy, setEnergy] = useState<Rating | null>(null);

  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // if check-in already submitted today
  const [doneToday, setDoneToday] = useState(false);
  const [doneModalOpen, setDoneModalOpen] = useState(false);

  const doneRef = useRef(false);
  useEffect(() => {
    doneRef.current = doneToday;
  }, [doneToday]);

  const checkTodayStatus = useCallback(() => {
    let alive = true;
    const controller = new AbortController();

    (async () => {
      try {
        setChecking(true);

        if (!API_URL) {
          if (alive) setError('API URL missing (check .env)');
          return;
        }

        const token = await SecureStore.getItemAsync('token');
        if (!token) {
          router.replace('/sport-pick');
          return;
        }

        const res = await fetch(`${API_URL}/player/checkins/today`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal as any,
        });

        const data = await res.json().catch(() => ({}));

        if (!alive) return;

        const isDone = !!(res.ok && data?.done);

        if (!isDone && doneRef.current) {
          setSleepQuality(null);
          setStressLoad(null);
          setEnergy(null);
        }

        setDoneToday(isDone);

        if (isDone && !doneRef.current) {
          setDoneModalOpen(true);
        }
      } catch {
        if (alive) setDoneToday(false);
      } finally {
        if (alive) setChecking(false);
      }
    })();

    return () => {
      alive = false;
      controller.abort();
    };
  }, [router]);

  // useFocusEffect(checkTodayStatus);

  useFocusEffect(
    useCallback(() => {
      void trackPlayerEvent('checkin_opened', 'player-checkin');
      return checkTodayStatus();
    }, [checkTodayStatus]),
  );

  const canSave = useMemo(() => {
    return (
      sleepQuality != null &&
      stressLoad != null &&
      energy != null &&
      !saving &&
      !doneToday &&
      !checking
    );
  }, [sleepQuality, stressLoad, energy, saving, doneToday, checking]);

  async function save() {
    setError(null);

    if (!API_URL) {
      setError('API URL missing (check .env)');
      return;
    }

    if (doneToday) {
      setDoneModalOpen(true);
      return;
    }

    if (!sleepQuality || !stressLoad || !energy) {
      setError('Please answer all 3 questions.');
      return;
    }

    setSaving(true);
    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        router.replace('/sport-pick');
        return;
      }

      const res = await fetch(`${API_URL}/player/checkins`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sleepQuality,
          stressLoad,
          energy,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 409) {
          setDoneToday(true);
          setDoneModalOpen(true);
          return;
        }
        setError(data?.error ?? 'Failed to save check-in');
        return;
      }

      setDoneToday(true);

      setSleepQuality(null);
      setStressLoad(null);
      setEnergy(null);

      Alert.alert('Saved!', 'You earned +10 points 🎉', [
        {
          text: 'OK',
          onPress: () => router.replace('/(playerTabs)/player-home'),
        },
      ]);
    } catch {
      setError('Network error (backend not running?)');
    } finally {
      setSaving(false);
    }
  }

  if (checking) {
    return (
      <View className='flex-1 bg-[#F0F8FF] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  const inputsDisabled = doneToday;

  return (
    <View className='flex-1 bg-[#F0F8FF]'>
      {/* Header */}
      <View
        className='px-6 pt-20 pb-4'
        style={{
          backgroundColor: '#FAFFFF',
          borderBottomLeftRadius: 40,
          borderBottomRightRadius: 40,
        }}
      >
        <View className='flex-row items-center'>
          <Pressable
            onPress={() => router.back()}
            className='w-10 h-10 items-center justify-center'
          >
            <Text style={{ fontSize: 22 }}>←</Text>
          </Pressable>

          <View className='flex-1 items-center'>
            <AppText weight='bold' className='text-3xl text-black/80'>
              Today&apos;s check-in
            </AppText>
          </View>
          <View className='w-10 h-10' />
        </View>

        <AppText className='text-center text-black/60 mt-2'>
          Answer 3 quick questions to get points
        </AppText>
      </View>

      {/* Card */}
      <View className='flex-1 px-6 pt-6'>
        <View
          className='bg-white rounded-3xl px-5 pt-5 pb-6'
          style={{
            shadowColor: '#000',
            shadowOpacity: 0.06,
            shadowRadius: 10,
            elevation: 3,
            opacity: inputsDisabled ? 0.92 : 1,
          }}
        >
          {/* My stats button */}
          <View className='flex-row justify-end'>
            <Pressable
              onPress={() => router.push('/(playerTabs)/player-stats')}
              style={{
                backgroundColor: '#BFE7E6',
                paddingVertical: 10,
                paddingHorizontal: 18,
                borderRadius: 999,
              }}
            >
              <AppText className='text-black/70'>My stats</AppText>
            </Pressable>
          </View>

          {/* Sleep */}
          <View className='mt-4 items-center'>
            <AppText weight='semibold' className='text-black/80'>
              Sleep 😴
            </AppText>
            <AppText className='text-black/50 mt-1'>
              How well did you sleep?
            </AppText>

            <View className='flex-row justify-center mt-3' style={{ gap: 18 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <AppText key={n} className='text-black/70'>
                  {n}
                </AppText>
              ))}
            </View>

            <RatingRow
              value={sleepQuality}
              onChange={setSleepQuality}
              disabled={inputsDisabled}
            />

            <View className='flex-row justify-between w-full mt-2 px-2'>
              <AppText className='text-black/35 text-xs'>1 = very bad</AppText>
              <AppText className='text-black/35 text-xs'>5 = great</AppText>
            </View>
          </View>

          <Divider />

          {/* Stress */}
          <View className='items-center'>
            <AppText weight='semibold' className='text-black/80'>
              Stress 😣
            </AppText>
            <AppText className='text-black/50 mt-1 text-center'>
              How stressed do you feel right now (school, home)?
            </AppText>

            <View className='flex-row justify-center mt-3' style={{ gap: 18 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <AppText key={n} className='text-black/70'>
                  {n}
                </AppText>
              ))}
            </View>

            <RatingRow
              value={stressLoad}
              onChange={setStressLoad}
              disabled={inputsDisabled}
            />

            <View className='flex-row justify-between w-full mt-2 px-2'>
              <AppText className='text-black/35 text-xs'>
                1 = totally relaxed
              </AppText>
              <AppText className='text-black/35 text-xs'>
                5 = very stressed
              </AppText>
            </View>
          </View>

          <Divider />

          {/* Energy */}
          <View className='items-center'>
            <AppText weight='semibold' className='text-black/80'>
              Energy 🔋
            </AppText>
            <AppText className='text-black/50 mt-1'>
              How much energy do you have right now?
            </AppText>

            <View className='flex-row justify-center mt-3' style={{ gap: 18 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <AppText key={n} className='text-black/70'>
                  {n}
                </AppText>
              ))}
            </View>

            <RatingRow
              value={energy}
              onChange={setEnergy}
              disabled={inputsDisabled}
            />

            <View className='flex-row justify-between w-full mt-2 px-2'>
              <AppText className='text-black/35 text-xs'>
                1 = totally drained
              </AppText>
              <AppText className='text-black/35 text-xs'>
                5 = full of energy
              </AppText>
            </View>
          </View>

          {!!error && (
            <AppText className='text-[#FF3B30] mt-5 text-center'>
              {error}
            </AppText>
          )}

          {/* Save button */}
          <Pressable
            disabled={!canSave}
            onPress={save}
            className='rounded-full items-center mt-6'
            style={{
              backgroundColor: canSave ? '#7A72B8' : '#CAC8DD',
              paddingVertical: 16,
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? (
              <ActivityIndicator />
            ) : (
              <AppText className='text-black/70'>
                {doneToday ? 'Done for today' : 'Save'}
              </AppText>
            )}
          </Pressable>
        </View>
      </View>

      {/* DONE TODAY MODAL */}
      <Modal visible={doneModalOpen} transparent animationType='fade'>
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
              Check-in is done for today
            </AppText>

            <AppText className='text-black/70 mt-3 text-center'>
              Remember to check-in tomorrow to get more points.
            </AppText>

            <Pressable
              onPress={() => setDoneModalOpen(false)}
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
    </View>
  );
}
