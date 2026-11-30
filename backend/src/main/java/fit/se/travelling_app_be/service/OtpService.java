package fit.se.travelling_app_be.service;

import fit.se.travelling_app_be.entity.OtpVerification;
import fit.se.travelling_app_be.repository.OtpVerificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class OtpService {

    private final OtpVerificationRepository otpVerificationRepository;
    private final EmailService emailService;
    private final SecureRandom secureRandom = new SecureRandom();

    private static final int OTP_EXPIRY_MINUTES = 5;

    /**
     * Generate a 6-digit OTP, persist it, and send it via email
     * @param email destination email
     * @return generated OTP (for internal logging / response info)
     */
    public String generateAndSendOtp(String email) {
        if (email == null || email.trim().isEmpty()) {
            throw new IllegalArgumentException("Email không được để trống");
        }

        String normalizedEmail = email.trim().toLowerCase();

        if (!normalizedEmail.matches("^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$")) {
            throw new IllegalArgumentException("Địa chỉ email không đúng định dạng");
        }

        if (normalizedEmail.endsWith("@gmail.com") && !normalizedEmail.matches("^[a-zA-Z0-9.]+@gmail\\.com$")) {
            throw new IllegalArgumentException("Địa chỉ Gmail chỉ được chứa chữ cái, chữ số và dấu chấm (không chứa ký tự như '!')");
        }

        // Generate 6-digit code: 100000 - 999999
        int randomCode = 100000 + secureRandom.nextInt(900000);
        String otpCode = String.valueOf(randomCode);

        // Remove prior OTP records for this email
        try {
            otpVerificationRepository.deleteByEmailIgnoreCase(normalizedEmail);
        } catch (Exception ex) {
            log.warn("Could not clear old OTPs for {}: {}", normalizedEmail, ex.getMessage());
        }

        // Save new OTP record
        OtpVerification otpVerification = OtpVerification.builder()
                .email(normalizedEmail)
                .otp(otpCode)
                .expiryTime(LocalDateTime.now().plusMinutes(OTP_EXPIRY_MINUTES))
                .verified(false)
                .createdAt(LocalDateTime.now())
                .build();

        otpVerificationRepository.save(otpVerification);

        // Send email
        boolean sent = emailService.sendOtpEmail(normalizedEmail, otpCode);
        if (!sent) {
            log.info("⚠️ Email could not be delivered directly. OTP code for [{}] is [{}]", normalizedEmail, otpCode);
        }

        return otpCode;
    }

    /**
     * Verify an OTP for a given email
     * @param email user email
     * @param otp OTP entered by user
     * @return true if valid
     */
    public boolean verifyOtp(String email, String otp) {
        if (email == null || otp == null) {
            throw new IllegalArgumentException("Email và mã OTP không được để trống");
        }

        String normalizedEmail = email.trim().toLowerCase();
        String trimmedOtp = otp.trim();

        Optional<OtpVerification> recordOpt =
                otpVerificationRepository.findTopByEmailIgnoreCaseOrderByCreatedAtDesc(normalizedEmail);

        if (recordOpt.isEmpty()) {
            throw new RuntimeException("Không tìm thấy mã OTP cho email này. Vui lòng yêu cầu gửi lại mã.");
        }

        OtpVerification record = recordOpt.get();

        if (record.isExpired()) {
            throw new RuntimeException("Mã OTP đã hết hạn (chỉ có hiệu lực trong " + OTP_EXPIRY_MINUTES + " phút). Vui lòng yêu cầu gửi lại mã.");
        }

        if (!record.getOtp().equals(trimmedOtp)) {
            throw new RuntimeException("Mã OTP không chính xác. Vui lòng kiểm tra lại.");
        }

        record.setVerified(true);
        otpVerificationRepository.save(record);
        return true;
    }

    /**
     * Clear OTP records for an email after successful registration
     * @param email user email
     */
    public void clearOtp(String email) {
        if (email != null) {
            try {
                otpVerificationRepository.deleteByEmailIgnoreCase(email.trim().toLowerCase());
            } catch (Exception ex) {
                log.warn("Failed to clear OTP for {}: {}", email, ex.getMessage());
            }
        }
    }
}
