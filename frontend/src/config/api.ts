import Constants from 'expo-constants';

function getDevHost(): string {
  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(':')?.[0];
  return host ?? 'localhost';
}

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? `http://${getDevHost()}:4000`;
