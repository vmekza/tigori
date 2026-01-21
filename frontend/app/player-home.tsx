import { View, Pressable } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';

export default function PlayerHomeScreen() {
  const router = useRouter();

  async function logout() {
    await SecureStore.deleteItemAsync('token');
    await SecureStore.deleteItemAsync('role');

    // optional: для теста лучше очищать и яйцо тоже
    await SecureStore.deleteItemAsync('playerEggPicked');
    await SecureStore.deleteItemAsync('playerEggKey');

    router.replace('/sport-pick');
  }

  return (
    <View className='flex-1 bg-[#F0F8FF] px-6 pt-20'>
      <AppText weight='bold' className='text-3xl'>
        Player Home
      </AppText>

      <AppText className='mt-2 text-black/60'>
        Here will be Check-in + Progress.
      </AppText>

      <Pressable
        onPress={logout}
        className='mt-8 rounded-full py-4 items-center'
        style={{ backgroundColor: '#7A72B8' }}
      >
        <AppText className='text-white text-lg'>Logout</AppText>
      </Pressable>
    </View>
  );
}
