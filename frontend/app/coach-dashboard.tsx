import { Pressable, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';
import { AppText } from '@/components/ui/AppText';

export default function CoachDashboard() {
  const router = useRouter();

  async function logout() {
    await SecureStore.deleteItemAsync('token');
    await SecureStore.deleteItemAsync('role');
    router.replace('/sport-pick');
  }

  return (
    <View className='flex-1 bg-[#F6F2EA] px-6 pt-20'>
      <AppText weight='bold' className='text-3xl mb-4'>
        Coach Dashboard
      </AppText>

      <AppText className='text-black/70 mb-10'>You are logged in ✅</AppText>

      <Pressable
        onPress={logout}
        className='rounded-full py-5 items-center'
        style={{ backgroundColor: '#CAC8DD' }}
      >
        <AppText className='text-white text-lg'>Logout</AppText>
      </Pressable>
    </View>
  );
}
