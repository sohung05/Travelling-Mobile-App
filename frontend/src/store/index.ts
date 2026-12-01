import { configureStore } from '@reduxjs/toolkit';
import bookingCartReducer from './slices/bookingCartSlice';
import exploreFilterReducer from './slices/exploreFilterSlice';
import bookingsReducer from './slices/bookingsSlice';

/**
 * Redux Toolkit Store trung tâm cho Travelling App
 * Kết hợp song song với TanStack Query:
 * - Redux Toolkit quản lý Client State (giỏ dịch vụ đặt tour, bộ lọc khám phá) và Async Thunk bookings
 * - TanStack Query quản lý Server State & Cache (destinations, reviews, user profile, optimistic updates)
 */
export const store = configureStore({
  reducer: {
    bookingCart: bookingCartReducer,
    exploreFilter: exploreFilterReducer,
    bookings: bookingsReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;
