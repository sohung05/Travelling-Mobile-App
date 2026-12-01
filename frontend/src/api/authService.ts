import { User } from '../types';
import { HttpClient, API_CONFIG } from './config';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mockAdminUser } from './mockData';
import { tokenStorage } from '../utils/tokenStorage';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  otp?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
  message: string;
}

class AuthService {
  async login(credentials: LoginRequest): Promise<AuthResponse> {
    const normalizedAccount = (credentials.email || '').trim().toLowerCase();
    const isAdminAccount =
      normalizedAccount === 'admin' ||
      normalizedAccount === 'admin@travel.com' ||
      normalizedAccount === 'admin@gmail.com' ||
      normalizedAccount === 'admin@example.com' ||
      normalizedAccount.startsWith('admin@');

    // Hỗ trợ đăng nhập mock admin khi chưa có BE
    if (isAdminAccount && credentials.password === 'admin12345') {
      console.log('🔑 Đăng nhập thành công với tài khoản Mock Admin');
      const mockResponse: AuthResponse = {
        token: 'mock-admin-jwt-token-12345',
        user: mockAdminUser,
        message: 'Đăng nhập Admin thành công',
      };
      await tokenStorage.save(mockResponse.token);
      await AsyncStorage.setItem('user_id', mockResponse.user.id);
      await AsyncStorage.setItem('user_data', JSON.stringify(mockResponse.user));
      return mockResponse;
    }

    try {
      const payload = {
        ...credentials,
        email: (credentials.email || '')
          .trim()
          .replace(/\[([^\]]+)\]\(mailto:[^)]+\)/gi, '$1')
          .replace(/^mailto:/i, ''),
      };
      const response = await HttpClient.post<any>(API_CONFIG.ENDPOINTS.LOGIN, payload);
      const rawUser = response?.user || {};
      const normalizedUser: User = {
        ...rawUser,
        id: rawUser.id || rawUser._id || '',
        name: rawUser.name || rawUser.fullName || rawUser.username || 'User',
        email: rawUser.email || payload.email,
        favorites: Array.isArray(rawUser.favorites) ? rawUser.favorites : [],
        bookings: Array.isArray(rawUser.bookings) ? rawUser.bookings : [],
        createdAt: rawUser.createdAt || new Date().toISOString(),
      };

      const normalizedResponse: AuthResponse = {
        ...response,
        user: normalizedUser,
      };
      
      // Store token securely (Expo SecureStore on iOS/Android, AsyncStorage fallback on Web)
      if (normalizedResponse.token) {
        await tokenStorage.save(normalizedResponse.token);
        await AsyncStorage.setItem('user_id', normalizedResponse.user.id);
        await AsyncStorage.setItem('user_data', JSON.stringify(normalizedResponse.user));
      }
      
      return normalizedResponse;
    } catch (error) {
      if (isAdminAccount && credentials.password === 'admin12345') {
        const mockResponse: AuthResponse = {
          token: 'mock-admin-jwt-token-12345',
          user: mockAdminUser,
          message: 'Đăng nhập Admin thành công',
        };
        await AsyncStorage.setItem('auth_token', mockResponse.token);
        await AsyncStorage.setItem('user_id', mockResponse.user.id);
        await AsyncStorage.setItem('user_data', JSON.stringify(mockResponse.user));
        return mockResponse;
      }
      throw error;
    }
  }

  async register(userData: RegisterRequest): Promise<AuthResponse> {
    const response = await HttpClient.post<any>(API_CONFIG.ENDPOINTS.REGISTER, userData);
    const rawUser = response?.user || {};
    const normalizedUser: User = {
      ...rawUser,
      id: rawUser.id || rawUser._id || '',
      name: rawUser.name || rawUser.fullName || userData.fullName || 'User',
      email: rawUser.email || userData.email,
      favorites: Array.isArray(rawUser.favorites) ? rawUser.favorites : [],
      bookings: Array.isArray(rawUser.bookings) ? rawUser.bookings : [],
      createdAt: rawUser.createdAt || new Date().toISOString(),
    };
    const normalizedResponse: AuthResponse = {
      ...response,
      user: normalizedUser,
    };

    return normalizedResponse;
  }

  async sendOtp(email: string): Promise<{ success: boolean; message: string }> {
    return await HttpClient.post<any>(API_CONFIG.ENDPOINTS.SEND_OTP, { email });
  }

  async verifyOtp(email: string, otp: string): Promise<{ success: boolean; message: string }> {
    return await HttpClient.post<any>(API_CONFIG.ENDPOINTS.VERIFY_OTP, { email, otp });
  }

  async logout(): Promise<void> {
    try {
      // Clear stored auth data (SecureStore + AsyncStorage)
      await tokenStorage.remove();
      await AsyncStorage.multiRemove(['auth_token', 'user_id', 'user_data']);
    } catch (error) {
      console.error('Error removing auth items in logout:', error);
      // Fallback: remove one by one
      try { await tokenStorage.remove(); } catch (_) {}
      try { await AsyncStorage.removeItem('user_id'); } catch (_) {}
      try { await AsyncStorage.removeItem('user_data'); } catch (_) {}
    }
  }

  // Debug method to clear all stored data
  async clearAsyncStorage(): Promise<void> {
    await tokenStorage.remove();
    await AsyncStorage.clear();
  }

  async getCurrentToken(): Promise<string | null> {
    return await tokenStorage.get();
  }

  async getCurrentUserId(): Promise<string | null> {
    return await AsyncStorage.getItem('user_id');
  }

  async isAuthenticated(): Promise<boolean> {
    const token = await this.getCurrentToken();
    return !!token;
  }

  async getCurrentUser(): Promise<User | null> {
    const userId = await this.getCurrentUserId();
    if (!userId) return null;

    try {
      const user = await HttpClient.get<User>(`${API_CONFIG.ENDPOINTS.USER}/${userId}`);
      if (user) {
        await AsyncStorage.setItem('user_data', JSON.stringify(user));
      }
      return user;
    } catch (error) {
      console.warn('Backend unavailable, checking local storage for user data');
      const storedUserData = await AsyncStorage.getItem('user_data');
      if (storedUserData) {
        try {
          return JSON.parse(storedUserData) as User;
        } catch (e) {
          console.error('Error parsing stored user data:', e);
        }
      }
      if (userId === mockAdminUser.id) {
        return mockAdminUser;
      }
      // If user not found (404), clear stored data
      if (error instanceof Error && error.message.includes('404')) {
        await this.logout();
      }
      return null;
    }
  }


  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    await HttpClient.put(
      `${API_CONFIG.ENDPOINTS.USER}/${userId}/password`,
      { currentPassword, newPassword }
    );
  }

  // Auto-refresh token if needed (for production)
  async refreshToken(): Promise<boolean> {
    try {
      // Implement token refresh logic here
      // This would typically call a refresh endpoint
      return true;
    } catch (error) {
      console.error('Token refresh failed:', error);
      await this.logout();
      return false;
    }
  }
}

export const authService = new AuthService();
