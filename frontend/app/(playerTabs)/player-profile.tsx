import { useCallback, useState } from 'react';
import { Pressable, View, ActivityIndicator } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { trackPlayerEvent } from '../../src/utils/trackPlayerEvent';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

type ProfileData = {
  firstName: string;
  lastName: string;
  teamName: string;
  ageGroup: string | null;
};

export default function PlayerProfileScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [profile, setProfile] = useState<ProfileData>({
    firstName: '',
    lastName: '',
    teamName: '',
    ageGroup: null,
  });

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);

      const storedFirstName =
        (await SecureStore.getItemAsync('playerFirstName')) ?? '';
      const storedLastName =
        (await SecureStore.getItemAsync('playerLastName')) ?? '';
      const token = await SecureStore.getItemAsync('token');

      setProfile((prev) => ({
        ...prev,
        firstName: storedFirstName,
        lastName: storedLastName,
      }));

      if (!API_URL || !token) {
        setLoading(false);
        return;
      }

      const res = await fetch(`${API_URL}/player/profile`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (res.ok) {
        setProfile({
          firstName: data.firstName ?? storedFirstName,
          lastName: data.lastName ?? storedLastName,
          teamName: data.teamName ?? '',
          ageGroup: data.ageGroup ?? null,
        });
      }
    } catch (e) {
      console.log('Profile load error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void trackPlayerEvent('profile_opened', 'player-profile');
      void loadProfile();
    }, [loadProfile]),
  );

  async function logoutPlayer() {
    setLogoutLoading(true);

    try {
      await SecureStore.deleteItemAsync('token');
      await SecureStore.deleteItemAsync('role');
      router.replace('/player-login');
    } finally {
      setLogoutLoading(false);
    }
  }

  if (loading) {
    return (
      <View className='flex-1 items-center justify-center bg-[#F0F8FF]'>
        <ActivityIndicator />
      </View>
    );
  }

  const fullName =
    `${profile.firstName} ${profile.lastName}`.trim() || 'Player';

  return (
    <View className='flex-1 bg-[#F0F8FF] px-6 pt-20'>
      <AppText weight='bold' className='text-3xl text-black/80'>
        My profile
      </AppText>

      <View className='bg-white rounded-3xl px-6 py-6 mt-8'>
        <AppText className='text-black/45 text-sm'>Name</AppText>
        <AppText weight='bold' className='text-2xl mt-1 text-[#1A1A1A]'>
          {fullName}
        </AppText>

        <View className='mt-6'>
          <AppText className='text-black/45 text-sm'>Team</AppText>
          <AppText weight='semibold' className='text-xl mt-1 text-[#1A1A1A]'>
            {profile.teamName || '—'}
          </AppText>

          {!!profile.ageGroup && (
            <AppText className='text-black/55 mt-1 text-base'>
              {profile.ageGroup}
            </AppText>
          )}
        </View>
      </View>

      <Pressable
        disabled={logoutLoading}
        onPress={logoutPlayer}
        className='rounded-full py-5 items-center mt-6'
        style={{
          backgroundColor: '#7A72B8',
          opacity: logoutLoading ? 0.7 : 1,
        }}
      >
        {logoutLoading ? (
          <ActivityIndicator />
        ) : (
          <AppText
            className='text-[#FF3B30] text-lg'
            style={{
              color: '#FFFFFF',
            }}
          >
            Log out
          </AppText>
        )}
      </Pressable>
    </View>
  );
}
