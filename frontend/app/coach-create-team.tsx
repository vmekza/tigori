import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  TextInput,
  View,
  FlatList,
  Keyboard,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { AppText } from '@/components/ui/AppText';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function CoachCreateTeam() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [ageGroup, setAgeGroup] = useState('');
  const [ageModalOpen, setAgeModalOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ageOptions = useMemo(
    () => ['U12', 'U13', 'U14', 'U15', 'U16', 'U17', 'U18'],
    [],
  );

  const canCreate = name.trim().length > 0 && ageGroup.trim().length > 0;

  async function createTeam() {
    if (!canCreate) return;

    setError(null);
    setLoading(true);

    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        router.replace('/sport-pick');
        return;
      }

      const res = await fetch(`${API_URL}/teams`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          sport: 'ice_hockey',
          ageGroup,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error ?? 'Failed to create team');
        return;
      }

      router.back();
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }

  function openAgeModal() {
    Keyboard.dismiss();
    setAgeModalOpen(true);
  }

  function pickAge(value: string) {
    setAgeGroup(value);
    setAgeModalOpen(false);
  }

  return (
    <View className='flex-1 bg-[#F6F2EA] px-6 pt-16'>
      {/* Header */}
      <View className='flex-row items-center justify-between'>
        <AppText weight='bold' className='text-2xl'>
          Create Team
        </AppText>

        <Pressable onPress={() => router.back()} className='px-3 py-2'>
          <AppText className='text-black/60'>Back</AppText>
        </Pressable>
      </View>

      <View className='mt-8'>
        {/* Team name */}
        <AppText className='text-black/60 mb-2'>Team name</AppText>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder='e.g. Tigers'
          className='bg-white rounded-2xl px-4 py-4 mb-4'
        />

        {/* Age group dropdown */}
        <AppText className='text-black/60 mb-2'>Age group</AppText>

        <Pressable
          onPress={openAgeModal}
          className='bg-white rounded-2xl px-4 py-4 mb-4 flex-row items-center justify-between'
        >
          <AppText className={ageGroup ? 'text-black' : 'text-black/30'}>
            {ageGroup ? ageGroup : 'Select age group...'}
          </AppText>

          <AppText className='text-black/40 text-lg'>▾</AppText>
        </Pressable>

        {!!error && <AppText className='text-red-600 mb-3'>{error}</AppText>}

        {/* Create button */}
        <Pressable
          disabled={loading || !canCreate}
          onPress={createTeam}
          className='rounded-full py-5 items-center'
          style={{
            backgroundColor: canCreate ? '#7A72B8' : '#CAC8DD',
            opacity: loading ? 0.6 : 1,
          }}
        >
          <AppText weight='semibold' className='text-white text-lg'>
            {loading ? 'Creating...' : 'Create'}
          </AppText>
        </Pressable>
      </View>

      {/* Modal for age selection */}
      <Modal
        visible={ageModalOpen}
        transparent
        animationType='fade'
        onRequestClose={() => setAgeModalOpen(false)}
      >
        <Pressable
          onPress={() => setAgeModalOpen(false)}
          className='flex-1 bg-black/40 justify-end'
        >
          <Pressable
            onPress={() => {}}
            className='bg-white rounded-t-3xl px-6 pt-4 pb-10'
          >
            <View className='items-center mb-4'>
              <View className='w-12 h-1.5 rounded-full bg-black/20' />
            </View>

            <View className='flex-row items-center justify-between mb-3'>
              <AppText weight='bold' className='text-lg'>
                Select age group
              </AppText>

              <Pressable
                onPress={() => setAgeModalOpen(false)}
                className='px-3 py-2'
              >
                <AppText className='text-black/60'>Cancel</AppText>
              </Pressable>
            </View>

            <FlatList
              data={ageOptions}
              keyExtractor={(item) => item}
              renderItem={({ item }) => {
                const active = item === ageGroup;

                return (
                  <Pressable
                    onPress={() => pickAge(item)}
                    className='py-4 px-4 rounded-2xl mb-2'
                    style={{
                      backgroundColor: active ? '#7A72B8' : '#F3F3F3',
                    }}
                  >
                    <AppText
                      weight='semibold'
                      className={active ? 'text-white' : 'text-black'}
                    >
                      {item}
                    </AppText>
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
