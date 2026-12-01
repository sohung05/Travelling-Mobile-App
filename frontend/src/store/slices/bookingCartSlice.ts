import { createSlice, createSelector, PayloadAction } from '@reduxjs/toolkit';
import { Destination } from '../../types';
import { getDestinationPrice } from '../../utils/destination';

/**
 * Redux Toolkit Slice quản lý Giỏ dịch vụ đặt tour (Client State)
 * Áp dụng kiến thức từ tài liệu môn học:
 * - createSlice (Redux Toolkit 2.x + Immer)
 * - Selectors tích hợp trong createSlice (RTK 2.0+)
 * - createSelector (Memoization tránh re-render thừa cho các phép tính dẫn xuất)
 */

export interface TourServiceItem {
  id: string;
  name: string;
  description: string;
  price: number;
  duration: string;
  icon: string;
  included: string[];
  optional: string[];
}

export const TOUR_SERVICE_CATALOG: TourServiceItem[] = [
  {
    id: '1',
    name: 'Gói Cơ Bản',
    description: 'Dịch vụ cơ bản cho chuyến đi',
    price: 0,
    duration: 'Bao gồm',
    icon: 'checkmark-circle',
    included: [
      'Khách sạn 3 sao',
      'Bữa sáng',
      'Hướng dẫn viên',
      'Xe đưa đón sân bay',
    ],
    optional: [],
  },
  {
    id: '2',
    name: 'Gói Nâng Cao',
    description: 'Dịch vụ cao cấp với nhiều tiện ích',
    price: 4990000,
    duration: 'Phổ biến',
    icon: 'star',
    included: [
      'Khách sạn 4 sao',
      'Bữa sáng + tối',
      'Hướng dẫn viên chuyên nghiệp',
      'Xe đưa đón VIP',
      'Bảo hiểm du lịch',
    ],
    optional: [],
  },
  {
    id: '3',
    name: 'Gói Luxury',
    description: 'Trải nghiệm cao cấp nhất',
    price: 12990000,
    duration: '',
    icon: 'diamond',
    included: [
      'Khách sạn 5 sao',
      'Tất cả bữa ăn',
      'Hướng dẫn viên riêng',
      'Xe limousine',
      'Bảo hiểm cao cấp',
      'Spa & massage',
    ],
    optional: [],
  },
  {
    id: '4',
    name: 'Chụp ảnh kỷ niệm',
    description: 'Dịch vụ chụp ảnh chuyên nghiệp',
    price: 1290000,
    duration: '+1.290.000 ₫',
    icon: 'camera',
    included: [
      'Chụp ảnh chuyên nghiệp',
      'Chỉnh sửa ảnh',
      'Album kỹ thuật số',
    ],
    optional: [],
  },
];

const MAIN_PACKAGE_IDS = ['1', '2', '3'];

export interface BookingCartState {
  destination: Destination | null;
  selectedServices: string[];
  participants: number;
  departureDate: string;
  returnDate: string;
}

const initialState: BookingCartState = {
  destination: null,
  selectedServices: [],
  participants: 1,
  departureDate: '',
  returnDate: '',
};

const bookingCartSlice = createSlice({
  name: 'bookingCart',
  initialState,
  reducers: {
    // Khởi tạo nháp đặt tour mới khi người dùng chọn một điểm đến
    initBookingDraft: (state, action: PayloadAction<Destination>) => {
      state.destination = action.payload;
      state.selectedServices = [];
      state.participants = 1;
      state.departureDate = '';
      state.returnDate = '';
    },

    // Chọn / bỏ chọn gói dịch vụ (chỉ chọn 1 gói chính 1/2/3, dịch vụ bổ sung chọn nhiều)
    toggleBookingService: (state, action: PayloadAction<string>) => {
      const serviceId = action.payload;
      if (MAIN_PACKAGE_IDS.includes(serviceId)) {
        if (state.selectedServices.includes(serviceId)) {
          state.selectedServices = state.selectedServices.filter(
            (id) => !MAIN_PACKAGE_IDS.includes(id)
          );
        } else {
          state.selectedServices = [
            ...state.selectedServices.filter((id) => !MAIN_PACKAGE_IDS.includes(id)),
            serviceId,
          ];
        }
      } else {
        if (state.selectedServices.includes(serviceId)) {
          state.selectedServices = state.selectedServices.filter((id) => id !== serviceId);
        } else {
          state.selectedServices.push(serviceId);
        }
      }
    },

    // Tăng / giảm số lượng thành viên (1 - 8 người)
    incrementParticipants: (state) => {
      state.participants = Math.min(8, state.participants + 1);
    },
    decrementParticipants: (state) => {
      state.participants = Math.max(1, state.participants - 1);
    },
    setParticipants: (state, action: PayloadAction<number>) => {
      state.participants = Math.max(1, Math.min(8, action.payload));
    },

    // Cập nhật ngày khởi hành & ngày kết thúc
    setBookingDates: (
      state,
      action: PayloadAction<{ departureDate: string; returnDate: string }>
    ) => {
      state.departureDate = action.payload.departureDate;
      state.returnDate = action.payload.returnDate;
    },

    // Xóa toàn bộ giỏ dịch vụ đặt tour
    clearBookingDraft: (state) => {
      state.destination = null;
      state.selectedServices = [];
      state.participants = 1;
      state.departureDate = '';
      state.returnDate = '';
    },
  },
  // RTK 2.0+ built-in selectors (nhận sliceState trực tiếp)
  selectors: {
    selectBookingDestination: (sliceState) => sliceState.destination,
    selectSelectedServices: (sliceState) => sliceState.selectedServices,
    selectParticipants: (sliceState) => sliceState.participants,
    selectDepartureDate: (sliceState) => sliceState.departureDate,
    selectReturnDate: (sliceState) => sliceState.returnDate,
  },
});

export const {
  initBookingDraft,
  toggleBookingService,
  incrementParticipants,
  decrementParticipants,
  setParticipants,
  setBookingDates,
  clearBookingDraft,
} = bookingCartSlice.actions;

export const {
  selectBookingDestination,
  selectSelectedServices,
  selectParticipants,
  selectDepartureDate,
  selectReturnDate,
} = bookingCartSlice.selectors;

// Memoized Selectors bằng createSelector (Reselect tích hợp trong Redux Toolkit)
// Chỉ tính toán lại khi destination, selectedServices hoặc participants thay đổi
export const selectSelectedServiceItems = createSelector(
  [selectSelectedServices],
  (selectedIds): TourServiceItem[] =>
    selectedIds
      .map((id) => TOUR_SERVICE_CATALOG.find((s) => s.id === id))
      .filter((item): item is TourServiceItem => Boolean(item))
);

export const selectHasMainPackage = createSelector(
  [selectSelectedServices],
  (selectedIds): boolean => selectedIds.some((id) => MAIN_PACKAGE_IDS.includes(id))
);

export const selectBaseTourSubtotal = createSelector(
  [selectBookingDestination, selectParticipants],
  (destination, participants): number => getDestinationPrice(destination) * participants
);

export const selectServicesSubtotal = createSelector(
  [selectSelectedServiceItems, selectParticipants],
  (services, participants): number =>
    services.reduce((sum, service) => sum + service.price * participants, 0)
);

export const selectBookingTotalPrice = createSelector(
  [selectBaseTourSubtotal, selectServicesSubtotal],
  (baseSubtotal, servicesSubtotal): number => baseSubtotal + servicesSubtotal
);

export const selectBookingTax = createSelector(
  [selectBookingTotalPrice],
  (subtotal): number => Math.round(subtotal * 0.1)
);

export const selectBookingGrandTotal = createSelector(
  [selectBookingTotalPrice, selectBookingTax],
  (subtotal, tax): number => subtotal + tax
);

export default bookingCartSlice.reducer;
