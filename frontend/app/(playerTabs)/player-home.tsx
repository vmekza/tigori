import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  Pressable,
  View,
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
import LottieView from 'lottie-react-native';
import Svg, {
  Circle,
  G,
  Text as SvgText,
  Image as SvgImage,
} from 'react-native-svg';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

const eggWholeAnim = require('../../assets/lottie/egg-sway.json');
const eggHatchingAnim = require('../../assets/lottie/egg-hatching.json');
const babyBearAnim = require('../../assets/lottie/baby-bear.json');
const babyBearSpeedAnim = require('../../assets/lottie/baby-bear-speed.json');
const puckImg = require('../../assets/images/puck.png');

type SkillKey = 'skating' | 'stamina' | 'stickSkills' | 'focus';

type AvatarSkills = {
  skating: number;
  stamina: number;
  stickSkills: number;
  focus: number;
};

type Progress = {
  pointsTotal: number;
  pointsAvailable: number;
  level: number;
  eggStage: number;
  eggSpent: number;

  // spent after hatch
  avatarSpent: number;

  skills: AvatarSkills;
  activeSkill: SkillKey;
};

type Profile = {
  hasHatched: boolean;
  avatarName: string | null;
  avatarNumber: number | null;
};

const EGG_COST_TO_HATCH = 30;
const AVATAR_GROW_COST = 200;
const HATCH_TOTAL_FRAMES = 85;

const STAGE_1_FRAME = 8;
const STAGE_2_FRAME = 22;
const STAGE_3_FROM_FRAME = 22;
const STAGE_3_TO_FRAME = 85;

type TapFx = {
  id: string;
  x: number;
  y: number;
  anim: Animated.Value;
};

// progress ring with moving puck
function CircularProgressWithPuck(props: {
  percent: number;
  size: number;
  stroke: number;
  puckSize?: number;
}) {
  const { percent, size, stroke, puckSize = 28 } = props;

  const clamped = Math.max(0, Math.min(100, percent));

  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;

  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference - (clamped / 100) * circumference;

  // puck angle: start at top (-90°)
  const angleDeg = (clamped / 100) * 360 - 90;
  const angleRad = (angleDeg * Math.PI) / 180;

  const puckX = cx + r * Math.cos(angleRad);
  const puckY = cy + r * Math.sin(angleRad);

  const label = `${Math.round(clamped)}%`;

  const labelOffset = puckSize / 2 + 10;

  const dx = puckX - cx;
  const dy = puckY - cy;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;

  const ux = dx / len;
  const uy = dy / len;

  const labelX = puckX - ux * labelOffset;
  const labelY = puckY - uy * labelOffset + 4;

  return (
    <Svg width={size} height={size}>
      {/* track */}
      <Circle
        cx={cx}
        cy={cy}
        r={r}
        stroke={'rgba(0,0,0,0.10)'}
        strokeWidth={stroke}
        fill='transparent'
      />

      {/* progress */}
      <Circle
        cx={cx}
        cy={cy}
        r={r}
        stroke={'#7A72B8'}
        strokeWidth={stroke}
        fill='transparent'
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={dashOffset}
        strokeLinecap='round'
        rotation={-90}
        origin={`${cx}, ${cy}`}
      />

      {/* puck + percent */}
      {/* <G>
        <SvgImage
          x={puckX - puckSize / 2}
          y={puckY - puckSize / 2}
          width={puckSize}
          height={puckSize}
          href={puckImg}
          preserveAspectRatio='xMidYMid slice'
        />
        <SvgText
          x={puckX - puckSize / 80}
          y={puckY - puckSize / 3}
          fontSize={12}
          fontWeight='700'
          fill={'#111d35'}
          textAnchor='middle'
        >
          {label}
        </SvgText>
      </G> */}
      <G>
        <SvgImage
          x={puckX - puckSize / 2}
          y={puckY - puckSize / 2}
          width={puckSize}
          height={puckSize}
          href={puckImg}
          preserveAspectRatio='xMidYMid slice'
        />

        <SvgText
          x={labelX}
          y={labelY}
          fontSize={12}
          fontWeight='700'
          fill={'#111d35'}
          textAnchor='middle'
        >
          {label}
        </SvgText>
      </G>
    </Svg>
  );
}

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

  // animation mode
  const [bearMode, setBearMode] = useState<'idle' | 'speed'>('idle');
  const [bearAnimKey, setBearAnimKey] = useState(0);
  const speedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pointsAvailable = progress?.pointsAvailable ?? 0;
  const eggSpent = progress?.eggSpent ?? 0;
  const avatarSpent = progress?.avatarSpent ?? 0;

  const skills: AvatarSkills =
    progress?.skills ??
    ({ skating: 2, stamina: 2, stickSkills: 2, focus: 2 } as AvatarSkills);

  const activeSkill: SkillKey = (progress?.activeSkill ??
    'skating') as SkillKey;

  const eggRef = useRef<LottieView>(null);
  const prevEggStageRef = useRef<number | null>(null);

  const [showBear, setShowBear] = useState(false);
  const [eggProgress, setEggProgress] = useState(0);
  const [eggSegmentToPlay, setEggSegmentToPlay] = useState<{
    from: number;
    to: number;
  } | null>(null);

  const isHatched = showBear;
  const canOpenAvatarStats = showBear && !hatchedModalOpen && !nameModalOpen;

  const eggVisualStage = useMemo(() => {
    if (eggSpent >= 30) return 3;
    if (eggSpent >= 20) return 2;
    if (eggSpent >= 10) return 1;
    return 0;
  }, [eggSpent]);

  // if not hatched, always idle
  useEffect(() => {
    if (!isHatched) {
      setBearMode('idle');
      setBearAnimKey((k) => k + 1);
    }
  }, [isHatched]);

  // egg changes
  useEffect(() => {
    if (!progress) return;

    const ref = eggRef.current;

    // just show saved visual state
    if (prevEggStageRef.current === null) {
      prevEggStageRef.current = eggVisualStage;

      if (eggVisualStage >= 3) {
        setShowBear(true);
        setEggSegmentToPlay(null);
        return;
      }

      setShowBear(false);
      setEggSegmentToPlay(null);
      if (eggVisualStage === 0) {
        setEggProgress(0);
      } else if (eggVisualStage === 1) {
        setEggProgress(STAGE_1_FRAME / HATCH_TOTAL_FRAMES);
      } else if (eggVisualStage === 2) {
        setEggProgress(STAGE_2_FRAME / HATCH_TOTAL_FRAMES);
      }
      return;
    }

    // no stage change
    if (prevEggStageRef.current === eggVisualStage) return;

    // stage changed during this session
    prevEggStageRef.current = eggVisualStage;

    if (!ref) return;

    if (eggVisualStage === 1) {
      setShowBear(false);
      setEggSegmentToPlay({ from: 0, to: STAGE_1_FRAME });
      ref.play(0, STAGE_1_FRAME);
    } else if (eggVisualStage === 2) {
      setShowBear(false);
      setEggSegmentToPlay({ from: STAGE_1_FRAME, to: STAGE_2_FRAME });
      ref.play(STAGE_1_FRAME, STAGE_2_FRAME);
    } else if (eggVisualStage === 3) {
      setShowBear(false);
      setEggSegmentToPlay({ from: STAGE_3_FROM_FRAME, to: STAGE_3_TO_FRAME });
      ref.play(STAGE_3_FROM_FRAME, STAGE_3_TO_FRAME);
    }
  }, [eggVisualStage, progress]);

  // avatar speed animation
  const keepBearInSpeed = useCallback(() => {
    setBearMode((prev) => {
      if (prev === 'speed') return prev;
      setBearAnimKey((k) => k + 1);
      return 'speed';
    });
    if (speedTimeoutRef.current) {
      clearTimeout(speedTimeoutRef.current);
    }

    speedTimeoutRef.current = setTimeout(() => {
      setBearMode('idle');
      setBearAnimKey((k) => k + 1);
      speedTimeoutRef.current = null;
    }, 1200);
  }, []);

  useEffect(() => {
    return () => {
      if (speedTimeoutRef.current) {
        clearTimeout(speedTimeoutRef.current);
      }
    };
  }, []);

  // % ring
  const ringPercent = useMemo(() => {
    if (!isHatched) {
      const pct = Math.floor((eggSpent / EGG_COST_TO_HATCH) * 100);
      return Math.max(0, Math.min(100, pct));
    }
    const inside = avatarSpent % AVATAR_GROW_COST;
    const pct = Math.floor((inside / AVATAR_GROW_COST) * 100);
    return Math.max(0, Math.min(100, pct));
  }, [isHatched, eggSpent, avatarSpent]);

  const nextStepIn = useMemo(() => {
    if (!isHatched) return Math.max(0, EGG_COST_TO_HATCH - eggSpent);
    const inside = avatarSpent % AVATAR_GROW_COST;
    return Math.max(0, AVATAR_GROW_COST - inside);
  }, [isHatched, eggSpent, avatarSpent]);

  const hintText = useMemo(() => {
    if (!isHatched) return 'Tap to hatch your Bear';
    return 'Choose a skill, then tap your avatar to train it';
  }, [isHatched]);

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
    prevEggStageRef.current = null;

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
          skills: progData.skills ?? {
            skating: 2,
            stamina: 2,
            stickSkills: 2,
            focus: 2,
          },
          activeSkill: (progData.activeSkill ?? 'skating') as SkillKey,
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

  // choose active skill (after hatch)
  const setSkill = useCallback(
    async (skill: SkillKey) => {
      try {
        const token = await SecureStore.getItemAsync('token');
        if (!token) {
          router.replace('/sport-pick');
          return;
        }

        const res = await fetch(`${API_URL}/player/avatar/active-skill`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ skill }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setInfoModal(data?.error ?? `Error (HTTP ${res.status})`);
          return;
        }

        setProgress((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            activeSkill: (data.activeSkill ?? skill) as SkillKey,
            skills: data.skills ?? prev.skills,
          };
        });
      } catch (e: any) {
        setInfoModal(`Network error: ${e?.message ?? 'Unknown error'}`);
      }
    },
    [router],
  );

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
        setProgress((prev) => ({
          pointsTotal: data.progress.pointsTotal ?? prev?.pointsTotal ?? 0,
          pointsAvailable:
            data.progress.pointsAvailable ?? prev?.pointsAvailable ?? 0,
          level: data.progress.level ?? prev?.level ?? 0,
          eggStage: data.progress.eggStage ?? prev?.eggStage ?? 0,
          eggSpent: data.progress.eggSpent ?? prev?.eggSpent ?? 0,
          avatarSpent: data.progress.avatarSpent ?? prev?.avatarSpent ?? 0,
          skills: data.progress.skills ?? prev?.skills ?? skills,
          activeSkill: (data.progress.activeSkill ??
            prev?.activeSkill ??
            'skating') as SkillKey,
        }));
      } else {
        loadHome();
      }
    } catch (e: any) {
      setInfoModal(`Network error: ${e?.message ?? 'Unknown error'}`);
    }
  }, [router, loadHome, skills]);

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

  const pickNameForMe = useCallback(() => {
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

  const skillButtons: { key: SkillKey; label: string }[] = [
    { key: 'skating', label: 'Skating' },
    { key: 'stamina', label: 'Stamina' },
    { key: 'stickSkills', label: 'Stick' },
    { key: 'focus', label: 'Focus' },
  ];

  const ringSize = 260;
  const ringStroke = 14;

  if (loading) {
    return (
      <View className='flex-1 bg-[#F0F8FF] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View className='flex-1 bg-[#F0F8FF]'>
      {/* TOP BAR */}
      <View className='px-6 pt-16'>
        <View className='flex-row items-center justify-between'>
          <View>
            <AppText weight='bold' className='text-3xl text-black/80'>
              Hi, {firstName}!
            </AppText>

            {profile?.avatarName && profile?.avatarNumber != null && (
              <AppText className='text-black/55 mt-1'>
                {profile.avatarName} #{profile.avatarNumber}
              </AppText>
            )}
          </View>

          {/* Stats button */}
          <Pressable
            onPress={() => {
              if (!canOpenAvatarStats) {
                setInfoModal('Hatch your Bear to unlock Avatar Stats.');
                return;
              }

              router.push('/(playerTabs)/player-avatar-stats');
            }}
            style={{
              backgroundColor: canOpenAvatarStats ? '#BFE7E6' : '#E5E7EB',
              paddingVertical: 12,
              paddingHorizontal: 16,
              borderRadius: 999,
              opacity: canOpenAvatarStats ? 1 : 0.7,
            }}
          >
            <AppText className='text-black/75'>Avatar stats</AppText>
          </Pressable>
        </View>

        {/* Points row */}
        <View
          style={{
            marginTop: 14,
            backgroundColor: 'white',
            borderRadius: 18,
            paddingVertical: 12,
            paddingHorizontal: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            shadowColor: '#000',
            shadowOpacity: 0.05,
            shadowRadius: 10,
            elevation: 2,
          }}
        >
          <View>
            <AppText className='text-black/45 text-xs'>
              Points available
            </AppText>
            <AppText weight='bold' className='text-black/80 text-2xl'>
              {pointsAvailable}
            </AppText>
          </View>

          <Pressable
            onPress={() =>
              setInfoModal(
                !isHatched
                  ? 'Tap to spend points and hatch your Bear.'
                  : 'Choose a skill and tap to train it.',
              )
            }
            style={{
              backgroundColor: '#F3F6FF',
              borderRadius: 999,
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.06)',
            }}
          >
            <AppText className='text-black/70 text-xs'>
              Next level in {nextStepIn} points
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* CENTER AREA */}
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 16,
          paddingTop: 10,
        }}
      >
        {/* Skill picker */}
        {isHatched && (
          <View
            style={{
              width: '100%',
              maxWidth: 420,
              marginBottom: 14,
              backgroundColor: 'white',
              borderRadius: 22,
              padding: 14,
              shadowColor: '#000',
              shadowOpacity: 0.05,
              shadowRadius: 10,
              elevation: 2,
            }}
          >
            <AppText
              className='text-black/60 text-center'
              style={{ marginBottom: 10 }}
            >
              Training today
            </AppText>

            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 10,
                justifyContent: 'center',
              }}
            >
              {skillButtons.map((b) => {
                const selected = activeSkill === b.key;
                return (
                  <Pressable
                    key={b.key}
                    onPress={() => setSkill(b.key)}
                    style={{
                      minWidth: '46%',
                      backgroundColor: selected ? '#7A72B8' : '#FFFFFF',
                      borderRadius: 16,
                      paddingVertical: 12,
                      paddingHorizontal: 12,
                      borderWidth: 1,
                      borderColor: selected ? '#7A72B8' : 'rgba(0,0,0,0.08)',
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <AppText
                        className={selected ? 'text-white' : 'text-black/75'}
                      >
                        {b.label}
                      </AppText>

                      <AppText
                        weight='bold'
                        className={selected ? 'text-white' : 'text-black/70'}
                      >
                        {skills[b.key]}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* Avatar and progress bar */}
        <View
          style={{
            width: ringSize,
            height: ringSize,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View style={{ position: 'absolute' }}>
            <CircularProgressWithPuck
              percent={ringPercent}
              size={ringSize}
              stroke={ringStroke}
              puckSize={28}
            />
          </View>

          <Pressable
            onPressIn={(e) => {
              if ((progress?.pointsAvailable ?? 0) <= 0) return;

              // switch to speed when hatched and tap happens
              if (isHatched) {
                keepBearInSpeed();
              }

              const { locationX, locationY } = e.nativeEvent;
              spawnMinusOne(locationX, locationY);
            }}
            onPress={tapEgg}
            style={{
              width: ringSize - 44,
              height: ringSize - 44,
              borderRadius: (ringSize - 44) / 2,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(0,0,0,0.03)',
            }}
          >
            {/* -1 fx */}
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

            {/* Egg or Bear */}
            {showBear ? (
              <LottieView
                key={`bear-${bearMode}-${bearAnimKey}`}
                source={bearMode === 'idle' ? babyBearAnim : babyBearSpeedAnim}
                autoPlay
                loop={true}
                resizeMode='contain'
                style={{ width: 170, height: 210 }}
              />
            ) : eggVisualStage === 0 ? (
              <LottieView
                source={eggWholeAnim}
                autoPlay
                loop
                resizeMode='contain'
                style={{ width: 170, height: 210 }}
              />
            ) : (
              <LottieView
                ref={eggRef}
                source={eggHatchingAnim}
                progress={eggSegmentToPlay ? undefined : eggProgress}
                autoPlay={false}
                loop={false}
                resizeMode='contain'
                style={{ width: 170, height: 210 }}
                onAnimationFinish={() => {
                  if (eggVisualStage === 1) {
                    setEggProgress(STAGE_1_FRAME / HATCH_TOTAL_FRAMES);
                    setEggSegmentToPlay(null);
                  } else if (eggVisualStage === 2) {
                    setEggProgress(STAGE_2_FRAME / HATCH_TOTAL_FRAMES);
                    setEggSegmentToPlay(null);
                  } else if (eggVisualStage === 3) {
                    setEggSegmentToPlay(null);
                    setShowBear(true);
                  }
                }}
              />
            )}
          </Pressable>
        </View>

        <AppText className='text-black/40 text-xs mt-4 text-center'>
          {hintText}
        </AppText>
      </View>

      {/* BOTTOM */}
      <View style={{ paddingHorizontal: 24, paddingBottom: 22, paddingTop: 6 }}>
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
            backgroundColor: checkinDoneToday ? '#CAC8DD' : '#7A72B8',
            borderRadius: 999,
            paddingVertical: 18,
            alignItems: 'center',
            shadowColor: '#000',
            shadowOpacity: 0.08,
            shadowRadius: 12,
            elevation: 4,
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
              Name your Bear
            </AppText>

            <AppText className='text-black/60 text-center mt-2'>
              Type your own name or tap the button to get one.
            </AppText>

            <View style={{ marginTop: 14 }}>
              <AppText className='text-black/70 mb-2'>Bear name</AppText>
              <TextInput
                value={bearName}
                onChangeText={setBearName}
                placeholder='Enter a name'
                placeholderTextColor='#989a9c'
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

              <View style={{ marginTop: 10, alignItems: 'center' }}>
                <Pressable
                  onPress={pickNameForMe}
                  style={{
                    backgroundColor: '#BFE7E6',
                    paddingVertical: 10,
                    paddingHorizontal: 18,
                    borderRadius: 999,
                  }}
                >
                  <AppText className='text-black/75'>
                    Pick a name for me
                  </AppText>
                </Pressable>
              </View>
            </View>

            <View style={{ marginTop: 14 }}>
              <AppText className='text-black/70 mb-2'>Jersey number</AppText>

              <ScrollView style={{ maxHeight: 220 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  {Array.from({ length: 99 }, (_, i) => i + 1).map((n) => {
                    const selected = bearNumber === n;
                    return (
                      <Pressable
                        key={n}
                        onPress={() => setBearNumber(n)}
                        style={{
                          width: '18.5%',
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
