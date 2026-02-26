import { JSX, useCallback, useEffect, useMemo, useState } from 'react';
import { View, ActivityIndicator, Pressable } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

type SkillKey = 'skating' | 'stamina' | 'stickSkills' | 'focus';
type Skills = Record<SkillKey, number>;

type Progress = {
  avatarSpent: number;
  eggSpent: number;
  skills: Skills;
  activeSkill: SkillKey;
};

type Profile = {
  avatarName: string | null;
  avatarNumber: number | null;
  hasHatched: boolean;
};

const AVATAR_GROW_COST = 200;

const SKILL_KEYS: SkillKey[] = ['skating', 'stamina', 'stickSkills', 'focus'];

const SKILL_META: Record<
  SkillKey,
  {
    label: string;
    helper: string;
    icon: (props: { size: number; color: string }) => JSX.Element;
  }
> = {
  skating: {
    label: 'Skating',
    helper: 'Speed & edges',
    icon: ({ size, color }) => (
      <MaterialCommunityIcons name={'skate' as any} size={size} color={color} />
    ),
  },
  stamina: {
    label: 'Stamina',
    helper: 'Endurance',
    icon: ({ size, color }) => (
      <Ionicons name='heart-outline' size={size} color={color} />
    ),
  },
  stickSkills: {
    label: 'Stickhandling',
    helper: 'Puck control',
    icon: ({ size, color }) => (
      <MaterialCommunityIcons
        name={'hockey-sticks' as any}
        size={size}
        color={color}
      />
    ),
  },
  focus: {
    label: 'Focus',
    helper: 'Decision making',
    icon: ({ size, color }) => (
      <Ionicons name='eye-outline' size={size} color={color} />
    ),
  },
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export default function PlayerAvatarStatsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        router.replace('/sport-pick');
        return;
      }

      const [pRes, profRes] = await Promise.all([
        fetch(`${API_URL}/player/progress`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/player/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      const pData = await pRes.json().catch(() => ({}));
      const profData = await profRes.json().catch(() => ({}));

      if (pRes.ok) {
        setProgress({
          avatarSpent: pData.avatarSpent ?? 0,
          eggSpent: pData.eggSpent ?? 0,
          activeSkill: (pData.activeSkill ?? 'skating') as SkillKey,
          skills: pData.skills ?? {
            skating: 2,
            stamina: 2,
            stickSkills: 2,
            focus: 2,
          },
        });
      } else setProgress(null);

      if (profRes.ok) {
        setProfile({
          hasHatched: !!profData.hasHatched,
          avatarName: profData.avatarName ?? null,
          avatarNumber: profData.avatarNumber ?? null,
        });
      } else setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const totalSkills = useMemo(() => {
    const s = progress?.skills;
    if (!s) return 0;
    return s.skating + s.stamina + s.stickSkills + s.focus;
  }, [progress?.skills]);

  // growth percent stays
  const growthPercent = useMemo(() => {
    const spent = progress?.avatarSpent ?? 0;
    const inside = spent % AVATAR_GROW_COST;
    return clamp(Math.floor((inside / AVATAR_GROW_COST) * 100), 0, 100);
  }, [progress?.avatarSpent]);

  if (loading) {
    return (
      <View className='flex-1 bg-[#F0F8FF] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View className='flex-1 bg-[#F0F8FF] px-6 pt-16'>
      <AppText weight='bold' className='text-3xl text-black/80'>
        Avatar Stats
      </AppText>

      <View className='mt-3'>
        <AppText className='text-black/60'>
          {profile?.avatarName && profile?.avatarNumber != null
            ? `${profile.avatarName} #${profile.avatarNumber}`
            : 'No avatar name yet'}
        </AppText>

        <AppText className='text-black/45 mt-1'>
          Growth progress: {growthPercent}% (spent: {progress?.avatarSpent ?? 0}
          )
        </AppText>

        <AppText className='text-black/45 mt-1'>
          Total skill points: {totalSkills}
        </AppText>
      </View>

      <View
        className='mt-6 bg-white rounded-3xl'
        style={{
          padding: 18,
          shadowColor: '#000',
          shadowOpacity: 0.06,
          shadowRadius: 10,
          elevation: 3,
        }}
      >
        <AppText weight='semibold' className='text-black/80'>
          Skills
        </AppText>

        <View className='mt-4' style={{ gap: 10 }}>
          {SKILL_KEYS.map((k) => {
            const v = progress?.skills?.[k] ?? 0;
            const isActive = progress?.activeSkill === k;

            const iconColor = isActive ? '#7A72B8' : 'rgba(0,0,0,0.55)';
            const meta = SKILL_META[k];

            return (
              <View
                key={k}
                style={{
                  paddingVertical: 12,
                  paddingHorizontal: 12,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: 'rgba(0,0,0,0.06)',
                  backgroundColor: isActive
                    ? 'rgba(122,114,184,0.10)'
                    : 'white',
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isActive
                          ? 'rgba(122,114,184,0.14)'
                          : 'rgba(0,0,0,0.04)',
                      }}
                    >
                      {meta.icon({ size: 18, color: iconColor })}
                    </View>

                    <View>
                      <AppText className='text-black/80'>{meta.label}</AppText>
                      <AppText className='text-black/45 text-xs mt-0.5'>
                        {meta.helper}
                      </AppText>
                    </View>
                  </View>

                  {/* points */}
                  <AppText weight='semibold' className='text-black/80'>
                    {v}
                  </AppText>
                </View>

                {isActive && (
                  <View
                    style={{
                      marginTop: 10,
                      alignSelf: 'flex-start',
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 999,
                      backgroundColor: 'rgba(122,114,184,0.18)',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Ionicons
                      name='sparkles-outline'
                      size={14}
                      color='#7A72B8'
                    />
                    <AppText className='text-black/55 text-xs'>
                      Active training skill
                    </AppText>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <Pressable
          onPress={() => router.back()}
          style={{
            marginTop: 18,
            backgroundColor: '#7A72B8',
            borderRadius: 999,
            paddingVertical: 12,
            alignItems: 'center',
          }}
        >
          <AppText weight='medium' className='text-white'>
            Back
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
