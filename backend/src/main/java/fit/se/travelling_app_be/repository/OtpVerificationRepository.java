package fit.se.travelling_app_be.repository;

import fit.se.travelling_app_be.entity.OtpVerification;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Optional;

@Repository
public interface OtpVerificationRepository extends MongoRepository<OtpVerification, String> {
    Optional<OtpVerification> findTopByEmailIgnoreCaseOrderByCreatedAtDesc(String email);
    void deleteByEmailIgnoreCase(String email);
    void deleteByExpiryTimeBefore(LocalDateTime time);
}
