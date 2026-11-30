import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { COLORS, SIZES, FONTS, SHADOWS } from '../constants/theme';
import { CHATBOT_ASSETS } from '../constants/images';
import { ChatMessage, Destination } from '../types';
import { chatbotService, TRAVEL_PROMPT_SUGGESTIONS } from '../api/chatbotService';
import { formatPriceAmount, getDestinationPrice, getDestinationRating } from '../utils/destination';
import { useWebMouseDrag } from '../utils/useWebMouseDrag';

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome_1',
    sender: 'assistant',
    text: `👋 Xin chào! Tôi là **Trợ lý du lịch AI** của Travelling App.\n\nTôi có thể giúp bạn:\n• 🏖️ Tư vấn & gợi ý tour du lịch theo sở thích.\n• 📅 Lên lịch trình khám phá (Tokyo, Bali, Paris, Phú Quốc...).\n• 💰 Tìm kiếm các gói tour tiết kiệm chi phí.\n• 📜 Giải đáp chính sách đặt chỗ, thanh toán & hoàn hủy.\n\nBạn đang muốn khám phá điểm đến nào?`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  },
];

export const ChatBotScreen = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList>(null);
  useWebMouseDrag();

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Cuộn xuống tin nhắn mới nhất
  const scrollToBottom = (animated = true) => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated });
    }, 120);
  };

  useEffect(() => {
    scrollToBottom(false);
  }, []);

  const handleSendMessage = async (textToSend?: string) => {
    const content = (textToSend || inputText).trim();
    if (!content || isLoading) return;

    const userMessage: ChatMessage = {
      id: `msg_user_${Date.now()}`,
      sender: 'user',
      text: content,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setIsLoading(true);
    scrollToBottom();

    try {
      const { text: responseText, destinations: matchedTours } =
        await chatbotService.sendMessageWithCards(content, 'travel_session_default', messages);
      const botMessage: ChatMessage = {
        id: `msg_bot_${Date.now()}`,
        sender: 'assistant',
        text: responseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        destinations: matchedTours,
      };
      setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      const errorMessage: ChatMessage = {
        id: `msg_err_${Date.now()}`,
        sender: 'assistant',
        text: 'Rất tiếc, đã xảy ra lỗi kết nối với trợ lý AI. Vui lòng thử lại sau giây lát!',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      scrollToBottom();
    }
  };

  const handleClearHistory = () => {
    if (Platform.OS === 'web') {
      const confirmed = window.confirm('Bạn có muốn xóa lịch sử cuộc trò chuyện này và bắt đầu lại?');
      if (confirmed) {
        setMessages(INITIAL_MESSAGES);
      }
      return;
    }

    Alert.alert(
      'Làm mới đoạn chat',
      'Bạn có muốn xóa lịch sử cuộc trò chuyện này và bắt đầu lại?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Làm mới',
          style: 'destructive',
          onPress: () => {
            setMessages(INITIAL_MESSAGES);
          },
        },
      ]
    );
  };

  const renderTourCard = (tour: Destination) => {
    const rating = getDestinationRating(tour).toFixed(1);
    const priceText = formatPriceAmount(getDestinationPrice(tour));
    const locationTag = tour.location?.city || tour.country || 'Việt Nam';
    const highlightText =
      tour.highlights && tour.highlights.length > 0
        ? tour.highlights.slice(0, 2).join(' • ')
        : 'Khách sạn tiêu chuẩn • Bữa sáng • HDV';

    return (
      <View key={tour.id} style={styles.tourCard}>
        {/* Thanh tiêu đề trên cùng: Icon vị trí + Tên tour + Nhãn số sao */}
        <View style={styles.tourCardTopBar}>
          <View style={styles.tourCardLocationRow}>
            <Ionicons name="location-outline" size={15} color="#2563EB" />
            <Text style={styles.tourCardTopTitle} numberOfLines={1}>
              {tour.name}
            </Text>
          </View>
          <View style={styles.tourCardRatingBadge}>
            <Ionicons name="star" size={11} color="#D97706" />
            <Text style={styles.tourCardRatingText} numberOfLines={1}>
              {rating} sao • {locationTag}
            </Text>
          </View>
        </View>

        {/* Phần thân thẻ: Ảnh bên trái + Thông tin & Giá bên phải */}
        <View style={styles.tourCardBody}>
          <Image
            source={{
              uri:
                tour.imageUrl ||
                tour.images?.[0] ||
                'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600',
            }}
            style={styles.tourCardImage}
            resizeMode="cover"
          />

          <View style={styles.tourCardInfo}>
            <Text style={styles.tourCardPackageTitle} numberOfLines={1}>
              Gói Tiêu chuẩn • {tour.category || 'Trọn gói'}
            </Text>

            <View style={styles.tourCardSpecsRow}>
              <View style={styles.tourCardSpecItem}>
                <Ionicons name="time-outline" size={13} color="#64748B" />
                <Text style={styles.tourCardSpecText}>{tour.duration || '4 days'}</Text>
              </View>
              <View style={styles.tourCardSpecItem}>
                <Ionicons name="people-outline" size={13} color="#64748B" />
                <Text style={styles.tourCardSpecText}>Tối đa 8 người</Text>
              </View>
            </View>

            <View style={styles.tourCardSpecItem}>
              <Ionicons name="bed-outline" size={13} color="#64748B" />
              <Text style={styles.tourCardSpecText} numberOfLines={1}>
                {highlightText}
              </Text>
            </View>

            <View style={styles.tourCardPriceRow}>
              <View style={styles.tourCardPricePill}>
                <Text style={styles.tourCardPriceText}>{priceText}</Text>
                <Text style={styles.tourCardPriceUnit}> /người</Text>
              </View>

              <View style={styles.tourCardAvailBadge}>
                <Text style={styles.tourCardAvailText}>Còn chỗ</Text>
              </View>
            </View>
          </View>
        </View>

        {/* 2 Nút hành động: Xem chi tiết (sang Ảnh 2) & Đặt ngay (sang Ảnh 3) */}
        <View style={styles.tourCardActionsRow}>
          <TouchableOpacity
            style={styles.tourCardDetailButton}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('DestinationDetail', { destination: tour })}
          >
            <Text style={styles.tourCardDetailButtonText}>Xem chi tiết</Text>
            <Ionicons name="open-outline" size={15} color="#0F172A" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tourCardBookButton}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('TourServices', { destination: tour })}
          >
            <Ionicons name="calendar-outline" size={15} color="#FFFFFF" />
            <Text style={styles.tourCardBookButtonText}>Đặt ngay</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderMessageItem = ({ item }: { item: ChatMessage }) => {
    const isUser = item.sender === 'user';
    const hasTours = !isUser && item.destinations && item.destinations.length > 0;

    return (
      <View
        style={[
          styles.messageRow,
          isUser ? styles.userMessageRow : styles.assistantMessageRow,
        ]}
      >
        {!isUser && (
          <View style={styles.botAvatarBadge}>
            <Image
              source={CHATBOT_ASSETS.explorerRobot3D}
              style={styles.botAvatarImage}
              resizeMode="cover"
            />
          </View>
        )}

        <View style={styles.messageColumnWrapper}>
          <View
            style={[
              styles.messageBubble,
              isUser ? styles.userBubble : styles.assistantBubble,
            ]}
          >
            <Text
              style={[
                styles.messageText,
                isUser ? styles.userMessageText : styles.assistantMessageText,
              ]}
            >
              {item.text}
            </Text>

            <Text
              style={[
                styles.timestampText,
                isUser ? styles.userTimestamp : styles.assistantTimestamp,
              ]}
            >
              {item.timestamp}
            </Text>
          </View>

          {hasTours && (
            <View style={styles.tourCardsContainer}>
              {item.destinations!.map((tour) => renderTourCard(tour))}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* 1. Header Trợ Lý AI */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <View style={styles.headerAvatarWrapper}>
            <View style={styles.headerAvatar}>
              <Image
                source={CHATBOT_ASSETS.explorerRobot3D}
                style={styles.headerAvatarImage}
                resizeMode="cover"
              />
            </View>
            <View style={styles.headerOnlineDot} />
          </View>

          <View style={styles.headerTextGroup}>
            <Text style={styles.headerTitle}>Trợ lý du lịch AI</Text>
            <Text style={styles.headerSubtitle}>Trực tuyến • Hỗ trợ 24/7</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleClearHistory}
          accessibilityLabel="Làm mới"
        >
          <Ionicons name="refresh-outline" size={22} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
      >
        {/* 2. Danh sách tin nhắn */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessageItem}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            isLoading ? (
              <View style={styles.typingIndicatorRow}>
                <View style={styles.botAvatarBadge}>
                  <Image
                    source={CHATBOT_ASSETS.explorerRobot3D}
                    style={styles.botAvatarImage}
                    resizeMode="cover"
                  />
                </View>
                <View style={styles.typingBubble}>
                  <ActivityIndicator size="small" color="#0D9488" />
                  <Text style={styles.typingText}>Trợ lý đang suy nghĩ...</Text>
                </View>
              </View>
            ) : null
          }
        />

        {/* 3. Gợi ý câu hỏi nhanh (Example Prompts kế thừa từ ai-pdf-chatbot-langchain) */}
        <View style={styles.suggestionsContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.suggestionsScroll}
          >
            {TRAVEL_PROMPT_SUGGESTIONS.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.suggestionChip}
                activeOpacity={0.7}
                onPress={() => handleSendMessage(item.prompt)}
              >
                <Ionicons
                  name={item.icon as any}
                  size={15}
                  color="#0D9488"
                  style={styles.suggestionIcon}
                />
                <Text style={styles.suggestionText}>{item.title}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* 4. Thanh nhập câu hỏi */}
        <View style={[styles.inputBarWrapper, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.inputInnerContainer}>
            <TextInput
              style={styles.textInput}
              placeholder="Hỏi bất kỳ điều gì về chuyến đi..."
              placeholderTextColor="#94A3B8"
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={400}
              editable={!isLoading}
            />

            {inputText.length > 0 && (
              <TouchableOpacity
                style={styles.clearInputButton}
                onPress={() => setInputText('')}
              >
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.sendButton,
                inputText.trim().length === 0 || isLoading
                  ? styles.sendButtonDisabled
                  : styles.sendButtonActive,
              ]}
              disabled={inputText.trim().length === 0 || isLoading}
              onPress={() => handleSendMessage()}
            >
              <Ionicons
                name="send"
                size={18}
                color="#FFFFFF"
                style={styles.sendIcon}
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  keyboardContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 6,
  },
  headerAvatarWrapper: {
    position: 'relative',
    marginRight: 10,
  },
  headerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CCECE7',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerAvatarImage: {
    width: '100%',
    height: '100%',
  },
  headerOnlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  headerTextGroup: {
    justifyContent: 'center',
  },
  headerTitle: {
    ...FONTS.bold,
    fontSize: 16,
    color: COLORS.text,
  },
  headerSubtitle: {
    ...FONTS.regular,
    fontSize: 12,
    color: '#10B981',
    marginTop: 1,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messagesList: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: 16,
    alignItems: 'flex-end',
  },
  userMessageRow: {
    justifyContent: 'flex-end',
  },
  assistantMessageRow: {
    justifyContent: 'flex-start',
  },
  botAvatarBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CCECE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 4,
    overflow: 'hidden',
  },
  botAvatarImage: {
    width: '100%',
    height: '100%',
  },
  messageColumnWrapper: {
    maxWidth: '86%',
    flexShrink: 1,
  },
  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  tourCardsContainer: {
    marginTop: 10,
    gap: 10,
  },
  tourCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#3B82F6',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#1E3A8A',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  tourCardTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  tourCardLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 4,
  },
  tourCardTopTitle: {
    ...FONTS.bold,
    fontSize: 13,
    color: '#0F172A',
    flex: 1,
  },
  tourCardRatingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 4,
    maxWidth: 140,
  },
  tourCardRatingText: {
    ...FONTS.bold,
    fontSize: 11,
    color: '#B45309',
  },
  tourCardBody: {
    flexDirection: 'row',
    padding: 12,
    gap: 12,
    alignItems: 'center',
  },
  tourCardImage: {
    width: 92,
    height: 92,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
  tourCardInfo: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 4,
  },
  tourCardPackageTitle: {
    ...FONTS.bold,
    fontSize: 14,
    color: '#1D4ED8',
  },
  tourCardSpecsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  tourCardSpecItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tourCardSpecText: {
    ...FONTS.regular,
    fontSize: 12,
    color: '#475569',
    flexShrink: 1,
  },
  tourCardPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    marginTop: 4,
    gap: 6,
  },
  tourCardPricePill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tourCardPriceText: {
    ...FONTS.bold,
    fontSize: 13,
    color: '#BE123C',
  },
  tourCardPriceUnit: {
    ...FONTS.regular,
    fontSize: 11,
    color: '#9F1239',
  },
  tourCardAvailBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tourCardAvailText: {
    ...FONTS.bold,
    fontSize: 11,
    color: '#047857',
  },
  tourCardActionsRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingBottom: 12,
    paddingTop: 2,
    gap: 10,
  },
  tourCardDetailButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingVertical: 9,
    gap: 6,
  },
  tourCardDetailButtonText: {
    ...FONTS.bold,
    fontSize: 13,
    color: '#0F172A',
  },
  tourCardBookButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1D4ED8',
    borderRadius: 8,
    paddingVertical: 9,
    gap: 6,
  },
  tourCardBookButtonText: {
    ...FONTS.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  userBubble: {
    backgroundColor: '#0D9488',
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
  },
  userMessageText: {
    color: '#FFFFFF',
    ...FONTS.regular,
  },
  assistantMessageText: {
    color: '#1E293B',
    ...FONTS.regular,
  },
  timestampText: {
    fontSize: 10,
    marginTop: 6,
  },
  userTimestamp: {
    color: 'rgba(255, 255, 255, 0.75)',
    textAlign: 'right',
  },
  assistantTimestamp: {
    color: '#94A3B8',
    textAlign: 'left',
  },
  typingIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  typingText: {
    fontSize: 13,
    color: '#64748B',
    fontStyle: 'italic',
  },
  suggestionsContainer: {
    backgroundColor: 'transparent',
    paddingVertical: 8,
  },
  suggestionsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6F5',
    borderWidth: 1,
    borderColor: '#CCECE7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  suggestionIcon: {
    marginRight: 6,
  },
  suggestionText: {
    fontSize: 13,
    color: '#0D9488',
    fontWeight: '600',
  },
  inputBarWrapper: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  inputInnerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 6,
    minHeight: 48,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
    maxHeight: 100,
    paddingTop: Platform.OS === 'ios' ? 8 : 4,
    paddingBottom: Platform.OS === 'ios' ? 8 : 4,
  },
  clearInputButton: {
    padding: 4,
    marginRight: 4,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonActive: {
    backgroundColor: '#0D9488',
  },
  sendButtonDisabled: {
    backgroundColor: '#CBD5E1',
  },
  sendIcon: {
    marginLeft: 2,
  },
});

export default ChatBotScreen;
