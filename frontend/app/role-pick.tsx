import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

export default function RolePickScreen() {
  const params = useLocalSearchParams<{ sport?: string }>();

  return (
    <View className='flex-1 items-center justify-center bg-white px-6'>
      <Text className='text-2xl font-bold'>Role pick</Text>
      <Text className='mt-3 text-base text-gray-600'>
        Sport: {params.sport ?? 'none'}
      </Text>
    </View>
  );
}
