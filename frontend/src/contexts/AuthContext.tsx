import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Booking, Destination, Review } from '../types';
import { authService, userService, bookingService, reviewService, notificationService } from '../api';
import { biometricService } from '../services/biometricService';
import { Notification } from '../api/notificationService';
import { queryClient } from '../api/cache/queryClient';
import { store } from '../store';
import {
  setBookingsFromSync,
  markBookingCancelledLocal,
  clearBookingsState,
} from '../store/slices/bookingsSlice';
import { clearBookingDraft } from '../store/slices/bookingCartSlice';

interface AuthContextType {
  user: User | null;
  isGuest: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  register: (userData: Partial<User> & { password?: string; name?: string; phone?: string; dateOfBirth?: string; gender?: string; address?: string; otp?: string }) => Promise<boolean>;
  sendOtp: (email: string) => Promise<any>;
  verifyOtp: (email: string, otp: string) => Promise<any>;
  logout: () => Promise<void>;
  clearAsyncStorage: () => void;
  requireAuth: () => boolean;
  addBooking: (booking: Booking) => void;
  removeBooking: (bookingId: string) => void;
  addFavorite: (destination: Destination) => void;
  removeFavorite: (destinationId: string) => void;
  userBookings: Booking[];
  userFavorites: Destination[];
  pendingTourBooking: Destination | null;
  setPendingTour: (destination: Destination) => void;
  clearPendingTour: () => void;
  pendingScreen: string | null;
  setPendingScreenAccess: (screenName: string) => void;
  clearPendingScreen: () => void;
  updateUserAvatar: (avatarUrl: string) => void;
  updateUserInfo: (updatedInfo: Partial<User>) => Promise<User | null>;
  refreshUserData: () => void;
  userReviews: Review[];
  addReview: (review: Review) => void;
  biometricLogin: () => Promise<boolean>;
  isBiometricAvailable: boolean;
  biometricType: string;
  userNotifications: Notification[];
  unreadNotificationCount: number;
  loadNotifications: () => Promise<void>;
  markNotificationAsRead: (notificationId: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  refreshBookings: () => Promise<void>;
}

const prefersContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(prefersContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [userBookings, setUserBookings] = useState<Booking[]>([]);
  const [userFavorites, setUserFavorites] = useState<Destination[]>([]);
  const [userReviews, setUserReviews] = useState<Review[]>([]);
  const [pendingTourBooking, setPendingTourBooking] = useState<Destination | null>(null);
  const [pendingScreen, setPendingScreen] = useState<string | null>(null);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);
  const [biometricType, setBiometricType] = useState('');
  const [userNotifications, setUserNotifications] = useState<Notification[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);

  useEffect(() => {
    checkAuthStatus();
    checkBiometricAvailability();
  }, []);

  // Auto-refresh notifications every 5 minutes for logged-in users
  useEffect(() => {
    if (!user) return;

    const intervalId = setInterval(() => {
      console.log('🔄 Auto-refreshing notifications...');
      loadNotifications();
    }, 5 * 60 * 1000); // 5 minutes

    return () => clearInterval(intervalId);
  }, [user]);

  const checkBiometricAvailability = async () => {
    try {
      const available = await biometricService.isAvailable();
      setIsBiometricAvailable(available);

      if (available) {
        const supportedTypes = await biometricService.getSupportedTypes();
        if (supportedTypes.length > 0) {
          // Get primary biometric type with priority
          const primaryType = biometricService.getPrimaryBiometricType(supportedTypes);
          setBiometricType(primaryType);
          
          // Log all supported types for debugging
          const allTypes = biometricService.getSupportedBiometricTypes(supportedTypes);
          console.log('🔍 Supported biometric types:', allTypes);
          console.log('🔍 Primary biometric type:', primaryType);
        }
      }
    } catch (error) {
      console.error('Error checking biometric availability:', error);
    }
  };

  const checkAuthStatus = async () => {
    try {
      // Check if user is logged in
      if (await authService.isAuthenticated()) {
        const currentUser = await authService.getCurrentUser();
        if (currentUser) {
          console.log('🔄 Current user from local:', currentUser);
          console.log('🔄 User ID:', currentUser.id);
          console.log('🔄 Fetching fresh user data from server...');
          let freshUserData = currentUser;
          try {
            freshUserData = await userService.getCurrentUser(currentUser.id);
          } catch (e) {
            console.log('⚠️ Không thể tải từ máy chủ, sử dụng dữ liệu user lưu trữ cục bộ');
          }
          setUser(freshUserData);
          // Load user data
          await loadUserData(freshUserData.id);
        }
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      // User not logged in, continue as guest
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const loadUserData = async (userId: string) => {
    try {
      console.log('📥 Loading user data for userId:', userId);
      
      // Load bookings, favorites, and reviews
      const [bookings, favorites, reviews] = await Promise.all([
        bookingService.getUserBookings(userId).catch((err) => {
          console.error('❌ Failed to load bookings:', err);
          return [];
        }),
        userService.getFavorites(userId).catch((err) => {
          console.error('❌ Failed to load favorites:', err);
          return [];
        }),
        reviewService.getUserReviews(userId).catch((err) => {
          console.error('❌ Failed to load reviews:', err);
          return [];
        })
      ]);

      console.log('✅ Loaded bookings:', bookings.length, 'items');
      console.log('📋 Bookings data:', JSON.stringify(bookings, null, 2));
      
      setUserBookings(bookings);
      store.dispatch(setBookingsFromSync(bookings));
      setUserReviews(reviews);
      
      // Load notifications
      try {
        const notifications = await notificationService.getUserNotifications(userId);
        setUserNotifications(notifications);
        setUnreadNotificationCount(notifications.filter(n => !n.read).length);
      } catch (error) {
        console.error('❌ Failed to load notifications:', error);
      }
      
      // Note: userFavorites will be loaded when needed since it requires destination data
    } catch (error) {
      console.error('Failed to load user data:', error);
    }
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      const response = await authService.login({ email, password });
      setUser(response.user);
      await loadUserData(response.user.id);
      return true;
    } catch (error) {
      console.error('Login failed:', error);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (userData: Partial<User> & { password?: string; name?: string; phone?: string; dateOfBirth?: string; gender?: string; address?: string; otp?: string }): Promise<boolean> => {
    try {
      setIsLoading(true);
      await authService.register({
        email: userData.email || '',
        password: userData.password || 'defaultPassword123',
        fullName: userData.name || '',
        phone: userData.phone,
        dateOfBirth: userData.dateOfBirth,
        gender: userData.gender,
        address: userData.address,
        otp: userData.otp,
      });
      
      await logout();
      return true;
    } catch (error) {
      console.error('Registration failed:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const sendOtp = async (email: string) => {
    return await authService.sendOtp(email);
  };

  const verifyOtp = async (email: string, otp: string) => {
    return await authService.verifyOtp(email, otp);
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.error('Error during authService.logout:', error);
    }
    setUser(null);
    setUserBookings([]);
    setUserFavorites([]);
    setUserReviews([]);
    setUserNotifications([]);
    setUnreadNotificationCount(0);
    setPendingScreen(null); // Clear pending screen on logout
    setPendingTourBooking(null); // Clear pending tour on logout

    // Clear React Query cache & Redux Toolkit state khi đăng xuất
    try {
      queryClient.clear();
      store.dispatch(clearBookingsState());
      store.dispatch(clearBookingDraft());
    } catch (error) {
      console.error('Error clearing queryClient cache:', error);
    }
  };

  const clearAsyncStorage = async () => {
    try {
      await authService.clearAsyncStorage();
    } catch (error) {
      console.error('Error during clearAsyncStorage:', error);
    }
    setUser(null);
    setUserBookings([]);
    setUserFavorites([]);
    setUserReviews([]);
    setUserNotifications([]);
    setUnreadNotificationCount(0);
    setPendingScreen(null); // Clear pending screen
    setPendingTourBooking(null); // Clear pending tour
    try {
      queryClient.clear();
    } catch (error) {
      console.error('Error clearing queryClient cache:', error);
    }
  };

  const requireAuth = (): boolean => {
    if (!user) {
      return false; // Need to show login screen
    }
    return true; // User is authenticated
  };

  const addBooking = async (booking: Booking) => {
    // Update backend first if user is logged in
    if (user) {
      try {
        console.log('💰 Creating booking with totalPrice:', booking.totalPrice);
        console.log('💳 Payment method:', booking.paymentMethod);
        const createdBooking = await bookingService.createBooking(
          booking.destination,
          user.id,
          booking.startDate,
          booking.endDate,
          booking.guests,
          booking.specialRequests,
          booking.totalPrice,
          booking.paymentMethod // Pass payment method
        );
        
        // Transform backend response to frontend format
        const travelDate = new Date(createdBooking.startDate || (createdBooking as any).travelDate);
        const durationDays = parseInt(booking.destination?.duration?.match(/\d+/)?.[0] || '7');
        const returnDate = new Date(travelDate);
        returnDate.setDate(returnDate.getDate() + durationDays);
        
        const transformedBooking: Booking = {
          id: createdBooking.id || (createdBooking as any).id,
          destination: (createdBooking as any).destination || booking.destination,
          userId: createdBooking.userId || user.id,
          startDate: createdBooking.startDate || (createdBooking as any).travelDate,
          endDate: returnDate.toISOString(),
          departureDate: travelDate.toLocaleDateString('en-GB'), // dd/mm/yyyy
          returnDate: returnDate.toLocaleDateString('en-GB'), // dd/mm/yyyy
          guests: (createdBooking as any).numberOfTravelers || booking.guests,
          totalPrice: (createdBooking as any).totalPrice || booking.totalPrice,
          status: ((createdBooking as any).status?.toLowerCase() || booking.status) as any,
          createdAt: (createdBooking as any).createdAt || (createdBooking as any).bookingDate || new Date().toISOString(),
          paymentMethod: (createdBooking as any).paymentMethod || booking.paymentMethod,
          specialRequests: Array.isArray((createdBooking as any).specialRequests) 
            ? (createdBooking as any).specialRequests.join(', ') 
            : (createdBooking as any).specialRequests || booking.specialRequests || ''
        };
        
        // Refresh bookings from backend to get complete data including populated destination
        await refreshBookings();
        
        // Load notifications after booking to get the new notification
        await loadNotifications();
      } catch (error) {
        console.error('Failed to sync booking to backend:', error);
        // If backend fails, still add to local state for guest users
        setUserBookings(prev => [...prev, booking]);
      }
    } else {
      // For guest users, just add to local state
      setUserBookings(prev => [...prev, booking]);
    }
  };

  const removeBooking = (bookingId: string) => {
    setUserBookings(prev =>
      prev.map(booking =>
        booking.id === bookingId ? { ...booking, status: 'cancelled' } : booking
      )
    );
    store.dispatch(markBookingCancelledLocal(bookingId));
  };

  const addFavorite = async (destination: Destination) => {
    // Check if already exists in UI
    const exists = userFavorites.some(fav => fav.id === destination.id);
    if (exists) {
      console.log('Destination already in favorites');
      return;
    }
    
    // Update backend first
    if (user) {
      try {
        await userService.addToFavorites(user.id, destination.id);
        // Update UI only after successful backend call
        setUserFavorites(prev => {
          // Double check to avoid duplicate
          if (prev.some(fav => fav.id === destination.id)) {
            return prev;
          }
          return [...prev, destination];
        });
        // Also update user.favorites
        setUser(prev => prev ? {
          ...prev,
          favorites: [...(prev.favorites || []), destination.id]
        } : null);
      } catch (error: any) {
        // Check if error is "already in favorites" - this is OK, just update UI
        const errorMessage = error?.message || '';
        if (errorMessage.includes('already in favorites') || errorMessage.includes('already exists')) {
          // Destination is already in backend, just update UI to sync
          setUserFavorites(prev => {
            if (prev.some(fav => fav.id === destination.id)) {
              return prev;
            }
            return [...prev, destination];
          });
          setUser(prev => prev ? {
            ...prev,
            favorites: [...(prev.favorites || []), destination.id]
          } : null);
        } else {
          console.error('Failed to add favorite to backend:', error);
          // Don't update UI if backend fails with other errors
        }
      }
    } else {
      return;
    }
  };

  const removeFavorite = async (destinationId: string) => {
    // Update backend first
    if (user) {
      try {
        await userService.removeFromFavorites(user.id, destinationId);
        // Update UI only after successful backend call
        setUserFavorites(prev => prev.filter(fav => fav.id !== destinationId));
        // Also update user.favorites
        setUser(prev => prev ? {
          ...prev,
          favorites: (prev.favorites || []).filter(id => id !== destinationId)
        } : null);
      } catch (error) {
        console.error('Failed to remove favorite from backend:', error);
        // Don't update UI if backend fails
      }
    } else {
      // Update UI immediately for guest users
      setUserFavorites(prev => prev.filter(fav => fav.id !== destinationId));
    }
  };

  const setPendingTour = (destination: Destination) => {
    setPendingTourBooking(destination);
  };

  const clearPendingTour = () => {
    setPendingTourBooking(null);
  };

  const setPendingScreenAccess = (screenName: string) => {
    setPendingScreen(screenName);
  };

  const clearPendingScreen = () => {
    setPendingScreen(null);
  };

  const addReview = async (review: Review) => {
    // Check if review already exists in local state to avoid duplicates
    const reviewExists = userReviews.some(
      r => r.destinationId === review.destinationId && r.userId === review.userId
    );
    
    if (!reviewExists) {
      setUserReviews(prev => [...prev, review]);
    }
    
    // NOTE: Do NOT auto-create review in backend here
    // Reviews should be created via TourReviewScreen using React Query mutation
    // This prevents duplicate API calls and ensures proper error handling
  };

  const updateUserAvatar = async (avatarUrl: string) => {
    if (user) {
      let finalAvatarUrl = avatarUrl;
      
      // If it's a local file path, convert to base64
      if (avatarUrl.startsWith('file://')) {
        try {
          console.log('🔄 Converting local file to base64...');
          const response = await fetch(avatarUrl);
          const blob = await response.blob();
          const base64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
          });
          finalAvatarUrl = base64;
          console.log('✅ Converted to base64, length:', base64.length);
        } catch (error) {
          console.error('Failed to convert file to base64:', error);
          return;
        }
      }
      
      setUser(prev => prev ? { ...prev, avatar: finalAvatarUrl } : null);
      
      // Update backend
      try {
        await userService.updateUser(user.id, { avatar: finalAvatarUrl });
        console.log('✅ Avatar updated on backend:', finalAvatarUrl.substring(0, 50) + '...');
      } catch (error) {
        console.error('Failed to update avatar on backend:', error);
      }
    }
  };

  const refreshUserData = async () => {
    if (user) {
      try {
        console.log('🔄 Force refreshing user data...');
        const freshUserData = await userService.getCurrentUser(user.id);
        console.log('✅ Refreshed user data:', freshUserData);
        setUser(freshUserData);
      } catch (error) {
        console.error('Failed to refresh user data:', error);
      }
    }
  };

  const biometricLogin = async (): Promise<boolean> => {
    try {
      const result = await biometricService.authenticate(
        `Đăng nhập bằng ${biometricType}`
      );

      if (result.success) {
        // Get saved credentials
        const credentials = await biometricService.getBiometricCredentials();
        if (credentials) {
          // Auto login with saved credentials
          const loginResult = await authService.login({ email: credentials.email, password: '' });
          if (loginResult) {
            const currentUser = await authService.getCurrentUser();
            if (currentUser) {
              setUser(currentUser);
              await loadUserData(currentUser.id);
              return true;
            }
          }
        }
      }
      return false;
    } catch (error) {
      console.error('Biometric login error:', error);
      return false;
    }
  };

  const updateUserInfo = async (updatedInfo: Partial<User>) => {
    if (user) {
      try {
        const updatedUser = await userService.updateUser(user.id, updatedInfo);
        setUser(updatedUser);
        return updatedUser;
      } catch (error) {
        console.error('Failed to update user info on backend:', error);
        throw error;
      }
    }
    return null;
  };

  // Notification functions
  const loadNotifications = async () => {
    if (user) {
      try {
        const notifications = await notificationService.getUserNotifications(user.id);
        setUserNotifications(notifications);
        setUnreadNotificationCount(notifications.filter(n => !n.read).length);
      } catch (error) {
        console.error('Failed to load notifications:', error);
      }
    }
  };

  const markNotificationAsRead = async (notificationId: string) => {
    try {
      await notificationService.markAsRead(notificationId);
      setUserNotifications(prev =>
        prev.map(n => (n.id === notificationId ? { ...n, read: true } : n))
      );
      setUnreadNotificationCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const markAllNotificationsAsRead = async () => {
    if (user) {
      try {
        await notificationService.markAllAsRead(user.id);
        setUserNotifications(prev => prev.map(n => ({ ...n, read: true })));
        setUnreadNotificationCount(0);
      } catch (error) {
        console.error('Failed to mark all notifications as read:', error);
      }
    }
  };

  const deleteNotification = async (notificationId: string) => {
    try {
      await notificationService.deleteNotification(notificationId);
      setUserNotifications(prev => prev.filter(n => n.id !== notificationId));
      // Update unread count if deleted notification was unread
      const notification = userNotifications.find(n => n.id === notificationId);
      if (notification && !notification.read) {
        setUnreadNotificationCount(prev => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Failed to delete notification:', error);
    }
  };

  const refreshBookings = async () => {
    if (user) {
      try {
        console.log('🔄 Refreshing bookings for user:', user.id);
        const bookings = await bookingService.getUserBookings(user.id);
        console.log('✅ Refreshed bookings:', bookings.length);
        setUserBookings(bookings);
        store.dispatch(setBookingsFromSync(bookings));
      } catch (error) {
        console.error('Failed to refresh bookings:', error);
      }
    }
  };

  const isGuest = !user;

  const value: AuthContextType = {
    user,
    isGuest,
    isLoading,
    login,
    register,
    sendOtp,
    verifyOtp,
    logout,
    clearAsyncStorage,
    requireAuth,
    addBooking,
    removeBooking,
    addFavorite,
    removeFavorite,
    userBookings,
    userFavorites,
    pendingTourBooking,
    setPendingTour,
    clearPendingTour,
    pendingScreen,
    setPendingScreenAccess,
    clearPendingScreen,
    updateUserAvatar,
    updateUserInfo,
    refreshUserData,
    userReviews,
    addReview,
    biometricLogin,
    isBiometricAvailable,
    biometricType,
    userNotifications,
    unreadNotificationCount,
    loadNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification,
    refreshBookings,
  };

  return (
    <prefersContext.Provider value={value}>
      {children}
    </prefersContext.Provider>
  );
};
