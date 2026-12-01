import React from 'react';
import { Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { YStack, XStack, Text, Button } from 'tamagui';
import { Destination } from '../types';
import { formatPriceAmount, getDestinationPrice, getDestinationRating } from '../utils/destination';

interface TamaguiTourCardProps {
  tour: Destination;
  onViewDetail: (tour: Destination) => void;
  onBookNow: (tour: Destination) => void;
}

/**
 * Thẻ Tour tương tác xây dựng bằng Tamagui UI (YStack, XStack, Text, Button)
 * Hiển thị trong khung Chat AI kèm nút điều hướng "Xem chi tiết" và "Đặt ngay"
 */
export const TamaguiTourCard: React.FC<TamaguiTourCardProps> = ({
  tour,
  onViewDetail,
  onBookNow,
}) => {
  const rating = getDestinationRating(tour).toFixed(1);
  const priceText = formatPriceAmount(getDestinationPrice(tour));
  const locationTag = tour.location?.city || tour.country || 'Việt Nam';
  const highlightText =
    tour.highlights && tour.highlights.length > 0
      ? tour.highlights.slice(0, 2).join(' • ')
      : 'Khách sạn tiêu chuẩn • Bữa sáng • HDV';

  return (
    <YStack
      bg="#FFFFFF"
      rounded={14}
      borderWidth={1.5}
      borderColor="#3B82F6"
      overflow="hidden"
    >
      {/* Thanh tiêu đề trên cùng */}
      <XStack
        items="center"
        justify="space-between"
        bg="#F8FAFC"
        px={12}
        py={8}
        borderBottomWidth={1}
        borderBottomColor="#E2E8F0"
        gap={8}
      >
        <XStack items="center" flex={1} gap={4}>
          <Ionicons name="location-outline" size={15} color="#2563EB" />
          <Text fontWeight="700" fontSize={13} color="#0F172A" numberOfLines={1} flex={1}>
            {tour.name}
          </Text>
        </XStack>

        <XStack
          items="center"
          bg="#FEF3C7"
          px={8}
          py={3}
          rounded={10}
          gap={4}
          maxW={145}
        >
          <Ionicons name="star" size={11} color="#D97706" />
          <Text fontWeight="700" fontSize={11} color="#B45309" numberOfLines={1}>
            {rating} sao • {locationTag}
          </Text>
        </XStack>
      </XStack>

      {/* Thân thẻ: Ảnh thu nhỏ + Thông tin & Giá VNĐ */}
      <XStack p={12} gap={12} items="center">
        <Image
          source={{
            uri:
              tour.imageUrl ||
              tour.images?.[0] ||
              'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600',
          }}
          style={{
            width: 92,
            height: 92,
            borderRadius: 10,
            backgroundColor: '#E2E8F0',
          }}
          resizeMode="cover"
        />

        <YStack flex={1} justify="space-between" gap={4}>
          <Text fontWeight="700" fontSize={14} color="#1D4ED8" numberOfLines={1}>
            Gói Tiêu chuẩn • {tour.category || 'Trọn gói'}
          </Text>

          <XStack items="center" flexWrap="wrap" gap={10}>
            <XStack items="center" gap={4}>
              <Ionicons name="time-outline" size={13} color="#64748B" />
              <Text fontSize={12} color="#475569">
                {tour.duration || '4 days'}
              </Text>
            </XStack>
            <XStack items="center" gap={4}>
              <Ionicons name="people-outline" size={13} color="#64748B" />
              <Text fontSize={12} color="#475569">
                Tối đa 8 người
              </Text>
            </XStack>
          </XStack>

          <XStack items="center" gap={4}>
            <Ionicons name="bed-outline" size={13} color="#64748B" />
            <Text fontSize={12} color="#475569" numberOfLines={1} shrink={1}>
              {highlightText}
            </Text>
          </XStack>

          <XStack items="center" justify="space-between" flexWrap="wrap" mt={4} gap={6}>
            <XStack
              items="baseline"
              bg="#FFF1F2"
              borderWidth={1}
              borderColor="#FECDD3"
              px={8}
              py={4}
              rounded={8}
            >
              <Text fontWeight="700" fontSize={13} color="#BE123C">
                {priceText}
              </Text>
              <Text fontSize={11} color="#9F1239">
                {' '}/người
              </Text>
            </XStack>

            <YStack
              bg="#ECFDF5"
              borderWidth={1}
              borderColor="#A7F3D0"
              px={8}
              py={3}
              rounded={8}
            >
              <Text fontWeight="700" fontSize={11} color="#047857">
                Còn chỗ
              </Text>
            </YStack>
          </XStack>
        </YStack>
      </XStack>

      {/* 2 Nút Tamagui: Xem chi tiết & Đặt ngay */}
      <XStack px={12} pb={12} pt={2} gap={10}>
        <Button
          flex={1}
          height={38}
          bg="#FFFFFF"
          borderWidth={1}
          borderColor="#CBD5E1"
          rounded={8}
          onPress={() => onViewDetail(tour)}
        >
          <XStack items="center" justify="center" gap={6}>
            <Text fontWeight="700" fontSize={13} color="#0F172A">
              Xem chi tiết
            </Text>
            <Ionicons name="open-outline" size={15} color="#0F172A" />
          </XStack>
        </Button>

        <Button
          flex={1}
          height={38}
          bg="#1D4ED8"
          rounded={8}
          onPress={() => onBookNow(tour)}
        >
          <XStack items="center" justify="center" gap={6}>
            <Ionicons name="calendar-outline" size={15} color="#FFFFFF" />
            <Text fontWeight="700" fontSize={13} color="#FFFFFF">
              Đặt ngay
            </Text>
          </XStack>
        </Button>
      </XStack>
    </YStack>
  );
};
