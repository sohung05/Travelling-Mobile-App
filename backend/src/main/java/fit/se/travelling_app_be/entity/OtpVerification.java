package fit.se.travelling_app_be.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Document(collection = "otp_verifications")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OtpVerification {
    @Id
    private String id;

    @Indexed
    private String email;

    private String otp;

    private LocalDateTime expiryTime;

    @Builder.Default
    private boolean verified = false;

    @CreatedDate
    private LocalDateTime createdAt;

    public boolean isExpired() {
        return expiryTime == null || LocalDateTime.now().isAfter(expiryTime);
    }
}
