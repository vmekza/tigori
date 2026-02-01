import { Pressable, View, ActivityIndicator } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';
import { useState } from 'react';

export default function PlayerProfileScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function logoutPlayer() {
    setLoading(true);

    try {
      // auth
      await SecureStore.deleteItemAsync('token');
      await SecureStore.deleteItemAsync('role');

      // player profile cache
      await SecureStore.deleteItemAsync('playerJoinCode');
      await SecureStore.deleteItemAsync('playerFirstName');
      await SecureStore.deleteItemAsync('playerLastName');

      // egg state
      await SecureStore.deleteItemAsync('playerEggPicked');
      await SecureStore.deleteItemAsync('playerEggKey');
      await SecureStore.deleteItemAsync('playerEggLocked');

      // (playerId)
      await SecureStore.deleteItemAsync('playerId');

      router.replace('/sport-pick');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View className='flex-1 bg-[#F0F8FF] px-6 pt-20'>
      <AppText weight='bold' className='text-2xl'>
        Profile
      </AppText>

      <AppText className='mt-2 text-black/60'>
        Test build: you can log out to create a new player.
      </AppText>

      <Pressable
        disabled={loading}
        onPress={logoutPlayer}
        className='rounded-full py-5 items-center mt-10'
        style={{ backgroundColor: '#FF3B30', opacity: loading ? 0.7 : 1 }}
      >
        {loading ? (
          <ActivityIndicator />
        ) : (
          <AppText weight='medium' className='text-white text-lg'>
            Log out
          </AppText>
        )}
      </Pressable>
    </View>
  );
}
