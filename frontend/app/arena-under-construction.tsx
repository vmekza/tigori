import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

export default function ArenaUnderConstruction() {
  const router = useRouter();
  const { sport } = useLocalSearchParams<{ sport?: string }>();

  return (
    <View className='flex-1 bg-[#F6F2EA] justify-center px-8'>
      <Text className='text-3xl font-extrabold mb-4'>
        Arena under construction
      </Text>

      <Text className='text-lg font-semibold mb-10'>
        {sport
          ? `The ${sport} arena is coming soon.`
          : 'This arena is coming soon.'}
      </Text>

      <Pressable
        onPress={() => router.back()}
        className='rounded-full py-5 items-center shadow-lg'
        style={{ backgroundColor: '#7A72B8' }}
      >
        <Text className='text-white text-lg font-semibold'>Back</Text>
      </Pressable>
    </View>
  );
}
