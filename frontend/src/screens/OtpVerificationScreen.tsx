import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { COLORS, SIZES, FONTS } from '../constants/theme';
import { RootStackParamList } from '../types';
import { Button } from '../components';
import { useAuth } from '../contexts/AuthContext';
import { useDarkMode } from '../contexts/DarkModeContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type OtpRouteProp = RouteProp<RootStackParamList, 'OtpVerification'>;

const OTP_LENGTH = 6;
const COUNTDOWN_SECONDS = 60;

const OtpVerificationScreen = () => {
  const { colors } = useDarkMode();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<OtpRouteProp>();
  const { register, sendOtp } = useAuth();

  const registrationData = route.params?.registrationData;
  const email = registrationData?.email || '';

  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [countdown, setCountdown] = useState<number>(COUNTDOWN_SECONDS);
  const [canResend, setCanResend] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isResending, setIsResending] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successNotice, setSuccessNotice] = useState<string>('');

  const inputRefs = useRef<Array<TextInput | null>>([]);

  // Countdown timer
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (countdown > 0) {
      timer = setTimeout(() => {
        setCountdown(prev => prev - 1);
      }, 1000);
    } else {
      setCanResend(true);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [countdown]);

  const handleOtpChange = (value: string, index: number) => {
    setErrorMessage('');
    setSuccessNotice('');

    // Handle paste of complete 6-digit string
    const cleaned = value.replace(/[^0-9]/g, '');
    if (cleaned.length > 1) {
      const digits = cleaned.slice(0, OTP_LENGTH).split('');
      const newOtp = [...otp];
      digits.forEach((digit, idx) => {
        if (idx < OTP_LENGTH) newOtp[idx] = digit;
      });
      setOtp(newOtp);
      const nextFocus = Math.min(digits.length, OTP_LENGTH - 1);
      inputRefs.current[nextFocus]?.focus();
      return;
    }

    const digit = cleaned.slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);

    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResendOtp = async () => {
    if (!canResend || isResending) return;

    setIsResending(true);
    setErrorMessage('');
    setSuccessNotice('');

    try {
      await sendOtp(email);
      setSuccessNotice('Mã OTP mới đã được gửi đến email của bạn!');
      setCountdown(COUNTDOWN_SECONDS);
      setCanResend(false);
      setOtp(Array(OTP_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } catch (error: any) {
      const msg = error instanceof Error ? error.message : 'Không thể gửi lại mã OTP. Vui lòng thử lại sau.';
      setErrorMessage(msg);
    } finally {
      setIsResending(false);
    }
  };

  const handleVerifyAndRegister = async () => {
    const fullOtp = otp.join('').trim();
    if (fullOtp.length < OTP_LENGTH) {
      setErrorMessage(`Vui lòng nhập đủ ${OTP_LENGTH} chữ số mã OTP.`);
      return;
    }

    if (!registrationData) {
      setErrorMessage('Không tìm thấy thông tin đăng ký. Vui lòng quay lại và thử lại.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const success = await register({
        name: registrationData.name,
        email: registrationData.email,
        phone: registrationData.phone,
        password: registrationData.password,
        dateOfBirth: registrationData.dateOfBirth,
        gender: registrationData.gender,
        address: registrationData.address,
        otp: fullOtp,
      });

      if (success) {
        navigation.replace('RegisterSuccess');
      } else {
        setErrorMessage('Đăng ký thất bại. Vui lòng kiểm tra lại mã OTP.');
      }
    } catch (error: any) {
      const msg = error instanceof Error ? error.message : 'Xác thực OTP thất bại. Vui lòng thử lại.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Editorial Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={20} color={COLORS.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>XÁC THỰC TÀI KHOẢN</Text>
        <View style={styles.placeholder} />
      </View>

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.inner}>
            {/* Top Icon Badge */}
            <View style={styles.iconContainer}>
              <View style={styles.iconCircle}>
                <Ionicons name="mail-unread-outline" size={38} color={COLORS.primary} />
              </View>
            </View>

            {/* Title & Subtitle */}
            <Text style={styles.title}>Nhập mã OTP</Text>
            <Text style={styles.subtitle}>
              Mã xác thực 6 chữ số đã được gửi đến địa chỉ email
            </Text>

            {/* Email Pill Badge */}
            <View style={styles.emailBadge}>
              <Ionicons name="mail" size={14} color={COLORS.primary} />
              <Text style={styles.emailText}>{email}</Text>
            </View>

            {/* 6 Digit Input Boxes */}
            <View style={styles.otpBoxesRow}>
              {otp.map((digit, index) => {
                const isFocused = inputRefs.current[index]?.isFocused();
                const isFilled = !!digit;
                return (
                  <View
                    key={index}
                    style={[
                      styles.otpBoxWrapper,
                      isFilled && styles.otpBoxFilled,
                      !!errorMessage && styles.otpBoxError,
                    ]}
                  >
                    <TextInput
                      ref={(ref) => {
                        inputRefs.current[index] = ref;
                      }}
                      style={styles.otpInput}
                      value={digit}
                      onChangeText={(val) => handleOtpChange(val, index)}
                      onKeyPress={(e) => handleKeyPress(e, index)}
                      keyboardType="number-pad"
                      maxLength={OTP_LENGTH}
                      selectTextOnFocus
                      textAlign="center"
                      autoFocus={index === 0}
                    />
                  </View>
                );
              })}
            </View>

            {/* Error or Success notification */}
            {!!errorMessage && (
              <View style={styles.feedbackRow}>
                <Ionicons name="alert-circle" size={16} color={COLORS.error || '#EF4444'} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}

            {!!successNotice && (
              <View style={styles.feedbackRow}>
                <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                <Text style={styles.successText}>{successNotice}</Text>
              </View>
            )}

            {/* Countdown & Resend Section */}
            <View style={styles.resendContainer}>
              {canResend ? (
                <TouchableOpacity
                  onPress={handleResendOtp}
                  disabled={isResending}
                  activeOpacity={0.7}
                  style={styles.resendButton}
                >
                  {isResending ? (
                    <ActivityIndicator size="small" color={COLORS.primary} />
                  ) : (
                    <Text style={styles.resendActiveText}>Gửi lại mã OTP</Text>
                  )}
                </TouchableOpacity>
              ) : (
                <Text style={styles.resendCountdownText}>
                  Gửi lại mã sau{' '}
                  <Text style={styles.countdownHighlight}>
                    00:{countdown < 10 ? `0${countdown}` : countdown}
                  </Text>
                </Text>
              )}
            </View>

            {/* Submit Button */}
            <Button
              title="Xác nhận & Hoàn tất"
              onPress={handleVerifyAndRegister}
              loading={isSubmitting}
              disabled={otp.join('').trim().length < OTP_LENGTH || isSubmitting}
              variant="darkPill"
              size="large"
              style={styles.verifyButton}
            />

            {/* Change Email / Back link */}
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backToRegisterBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="create-outline" size={16} color={COLORS.slate} />
              <Text style={styles.backToRegisterText}>Thay đổi thông tin / Email</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.lg,
    paddingVertical: SIZES.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: SIZES.radiusFull,
    backgroundColor: COLORS.soft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.hairline,
  },
  headerTitle: {
    ...FONTS.bold,
    fontSize: 12,
    color: COLORS.ink,
    letterSpacing: 1,
  },
  placeholder: {
    width: 36,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  inner: {
    padding: SIZES.xl,
    alignItems: 'center',
  },
  iconContainer: {
    marginBottom: SIZES.lg,
    alignItems: 'center',
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#BAE6FD',
  },
  title: {
    ...FONTS.bold,
    fontSize: SIZES.h2,
    color: COLORS.ink,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    ...FONTS.regular,
    fontSize: SIZES.body2,
    color: COLORS.slate,
    textAlign: 'center',
    paddingHorizontal: SIZES.md,
    lineHeight: 22,
  },
  emailBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.soft,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: SIZES.radiusFull,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    marginTop: 10,
    marginBottom: SIZES.xl,
  },
  emailText: {
    ...FONTS.bold,
    fontSize: 13,
    color: COLORS.primary,
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginBottom: SIZES.lg,
    width: '100%',
  },
  otpBoxWrapper: {
    width: 48,
    height: 56,
    borderRadius: 12,
    backgroundColor: COLORS.soft,
    borderWidth: 1.5,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.canvas,
  },
  otpBoxError: {
    borderColor: COLORS.error || '#EF4444',
  },
  otpInput: {
    ...FONTS.bold,
    fontSize: 22,
    color: COLORS.ink,
    width: '100%',
    height: '100%',
    textAlign: 'center',
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: SIZES.md,
    paddingHorizontal: SIZES.md,
  },
  errorText: {
    ...FONTS.regular,
    fontSize: 13,
    color: COLORS.error || '#EF4444',
    textAlign: 'center',
  },
  successText: {
    ...FONTS.regular,
    fontSize: 13,
    color: '#10B981',
    textAlign: 'center',
  },
  resendContainer: {
    marginBottom: SIZES.xl,
    alignItems: 'center',
  },
  resendButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  resendActiveText: {
    ...FONTS.bold,
    fontSize: 14,
    color: COLORS.primary,
    textDecorationLine: 'underline',
  },
  resendCountdownText: {
    ...FONTS.regular,
    fontSize: 13,
    color: COLORS.slate,
  },
  countdownHighlight: {
    ...FONTS.bold,
    color: COLORS.ink,
  },
  verifyButton: {
    width: '100%',
    height: 50,
    marginBottom: SIZES.lg,
  },
  backToRegisterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  backToRegisterText: {
    ...FONTS.regular,
    fontSize: 13,
    color: COLORS.slate,
  },
});

export default OtpVerificationScreen;
