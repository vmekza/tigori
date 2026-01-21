import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';

type EggKey = 'red' | 'blue' | 'gold';

export default function PlayerEggPickScreen() {
  const router = useRouter();
  const [selected, setSelected] = useState<EggKey | null>(null);

  async function continueNext() {
    if (!selected) return;

    // ✅ Save locally (for Sprint 2 this is enough)
    await SecureStore.setItemAsync('playerEggPicked', 'yes');
    await SecureStore.setItemAsync('playerEggKey', selected);

    router.replace('/player-home');
  }

  return (
    <View className='flex-1 bg-[#F0F8FF] px-6 pt-20'>
      <AppText weight='bold' className='text-3xl'>
        Choose your egg
      </AppText>

      <AppText className='mt-3 text-black/60'>
        This will be your TIGORI avatar start.
      </AppText>

      <View className='mt-10 gap-4'>
        {(['red', 'blue', 'gold'] as EggKey[]).map((egg) => {
          const active = selected === egg;

          return (
            <Pressable
              key={egg}
              onPress={() => setSelected(egg)}
              className='rounded-2xl px-5 py-6'
              style={{
                backgroundColor: active ? '#7A72B8' : '#FFFFFF',
                opacity: active ? 1 : 0.95,
              }}
            >
              <AppText className={active ? 'text-white' : 'text-black'}>
                {egg.toUpperCase()} EGG
              </AppText>
              <AppText className={active ? 'text-white/80' : 'text-black/50'}>
                Tap to select
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        disabled={!selected}
        onPress={continueNext}
        className='rounded-full py-5 items-center mt-10'
        style={{
          backgroundColor: selected ? '#7A72B8' : '#CAC8DD',
        }}
      >
        <AppText className='text-white text-lg'>Continue</AppText>
      </Pressable>
    </View>
  );
}
