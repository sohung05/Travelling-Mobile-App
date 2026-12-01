package fit.se.travelling_app_be.controller;

import fit.se.travelling_app_be.dto.request.LoginRequest;
import fit.se.travelling_app_be.dto.request.RegisterRequest;
import fit.se.travelling_app_be.dto.request.ChangePasswordRequest;
import fit.se.travelling_app_be.dto.request.SendOtpRequest;
import fit.se.travelling_app_be.dto.request.VerifyOtpRequest;
import fit.se.travelling_app_be.dto.response.ApiResponse;
import fit.se.travelling_app_be.dto.response.AuthResponse;
import fit.se.travelling_app_be.entity.User;
import fit.se.travelling_app_be.service.OtpService;
import fit.se.travelling_app_be.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import java.util.Optional;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AuthController {
    
    private final UserService userService;
    private final PasswordEncoder passwordEncoder;
    private final OtpService otpService;
    
    @PostMapping("/send-otp")
    public ResponseEntity<ApiResponse<String>> sendOtp(@Valid @RequestBody SendOtpRequest request) {
        String email = request.getEmail() == null ? "" : request.getEmail().trim().toLowerCase();
        if (userService.existsByEmail(email)) {
            return ResponseEntity.badRequest()
                .body(ApiResponse.error("Email đã được đăng ký trong hệ thống. Vui lòng sử dụng email khác."));
        }

        try {
            otpService.generateAndSendOtp(email);
            return ResponseEntity.ok(ApiResponse.success("Mã OTP đã được gửi đến email " + email, email));
        } catch (Exception ex) {
            return ResponseEntity.badRequest()
                .body(ApiResponse.error(ex.getMessage()));
        }
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<ApiResponse<Boolean>> verifyOtp(@Valid @RequestBody VerifyOtpRequest request) {
        try {
            boolean valid = otpService.verifyOtp(request.getEmail(), request.getOtp());
            return ResponseEntity.ok(ApiResponse.success("Xác thực OTP thành công", valid));
        } catch (Exception ex) {
            return ResponseEntity.badRequest()
                .body(ApiResponse.error(ex.getMessage()));
        }
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(@Valid @RequestBody RegisterRequest request) {
        String email = request.getEmail() == null ? "" : request.getEmail().trim().toLowerCase();
        if (userService.existsByEmail(email)) {
            return ResponseEntity.badRequest()
                .body(ApiResponse.error("Email already exists"));
        }

        // Verify OTP if provided
        if (request.getOtp() == null || request.getOtp().trim().isEmpty()) {
            return ResponseEntity.badRequest()
                .body(ApiResponse.error("Vui lòng nhập mã OTP xác thực được gửi đến email của bạn"));
        }

        try {
            otpService.verifyOtp(email, request.getOtp());
        } catch (Exception ex) {
            return ResponseEntity.badRequest()
                .body(ApiResponse.error(ex.getMessage()));
        }

        User user = new User();
        user.setEmail(email);
        user.setPassword(request.getPassword());
        String fullName = request.getFullName();
        user.setFullName(fullName != null && !fullName.trim().isEmpty() ? fullName.trim() : "User");
        user.setPhone(request.getPhone());
        user.setDateOfBirth(request.getDateOfBirth());
        user.setGender(request.getGender());
        user.setAddress(request.getAddress());
        user.setAvatar("https://i.pinimg.com/736x/af/80/37/af80374611f4673d1928a881727e13b0.jpg");

        User savedUser = userService.createUser(user);

        // Clean up OTP
        otpService.clearOtp(email);

        AuthResponse authResponse = new AuthResponse();
        authResponse.setToken("dummy-token"); // TODO: Implement JWT
        authResponse.setUser(savedUser);
        authResponse.setMessage("User registered successfully");

        return ResponseEntity.ok(ApiResponse.success("Registration successful", authResponse));
    }
    
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody LoginRequest request) {
        Optional<User> userOptional = userService.findByEmail(request.getEmail());
        
        if (userOptional.isPresent()) {
            User user = userOptional.get();
            String storedPassword = user.getPassword();
            String rawPassword = request.getPassword();
            boolean passwordMatches = false;

            try {
                passwordMatches = storedPassword != null
                    && passwordEncoder.matches(rawPassword, storedPassword);
            } catch (IllegalArgumentException ex) {
                // Stored password may be legacy/plain text; fall back to direct comparison below.
                passwordMatches = false;
            }

            // Fallback for legacy/plain-text passwords (e.g. imported sample data)
            if (!passwordMatches && storedPassword != null && storedPassword.equals(rawPassword)) {
                passwordMatches = true;
                // Migrate to hashed password for future logins
                userService.changePassword(user.getId(), rawPassword);
                user = userService.findById(user.getId()).orElse(user);
            }

            if (passwordMatches) {
                AuthResponse authResponse = new AuthResponse();
                authResponse.setToken("dummy-token"); // TODO: Implement JWT
                authResponse.setUser(user);
                authResponse.setMessage("Login successful");
                
                return ResponseEntity.ok(ApiResponse.success("Login successful", authResponse));
            }
        }
        
        return ResponseEntity.badRequest()
            .body(ApiResponse.error("Invalid credentials"));
    }
    
    @GetMapping("/user/{id}")
    public ResponseEntity<ApiResponse<User>> getUserById(@PathVariable String id) {
        Optional<User> user = userService.findById(id);
        
        if (user.isPresent()) {
            return ResponseEntity.ok(ApiResponse.success(user.get()));
        }
        
        return ResponseEntity.notFound().build();
    }
    
    @PutMapping("/user/{id}")
    public ResponseEntity<ApiResponse<User>> updateUser(@PathVariable String id, @RequestBody User userDetails) {
        try {
            User updatedUser = userService.updateUser(id, userDetails);
            return ResponseEntity.ok(ApiResponse.success("User updated successfully", updatedUser));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(ApiResponse.error(e.getMessage()));
        }
    }
    
    @PutMapping("/user/{id}/password")
    public ResponseEntity<ApiResponse<String>> changePassword(
            @PathVariable String id,
            @Valid @RequestBody ChangePasswordRequest request) {
        try {
            Optional<User> userOptional = userService.findById(id);
            if (userOptional.isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(ApiResponse.error("Không tìm thấy tài khoản"));
            }

            User user = userOptional.get();
            String storedPassword = user.getPassword();
            String currentPassword = request.getCurrentPassword();
            boolean passwordMatches = false;

            try {
                passwordMatches = storedPassword != null
                    && passwordEncoder.matches(currentPassword, storedPassword);
            } catch (IllegalArgumentException ex) {
                passwordMatches = false;
            }

            if (!passwordMatches && storedPassword != null
                    && storedPassword.equals(currentPassword)) {
                passwordMatches = true;
            }

            if (!passwordMatches) {
                return ResponseEntity.badRequest()
                    .body(ApiResponse.error("Mật khẩu hiện tại không đúng"));
            }

            if (currentPassword.equals(request.getNewPassword())) {
                return ResponseEntity.badRequest()
                    .body(ApiResponse.error("Mật khẩu mới phải khác mật khẩu hiện tại"));
            }

            userService.changePassword(id, request.getNewPassword());
            return ResponseEntity.ok(ApiResponse.success("Password changed successfully"));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(ApiResponse.error(e.getMessage()));
        }
    }
}
