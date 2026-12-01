import { createSlice, createAsyncThunk, createSelector, PayloadAction } from '@reduxjs/toolkit';
import { Booking } from '../../types';
import { bookingService } from '../../api/bookingService';

/**
 * Redux Toolkit Slice quản lý danh sách Đặt chỗ (Bookings) với createAsyncThunk
 * Áp dụng Bài 2 & Bài 3 trong tài liệu môn học:
 * - createAsyncThunk với 3 vòng đời pending / fulfilled / rejected
 * - rejectWithValue để xử lý lỗi tường minh
 * - extraReducers với builder.addCase
 * - createSelector (memoization) để tính danh sách Sắp khởi hành / Lịch sử / Thống kê
 */

export interface BookingsState {
  items: Booking[];
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  cancellingId: string | null;
  error: string | null;
}

const initialState: BookingsState = {
  items: [],
  status: 'idle',
  cancellingId: null,
  error: null,
};

// Thunk 1: Tải danh sách đặt chỗ theo userId
export const fetchUserBookingsThunk = createAsyncThunk<
  Booking[],
  string,
  { rejectValue: string }
>('bookings/fetchByUser', async (userId, { rejectWithValue }) => {
  try {
    const bookings = await bookingService.getUserBookings(userId);
    return bookings;
  } catch (err: any) {
    return rejectWithValue(err?.message || 'Không thể tải danh sách chuyến đi');
  }
});

// Thunk 2: Hủy chuyến đi (PUT /bookings/{id}/cancel)
export const cancelBookingThunk = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>('bookings/cancel', async (bookingId, { rejectWithValue }) => {
  try {
    const success = await bookingService.cancelBooking(bookingId);
    if (!success) {
      return rejectWithValue('Không thể hủy đặt chỗ. Vui lòng thử lại sau.');
    }
    return bookingId;
  } catch (err: any) {
    return rejectWithValue(err?.message || 'Lỗi khi hủy đặt chỗ');
  }
});

const bookingsSlice = createSlice({
  name: 'bookings',
  initialState,
  reducers: {
    setBookingsFromSync: (state, action: PayloadAction<Booking[]>) => {
      state.items = action.payload;
      state.status = 'succeeded';
      state.error = null;
    },
    markBookingCancelledLocal: (state, action: PayloadAction<string>) => {
      const target = state.items.find((b) => b.id === action.payload);
      if (target) {
        target.status = 'cancelled';
      }
    },
    clearBookingsState: (state) => {
      state.items = [];
      state.status = 'idle';
      state.cancellingId = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // READ: fetchUserBookingsThunk
      .addCase(fetchUserBookingsThunk.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchUserBookingsThunk.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchUserBookingsThunk.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? action.error.message ?? 'Lỗi tải dữ liệu';
      })
      // UPDATE (Cancel): cancelBookingThunk
      .addCase(cancelBookingThunk.pending, (state, action) => {
        state.cancellingId = action.meta.arg;
        state.error = null;
      })
      .addCase(cancelBookingThunk.fulfilled, (state, action) => {
        state.cancellingId = null;
        const target = state.items.find((b) => b.id === action.payload);
        if (target) {
          target.status = 'cancelled';
        }
      })
      .addCase(cancelBookingThunk.rejected, (state, action) => {
        state.cancellingId = null;
        state.error = action.payload ?? action.error.message ?? 'Không thể hủy đặt chỗ';
      });
  },
  selectors: {
    selectAllBookings: (sliceState) => sliceState.items,
    selectBookingsStatus: (sliceState) => sliceState.status,
    selectCancellingBookingId: (sliceState) => sliceState.cancellingId,
    selectBookingsError: (sliceState) => sliceState.error,
  },
});

export const {
  setBookingsFromSync,
  markBookingCancelledLocal,
  clearBookingsState,
} = bookingsSlice.actions;

export const {
  selectAllBookings,
  selectBookingsStatus,
  selectCancellingBookingId,
  selectBookingsError,
} = bookingsSlice.selectors;

// Memoized Selectors tính toán dữ liệu dẫn xuất
export const selectBookingStats = createSelector([selectAllBookings], (items) => {
  const confirmed = items.filter((b) => b.status === 'confirmed').length;
  const pending = items.filter((b) => b.status === 'pending').length;
  const cancelled = items.filter((b) => b.status === 'cancelled').length;
  const completed = items.filter((b) => b.status === 'completed').length;
  return {
    total: items.length,
    confirmed,
    pending,
    cancelled,
    completed,
  };
});

export default bookingsSlice.reducer;
