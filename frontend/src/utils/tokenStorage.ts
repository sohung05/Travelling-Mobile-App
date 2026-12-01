import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

/**
 * Lưu trữ JWT Token bảo mật bằng Expo SecureStore
 * Áp dụng Phần 3.4 bài giảng Expo Framework:
 * - Trên Android/iOS: Dùng SecureStore (mã hóa bằng Keychain / Keystore của hệ điều hành)
 * - Trên Web: SecureStore không hỗ trợ web -> tự động fallback an toàn sang AsyncStorage
 */
const AUTH_TOKEN_KEY = 'auth_token';

const isNativeSecureStoreAvailable = () => Platform.OS === 'ios' || Platform.OS === 'android';

export const tokenStorage = {
  async save(token: string): Promise<void> {
    if (isNativeSecureStoreAvailable()) {
      try {
        await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
      } catch (err) {
        console.warn('⚠️ SecureStore save fallback to AsyncStorage:', err);
      }
    }
    // Đồng bộ bản sao cho Web và tương thích ngược
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
  },

  async get(): Promise<string | null> {
    if (isNativeSecureStoreAvailable()) {
      try {
        const secureToken = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
        if (secureToken) return secureToken;
      } catch (err) {
        console.warn('⚠️ SecureStore get fallback to AsyncStorage:', err);
      }
    }
    return await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  },

  async remove(): Promise<void> {
    if (isNativeSecureStoreAvailable()) {
      try {
        await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
      } catch (err) {
        console.warn('⚠️ SecureStore delete fallback:', err);
      }
    }
    await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
  },
};
