import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  TextInput,
  Modal,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { COLORS, SIZES, FONTS, SHADOWS } from '../constants/theme';
import { RootStackParamList } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { biometricService } from '../services/biometricService';
import { authService } from '../api/authService';
import { useDarkMode } from '../contexts/DarkModeContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const SecurityScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const { colors } = useDarkMode();
  const { user, isBiometricAvailable, biometricType } = useAuth();
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [showPasswordSuccessModal, setShowPasswordSuccessModal] = useState(false);
  const [showSuccessBanner, setShowSuccessBanner] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const showAlert = (title: string, message: string) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message, [{ text: 'OK' }]);
    }
  };

  useEffect(() => {
    loadBiometricPreference();
    
    // Debug biometric info
    console.log('🔍 SecurityScreen - Biometric available:', isBiometricAvailable);
    console.log('🔍 SecurityScreen - Biometric type:', biometricType);
  }, [isBiometricAvailable, biometricType]);

  useEffect(() => {
    if (!showSuccessBanner) return;
    const timer = setTimeout(() => {
      setShowSuccessBanner(false);
    }, 4000);
    return () => clearTimeout(timer);
  }, [showSuccessBanner]);

  const loadBiometricPreference = async () => {
    try {
      const enabled = await biometricService.getBiometricPreference();
      setBiometricEnabled(enabled);
    } catch (error) {
      console.error('Error loading biometric preference:', error);
    }
  };

  const resetChangePasswordForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  const handleBiometricToggle = async (value: boolean) => {
    if (value) {
      // Enable biometric authentication
      setLoading(true);
      try {
        const result = await biometricService.authenticate(
          `Kích hoạt ${biometricType} để đăng nhập nhanh`
        );

        if (result.success) {
          await biometricService.saveBiometricPreference(true);
          if (user) {
            await biometricService.saveBiometricCredentials(user.id, user.email);
          }
          setBiometricEnabled(true);
        } else {
          showAlert(
            'Thất bại',
            result.error || 'Không thể kích hoạt sinh trắc học'
          );
        }
      } catch (error) {
        console.error('Error enabling biometric:', error);
        showAlert('Lỗi', 'Không thể kích hoạt sinh trắc học');
      } finally {
        setLoading(false);
      }
    } else {
      // Disable biometric authentication
      await biometricService.saveBiometricPreference(false);
      await biometricService.clearBiometricCredentials();
      setBiometricEnabled(false);
    }
  };

  const handleChangePassword = () => {
    resetChangePasswordForm();
    setShowChangePasswordModal(true);
  };

  const handleChangePasswordSubmit = async () => {
    setPasswordError('');

    // Validation
    if (!currentPassword.trim()) {
      setPasswordError('Vui lòng nhập mật khẩu hiện tại');
      return;
    }

    if (!newPassword.trim()) {
      setPasswordError('Vui lòng nhập mật khẩu mới');
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Mật khẩu xác nhận không khớp');
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError('Mật khẩu mới phải khác mật khẩu hiện tại');
      return;
    }

    if (!user?.id) {
      setPasswordError('Không xác định được tài khoản');
      return;
    }

    setPasswordLoading(true);
    try {
      await authService.changePassword(
        user.id,
        currentPassword,
        newPassword
      );

      resetChangePasswordForm();
      setShowChangePasswordModal(false);
      setShowPasswordSuccessModal(true);
      setShowSuccessBanner(true);
    } catch (error) {
      console.error('Error changing password:', error);
      const message = error instanceof Error
        ? error.message
        : 'Không thể thay đổi mật khẩu. Vui lòng thử lại.';
      setPasswordError(message);
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleCancelChangePassword = () => {
    setShowChangePasswordModal(false);
    resetChangePasswordForm();
  };

  const handleTwoFactorAuth = () => {
    showAlert(
      'Xác thực 2 bước',
      'Tính năng xác thực 2 bước sẽ được phát triển trong phiên bản tiếp theo.'
    );
  };

  const handleLoginHistory = () => {
    showAlert(
      'Lịch sử đăng nhập',
      'Tính năng xem lịch sử đăng nhập sẽ được phát triển trong phiên bản tiếp theo.'
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Bảo mật</Text>
        <View style={styles.placeholder} />
      </View>

      {showSuccessBanner && (
        <View style={styles.successBanner}>
          <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
          <Text style={styles.successBannerText}>
            Mật khẩu đã được thay đổi thành công
          </Text>
          <TouchableOpacity
            onPress={() => setShowSuccessBanner(false)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={18} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
      )}

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Security Settings */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="shield-checkmark-outline" size={24} color={COLORS.text} />
            <Text style={styles.sectionTitle}>Bảo mật tài khoản</Text>
          </View>

          {/* Biometric Authentication */}
          {isBiometricAvailable ? (
            <View style={styles.settingItem}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>
                  Đăng nhập sinh trắc học
                </Text>
                <Text style={styles.settingDescription}>
                  Sử dụng vân tây hoặc khuôn mặt để đăng nhập
                </Text>
              </View>
              <Switch
                value={biometricEnabled}
                onValueChange={handleBiometricToggle}
                disabled={loading}
                trackColor={{ false: COLORS.lightGray, true: COLORS.primary }}
                thumbColor={biometricEnabled ? COLORS.white : COLORS.gray}
              />
            </View>
          ) : (
            <View style={styles.settingItem}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>
                  Đăng nhập sinh trắc học
                </Text>
                <Text style={styles.settingDescription}>
                  Thiết bị không hỗ trợ sinh trắc học
                </Text>
              </View>
              <Ionicons name="close-circle-outline" size={20} color={COLORS.gray} />
            </View>
          )}

          <TouchableOpacity
            style={styles.settingItem}
            onPress={handleChangePassword}
            activeOpacity={0.7}
          >
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Đổi mật khẩu</Text>
              <Text style={styles.settingDescription}>
                Thay đổi mật khẩu tài khoản
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.black} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.settingItem}
            onPress={handleTwoFactorAuth}
            activeOpacity={0.7}
          >
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Xác thực 2 bước</Text>
              <Text style={styles.settingDescription}>
                Bảo mật tài khoản với xác thực 2 bước
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.black} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.settingItem}
            onPress={handleLoginHistory}
            activeOpacity={0.7}
          >
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Lịch sử đăng nhập</Text>
              <Text style={styles.settingDescription}>
                Xem lịch sử đăng nhập tài khoản
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.black} />
          </TouchableOpacity>
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Change Password Modal */}
      <Modal
        visible={showChangePasswordModal}
        animationType="fade"
        transparent={true}
        onRequestClose={handleCancelChangePassword}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={handleCancelChangePassword}
        >
          <TouchableOpacity 
            style={styles.modalCard}
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={handleCancelChangePassword}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={24} color={COLORS.black} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Đổi mật khẩu</Text>
              <View style={styles.placeholder} />
            </View>

            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
                   <View style={styles.formGroup}>
                     <Text style={styles.label}>Mật khẩu hiện tại</Text>
                     <View style={styles.passwordInputContainer}>
                       <TextInput
                         style={styles.passwordInput}
                         value={currentPassword}
                         onChangeText={(text) => {
                           setCurrentPassword(text);
                           if (passwordError) setPasswordError('');
                         }}
                         placeholder="Nhập mật khẩu hiện tại"
                         placeholderTextColor={COLORS.text}
                         secureTextEntry={!showCurrentPassword}
                         autoCapitalize="none"
                       />
                       <TouchableOpacity
                         style={styles.passwordToggle}
                         onPress={() => setShowCurrentPassword(!showCurrentPassword)}
                         activeOpacity={0.7}
                       >
                         <Ionicons
                           name={showCurrentPassword ? "eye-off" : "eye"}
                           size={20}
                           color={COLORS.black}
                         />
                       </TouchableOpacity>
                     </View>
                   </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Mật khẩu mới</Text>
              <View style={styles.passwordInputContainer}>
                <TextInput
                  style={styles.passwordInput}
                  value={newPassword}
                  onChangeText={(text) => {
                    setNewPassword(text);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="Nhập mật khẩu mới"
                  placeholderTextColor={COLORS.text}
                  secureTextEntry={!showNewPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.passwordToggle}
                  onPress={() => setShowNewPassword(!showNewPassword)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={showNewPassword ? "eye-off" : "eye"}
                    size={20}
                    color={COLORS.black}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Xác nhận mật khẩu mới</Text>
              <View style={styles.passwordInputContainer}>
                <TextInput
                  style={styles.passwordInput}
                  value={confirmPassword}
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="Nhập lại mật khẩu mới"
                  placeholderTextColor={COLORS.text}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.passwordToggle}
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={showConfirmPassword ? "eye-off" : "eye"}
                    size={20}
                    color={COLORS.text}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {!!passwordError && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={COLORS.error} />
                <Text style={styles.errorText}>{passwordError}</Text>
              </View>
            )}

            {/* <View style={styles.passwordRequirements}>
              <Text style={styles.requirementsTitle}>Yêu cầu mật khẩu:</Text>
              <Text style={styles.requirementItem}>• Ít nhất 6 ký tự</Text>
              <Text style={styles.requirementItem}>• Khác mật khẩu hiện tại</Text>
            </View> */}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleCancelChangePassword}
                activeOpacity={0.7}
                disabled={passwordLoading}
              >
                <Text style={styles.cancelButtonText}>Hủy</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.submitButton, passwordLoading && styles.submitButtonDisabled]}
                onPress={handleChangePasswordSubmit}
                activeOpacity={0.7}
                disabled={passwordLoading}
              >
                {passwordLoading ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.submitButtonText}>Thay đổi</Text>
                )}
              </TouchableOpacity>
            </View>
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Password Changed Success Notification Overlay */}
      {showPasswordSuccessModal && (
        <View style={styles.successOverlay}>
          <TouchableOpacity
            style={styles.successBackdrop}
            activeOpacity={1}
            onPress={() => setShowPasswordSuccessModal(false)}
          />
          <View style={[styles.successCard, { backgroundColor: colors.card }]}>
            <View style={styles.successIconWrapper}>
              <Ionicons name="checkmark-circle" size={52} color={COLORS.success} />
            </View>
            <Text style={[styles.successTitle, { color: colors.text }]}>
              Thành công
            </Text>
            <Text style={[styles.successMessage, { color: colors.textSecondary }]}>
              Mật khẩu đã được thay đổi thành công.
            </Text>
            <TouchableOpacity
              style={styles.successButton}
              onPress={() => setShowPasswordSuccessModal(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.successButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.md,
    backgroundColor: COLORS.white,
    ...SHADOWS.light,
  },
  backButton: {
    padding: SIZES.xs,
  },
  title: {
    ...FONTS.bold,
    fontSize: SIZES.h3,
    color: COLORS.text,
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    paddingHorizontal: SIZES.md,
  },
  section: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.md,
    marginTop: SIZES.md,
    ...SHADOWS.light,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SIZES.md,
  },
  sectionTitle: {
    ...FONTS.semiBold,
    fontSize: SIZES.h4,
    color: COLORS.text,
    marginLeft: SIZES.sm,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SIZES.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  settingInfo: {
    flex: 1,
    marginRight: SIZES.md,
  },
  settingTitle: {
    ...FONTS.medium,
    fontSize: SIZES.body1,
    color: COLORS.text,
    marginBottom: 4,
  },
  settingDescription: {
    ...FONTS.regular,
    fontSize: SIZES.body3,
    color: COLORS.text,
  },
  setupButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
    paddingVertical: SIZES.sm,
    paddingHorizontal: SIZES.md,
    borderRadius: SIZES.radius,
    marginTop: SIZES.sm,
  },
  setupButtonText: {
    ...FONTS.medium,
    fontSize: SIZES.body2,
    color: COLORS.primary,
    marginLeft: SIZES.xs,
  },
  unavailableText: {
    ...FONTS.regular,
    fontSize: SIZES.body2,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SIZES.sm,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.lg,
  },
  modalCard: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radiusLg,
    width: '100%',
    maxHeight: '80%',
    ...SHADOWS.heavy,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.lg,
    paddingVertical: SIZES.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  modalCloseButton: {
    padding: SIZES.xs,
  },
  modalTitle: {
    ...FONTS.bold,
    fontSize: SIZES.h3,
    color: COLORS.text,
  },
  modalContent: {
    paddingHorizontal: SIZES.lg,
    paddingVertical: SIZES.md,
  },
  formGroup: {
    marginBottom: SIZES.md,
  },
  label: {
    ...FONTS.medium,
    fontSize: SIZES.body1,
    color: COLORS.text,
    marginBottom: SIZES.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    borderRadius: SIZES.radius,
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.sm,
    fontSize: SIZES.body1,
    color: COLORS.text,
    backgroundColor: COLORS.white,
  },
  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.white,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.sm,
    fontSize: SIZES.body1,
    color: COLORS.text,
  },
  passwordToggle: {
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.sm,
  },
        passwordRequirements: {
          backgroundColor: COLORS.primaryLight,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.lg,
  },
  requirementsTitle: {
    ...FONTS.semiBold,
    fontSize: SIZES.body2,
    color: COLORS.primary,
    marginBottom: SIZES.xs,
  },
  requirementItem: {
    ...FONTS.regular,
    fontSize: SIZES.body3,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: SIZES.md,
    marginTop: SIZES.lg,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    ...FONTS.medium,
    fontSize: SIZES.body1,
    color: COLORS.textSecondary,
  },
  submitButton: {
    flex: 1,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: COLORS.lightGray,
  },
  submitButtonText: {
    ...FONTS.semiBold,
    fontSize: SIZES.body1,
    color: COLORS.white,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: SIZES.radius,
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.sm + 2,
    marginHorizontal: SIZES.md,
    marginTop: SIZES.md,
    gap: SIZES.sm,
  },
  successBannerText: {
    ...FONTS.medium,
    fontSize: SIZES.body2,
    color: '#065F46',
    flex: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: SIZES.sm + 4,
    paddingVertical: SIZES.sm,
    marginTop: SIZES.xs,
    gap: SIZES.xs + 2,
  },
  errorText: {
    ...FONTS.medium,
    fontSize: SIZES.body2,
    color: COLORS.error,
    flex: 1,
  },
  successOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.lg,
    zIndex: 1000,
    elevation: 20,
  },
  successBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  successCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: SIZES.radiusLg,
    padding: SIZES.xl,
    alignItems: 'center',
    ...SHADOWS.heavy,
  },
  successIconWrapper: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SIZES.md,
  },
  successTitle: {
    ...FONTS.bold,
    fontSize: SIZES.h3,
    textAlign: 'center',
    marginBottom: SIZES.xs,
  },
  successMessage: {
    ...FONTS.regular,
    fontSize: SIZES.body1,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SIZES.lg,
  },
  successButton: {
    width: '100%',
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successButtonText: {
    ...FONTS.semiBold,
    fontSize: SIZES.body1,
    color: COLORS.white,
  },
});

export default SecurityScreen;