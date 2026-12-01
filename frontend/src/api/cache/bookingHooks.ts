import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Booking } from '../../types';
import { bookingService } from '../bookingService';

/**
 * TanStack Query v5 Hooks cho Bookings kèm Optimistic Update
 * Áp dụng Bài 5 Phần 3 & Phần 5 trong tài liệu môn học:
 * - useQuery với queryKey có tham số [userId], enabled, staleTime, gcTime
 * - useMutation với Optimistic Update 4 bước:
 *   1. cancelQueries (tránh refetch nền ghi đè)
 *   2. getQueryData (lưu snapshot trạng thái cũ)
 *   3. setQueryData (cập nhật giao diện tức thì trước khi server phản hồi)
 *   4. onError (hoàn tác snapshot nếu lỗi) + onSettled (invalidateQueries đồng bộ server)
 */

export const bookingsQueryKeys = {
  all: ['bookings'] as const,
  byUser: (userId: string | undefined) => ['bookings', 'user', userId] as const,
  detail: (bookingId: string | undefined) => ['bookings', 'detail', bookingId] as const,
};

export const useUserBookingsQuery = (userId: string | undefined) => {
  return useQuery<Booking[]>({
    queryKey: bookingsQueryKeys.byUser(userId),
    queryFn: async () => {
      if (!userId) return [];
      return await bookingService.getUserBookings(userId);
    },
    enabled: !!userId,
    staleTime: 2 * 60 * 1000, // 2 phút
    gcTime: 10 * 60 * 1000,   // 10 phút
  });
};

export const useCancelBookingOptimistic = (userId: string | undefined) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (bookingId: string) => {
      const success = await bookingService.cancelBooking(bookingId);
      if (!success) {
        throw new Error('Không thể hủy đặt chỗ. Vui lòng thử lại sau.');
      }
      return bookingId;
    },

    // Optimistic Update: cập nhật cache ngay lập tức trước khi chờ server
    onMutate: async (bookingId: string) => {
      const queryKey = bookingsQueryKeys.byUser(userId);
      // 1. Hủy các refetch đang chạy
      await queryClient.cancelQueries({ queryKey });
      // 2. Lưu bản sao dữ liệu cũ để hoàn tác nếu lỗi
      const previousBookings = queryClient.getQueryData<Booking[]>(queryKey);
      // 3. Sửa cache lạc quan (đổi status -> 'cancelled')
      queryClient.setQueryData<Booking[]>(queryKey, (old = []) =>
        old.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b))
      );
      return { previousBookings };
    },

    // 4. Nếu server báo lỗi -> hoàn tác về dữ liệu cũ
    onError: (_err, _bookingId, context) => {
      if (context?.previousBookings) {
        queryClient.setQueryData(bookingsQueryKeys.byUser(userId), context.previousBookings);
      }
    },

    // Luôn đồng bộ lại với server sau khi hoàn tất
    onSettled: () => {
      if (userId) {
        queryClient.invalidateQueries({ queryKey: bookingsQueryKeys.byUser(userId) });
      }
    },
  });
};
