package fit.se.travelling_app_be.service;

import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;

@Service
@Slf4j
public class EmailService {

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String fromEmail;

    /**
     * Send OTP verification email to user
     * @param toEmail recipient email
     * @param otpCode 6-digit OTP code
     * @return true if email sent successfully, false otherwise
     */
    public boolean sendOtpEmail(String toEmail, String otpCode) {
        log.info("Sending OTP verification email to: {}", toEmail);

        if (mailSender == null || fromEmail == null || fromEmail.trim().isEmpty()) {
            log.warn("⚠️ Email service is not fully configured (spring.mail.username is empty). " +
                     "OTP for [{}] is: [{}]", toEmail, otpCode);
            return false;
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(
                    message,
                    MimeMessageHelper.MULTIPART_MODE_MIXED_RELATED,
                    StandardCharsets.UTF_8.name()
            );

            helper.setFrom(fromEmail, "Travellin Support");
            helper.setTo(toEmail);
            helper.setSubject("[Travellin] Mã xác thực đăng ký tài khoản của bạn");

            String htmlContent = buildOtpHtmlContent(otpCode);
            helper.setText(htmlContent, true);

            mailSender.send(message);
            log.info("✅ OTP email sent successfully to {}", toEmail);
            return true;
        } catch (Exception ex) {
            log.error("❌ Failed to send OTP email to {}: {}. OTP code was: [{}]",
                    toEmail, ex.getMessage(), otpCode);
            return false;
        }
    }

    private String buildOtpHtmlContent(String otpCode) {
        return "<!DOCTYPE html>"
                + "<html>"
                + "<head>"
                + "<meta charset=\"UTF-8\">"
                + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">"
                + "<style>"
                + "  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f8; margin: 0; padding: 0; }"
                + "  .container { max-width: 520px; margin: 30px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }"
                + "  .header { background: #0E7490; padding: 28px 24px; text-align: center; color: #ffffff; }"
                + "  .header h1 { margin: 0; font-size: 24px; font-weight: 700; letter-spacing: 1px; }"
                + "  .header p { margin: 6px 0 0; font-size: 13px; opacity: 0.9; }"
                + "  .content { padding: 32px 28px; color: #1e293b; }"
                + "  .greeting { font-size: 16px; font-weight: 600; margin-bottom: 12px; }"
                + "  .description { font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 24px; }"
                + "  .otp-box { background: #f0fdfa; border: 2px dashed #0E7490; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0; }"
                + "  .otp-code { font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #0E7490; margin: 0; }"
                + "  .otp-expiry { font-size: 12px; color: #64748b; margin-top: 8px; }"
                + "  .warning { font-size: 13px; color: #dc2626; background: #fef2f2; padding: 12px 16px; border-radius: 8px; margin-bottom: 20px; }"
                + "  .footer { background: #f8fafc; padding: 20px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }"
                + "</style>"
                + "</head>"
                + "<body>"
                + "  <div class=\"container\">"
                + "    <div class=\"header\">"
                + "      <h1>TRAVELLIN</h1>"
                + "      <p>Ứng dụng Đặt Tour & Trải Nghiệm Du Lịch</p>"
                + "    </div>"
                + "    <div class=\"content\">"
                + "      <div class=\"greeting\">Xin chào bạn,</div>"
                + "      <div class=\"description\">"
                + "        Bạn vừa yêu cầu đăng ký tài khoản tại <b>Travellin</b>. "
                + "        Vui lòng sử dụng mã xác thực OTP bên dưới để hoàn tất quá trình đăng ký:"
                + "      </div>"
                + "      <div class=\"otp-box\">"
                + "        <div class=\"otp-code\">" + otpCode + "</div>"
                + "        <div class=\"otp-expiry\">Mã xác thực có hiệu lực trong vòng <b>5 phút</b></div>"
                + "      </div>"
                + "      <div class=\"warning\">"
                + "        ⚠️ <b>Lưu ý quan trọng:</b> Tuyệt đối không chia sẻ mã này cho bất kỳ ai, kể cả nhân viên hỗ trợ của Travellin."
                + "      </div>"
                + "      <div class=\"description\" style=\"margin-bottom:0;\">"
                + "        Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email hoặc liên hệ với chúng tôi nếu cần hỗ trợ."
                + "      </div>"
                + "    </div>"
                + "    <div class=\"footer\">"
                + "      © " + java.time.Year.now().getValue() + " Travellin. Mọi quyền được bảo lưu."
                + "    </div>"
                + "  </div>"
                + "</body>"
                + "</html>";
    }
}
