import { useWindowDimensions } from 'react-native';

/**
 * Hook Responsive cho Điện thoại xoay ngang, Tablet & iPad
 * Sử dụng useWindowDimensions() để tự động cập nhật bố cục theo thời gian thực khi xoay màn hình
 */
export const useResponsive = () => {
  const { width, height } = useWindowDimensions();

  const isLandscape = width > height;
  const isTablet = width >= 768;
  const isLargeTablet = width >= 1024;
  const isWide = width >= 600; // Bao gồm điện thoại xoay ngang + Tablet / iPad

  // Số cột lưới cho thẻ dạng Grid (Favorites, Home popular)
  const gridColumns = isLargeTablet ? 4 : isWide ? 3 : 2;
  const gridItemWidth = `${100 / gridColumns}%` as `${number}%`;

  // Số cột cho danh sách dạng Card ngang (Explore, Bookings)
  const listColumns = isWide ? 2 : 1;
  const listItemWidth = isWide ? ('48.8%' as const) : ('100%' as const);

  // Chiều rộng tối đa nội dung trên Tablet/iPad để giao diện không bị kéo giãn quá rộng
  const contentMaxWidth = isTablet ? 1020 : undefined;

  return {
    width,
    height,
    isLandscape,
    isTablet,
    isLargeTablet,
    isWide,
    gridColumns,
    gridItemWidth,
    listColumns,
    listItemWidth,
    contentMaxWidth,
  };
};
