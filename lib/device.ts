import AsyncStorage from '@react-native-async-storage/async-storage';
import { newId } from './id';

const KEY = 'sn-device-id';
let cached: string | null = null;

/** Anonymous random id per installation, used only for backend rate limiting. */
export async function getDeviceId(): Promise<string> {
  if (cached) return cached;
  cached = (await AsyncStorage.getItem(KEY)) ?? newId();
  await AsyncStorage.setItem(KEY, cached);
  return cached;
}
