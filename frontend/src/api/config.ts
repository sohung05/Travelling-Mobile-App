import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import { tokenStorage } from '../utils/tokenStorage';

// API Configuration
// ============================================
// CẤU HÌNH BACKEND URL CHO EAS BUILD
// ============================================
// 
// 1. NẾU BACKEND CHẠY TRÊN LOCAL (máy tính của bạn):
//    - Tìm IP local của máy:
//      * Windows: chạy lệnh "ipconfig" → tìm "IPv4 Address"
//      * Mac/Linux: chạy lệnh "ifconfig" hoặc "ip addr"
//    - Thay YOUR_LOCAL_IP bên dưới bằng IP của bạn
//    - Ví dụ: 'http://192.168.1.100:8080/api'
//    - LƯU Ý: Điện thoại và máy tính PHẢI cùng mạng WiFi
//
// 2. NẾU BACKEND DEPLOY TRÊN CLOUD (Heroku, AWS, Azure, v.v.):
//    - Thay YOUR_PRODUCTION_URL bên dưới bằng URL backend của bạn
//    - Ví dụ: 'https://travelling-app-backend.herokuapp.com/api'
//    - Phải dùng HTTPS (không dùng HTTP)
//
// 3. KHI BUILD APK/IPA:
//    - App sẽ dùng PRODUCTION_URL (dòng 19)
//    - Nếu backend local, đảm bảo IP đúng và backend đang chạy
//    - Nếu backend cloud, đảm bảo URL đúng và backend accessible
// ============================================

// IP local của máy tính (thay bằng IP của bạn)
const LOCAL_IP = '192.168.1.220'; // ⚠️ THAY ĐỔI IP NÀY!

// URL backend production trên Render.com (chạy online trên Internet)
const PRODUCTION_URL = 'https://travelling-mobile-app.onrender.com/api';

const getBaseUrl = () => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (__DEV__) {
    // Development mode (khi chạy "expo start")
    if (Platform.OS === 'android') {
      return `http://${LOCAL_IP}:8080/api`; // Android emulator/device
    } else if (Platform.OS === 'ios') {
      return `http://${LOCAL_IP}:8080/api`; // iOS simulator/device
    } else {
      return 'http://localhost:8080/api'; // Web
    }
  }
  // Production mode (khi build APK/IPA với EAS Build)
  return PRODUCTION_URL;
};

// Google Maps API Configuration
// Lấy API key từ: https://console.cloud.google.com/
// Sau đó thay YOUR_GOOGLE_MAPS_API_KEY_HERE bằng API key của bạn
export const GOOGLE_MAPS_API_KEY = 'AIzaSyDvwhqhHZE5a4OzcV9pFjQ5uLK7yz2x4GU';

export const API_CONFIG = {
  BASE_URL: getBaseUrl(),
  ENDPOINTS: {
    // Auth
    REGISTER: '/auth/register',
    LOGIN: '/auth/login',
    USER: '/auth/user',
    SEND_OTP: '/auth/send-otp',
    VERIFY_OTP: '/auth/verify-otp',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
    GOOGLE_LOGIN: '/auth/google',
    FACEBOOK_LOGIN: '/auth/facebook',
    
    // Destinations
    DESTINATIONS: '/destinations',
    DESTINATIONS_FEATURED: '/destinations/featured',
    DESTINATIONS_POPULAR: '/destinations/popular',
    DESTINATIONS_SEARCH: '/destinations/search',
    DESTINATIONS_CATEGORY: '/destinations/category',
    
    // Bookings
    BOOKINGS: '/bookings',
    BOOKINGS_USER: '/bookings/user',
    BOOKINGS_UPCOMING: '/bookings/user',
    BOOKINGS_COMPLETED: '/bookings/user',
    
    // Reviews
    REVIEWS: '/reviews',
    REVIEWS_DESTINATION: '/reviews/destination',
    REVIEWS_USER: '/reviews/user',
    
    // Favorites
    FAVORITES: '/favorites',
    FAVORITES_USER: '/favorites/user',
    FAVORITES_CHECK: '/favorites/check',
    
    // Notifications
    NOTIFICATIONS: '/notifications',
    
    // Payment Methods
    PAYMENT_METHODS: '/payment-methods',
    PAYMENT_METHODS_USER: '/payment-methods/user',
    PROCESS_PAYMENT: '/payments/process',
  },
  TIMEOUT: 45000, // 45 seconds (hỗ trợ Render Free wake-up khi cold start)
};

// Khởi tạo Axios Instance dùng chung toàn ứng dụng
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: {
    'Content-Type': 'application/json; charset=UTF-8',
    Accept: 'application/json; charset=UTF-8',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  },
});

// Axios Request Interceptor: Tự động đính kèm JWT Token từ Expo SecureStore / AsyncStorage
apiClient.interceptors.request.use(
  async (config) => {
    const token = await tokenStorage.get();
    if (token) {
      config.headers = config.headers || ({} as any);
      config.headers.Authorization = `Bearer ${token}`;
    }
    console.log(`🌐 Axios Request: ${(config.method || 'GET').toUpperCase()} ${config.baseURL}${config.url}`);
    return config;
  },
  (error) => Promise.reject(error)
);

// HTTP Client helper sử dụng Axios
export class HttpClient {
  private static async request<T>(
    endpoint: string,
    config: AxiosRequestConfig = {}
  ): Promise<T> {
    try {
      const response = await apiClient.request({
        url: endpoint,
        ...config,
      });

      // Handle empty responses (204 No Content, etc.)
      if (response.status === 204 || response.data === '' || response.data == null) {
        return {} as T;
      }

      const data = response.data;

      // Handle API response format: { success: boolean, message: string, data: T }
      if (typeof data === 'object' && data.success !== undefined) {
        if (!data.success) {
          throw new Error(data.message || 'API request failed');
        }
        return data.data;
      }

      return data;
    } catch (error: any) {
      let finalMessage = error?.message || 'API request failed';

      if (axios.isAxiosError(error) && error.response) {
        const status = error.response.status;
        if (status === 404) {
          finalMessage = `No static resource ${endpoint}.`;
        } else {
          const errorData = error.response.data || {};
          const validationMessage = Array.isArray(errorData?.errors)
            ? errorData.errors
                .map((e: any) => {
                  const msg = e?.defaultMessage || e?.message;
                  const field = e?.field || e?.fieldName;
                  if (msg && field) return `${field}: ${msg}`;
                  return msg || (typeof e === 'string' ? e : null);
                })
                .filter(Boolean)
                .join(', ')
            : undefined;
          finalMessage =
            validationMessage ||
            errorData?.message ||
            errorData?.error ||
            `HTTP ${status}: ${error.response.statusText || 'Request failed'}`;
        }
      }

      // Không log lỗi nếu endpoint chưa được implement (404 hoặc "No static resource")
      // Hoặc nếu là lỗi "already in favorites" (được xử lý ở service layer)
      if (
        !finalMessage.includes('No static resource') &&
        !finalMessage.includes('404') &&
        !finalMessage.includes('already in favorites') &&
        !finalMessage.includes('already exists')
      ) {
        console.error('Axios API Request failed:', finalMessage);
      }
      throw new Error(finalMessage);
    }
  }

  static async get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  static async post<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      data,
    });
  }

  static async put<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      data,
    });
  }

  static async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

// Error handling utility
export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public code?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
