package fit.se.travelling_app_be.controller;

import fit.se.travelling_app_be.dto.request.LoginRequest;
import fit.se.travelling_app_be.dto.request.ChangePasswordRequest;
import fit.se.travelling_app_be.dto.response.ApiResponse;
import fit.se.travelling_app_be.dto.response.AuthResponse;
import fit.se.travelling_app_be.entity.User;
import fit.se.travelling_app_be.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    @Mock
    private UserService userService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private fit.se.travelling_app_be.service.OtpService otpService;

    @InjectMocks
    private AuthController authController;

    private User sampleUser;

    @BeforeEach
    void setUp() {
        sampleUser = new User();
        sampleUser.setId("USR001");
        sampleUser.setEmail("nguyenvanan@gmail.com");
        sampleUser.setPassword("nguyenvanan123");
        sampleUser.setFullName("Nguyễn Văn An");
        sampleUser.setPhone("0901234567");
    }

    @Test
    void testLoginWithPlainTextPasswordFallback() {
        LoginRequest request = new LoginRequest();
        request.setEmail("nguyenvanan@gmail.com");
        request.setPassword("nguyenvanan123");

        when(userService.findByEmail("nguyenvanan@gmail.com")).thenReturn(Optional.of(sampleUser));
        when(passwordEncoder.matches("nguyenvanan123", "nguyenvanan123")).thenReturn(false);

        ResponseEntity<ApiResponse<AuthResponse>> response = authController.login(request);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isSuccess());
        assertEquals("Login successful", response.getBody().getMessage());
        assertEquals("USR001", response.getBody().getData().getUser().getId());
        assertEquals("Nguyễn Văn An", response.getBody().getData().getUser().getFullName());
    }

    @Test
    void testChangePassword_Success() {
        ChangePasswordRequest request = new ChangePasswordRequest();
        request.setCurrentPassword("nguyenvanan123");
        request.setNewPassword("newPassword123");

        when(userService.findById("USR001")).thenReturn(Optional.of(sampleUser));
        when(passwordEncoder.matches("nguyenvanan123", "nguyenvanan123")).thenReturn(true);

        ResponseEntity<ApiResponse<String>> response =
            authController.changePassword("USR001", request);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isSuccess());
        verify(userService, times(1)).changePassword("USR001", "newPassword123");
    }

    @Test
    void testChangePassword_WrongCurrentPassword() {
        ChangePasswordRequest request = new ChangePasswordRequest();
        request.setCurrentPassword("wrongPassword");
        request.setNewPassword("newPassword123");

        when(userService.findById("USR001")).thenReturn(Optional.of(sampleUser));
        when(passwordEncoder.matches("wrongPassword", "nguyenvanan123")).thenReturn(false);

        ResponseEntity<ApiResponse<String>> response =
            authController.changePassword("USR001", request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertFalse(response.getBody().isSuccess());
        assertEquals("Mật khẩu hiện tại không đúng", response.getBody().getMessage());
        verify(userService, never()).changePassword(anyString(), anyString());
    }

    @Test
    void testSendOtp_Success() {
        fit.se.travelling_app_be.dto.request.SendOtpRequest request = new fit.se.travelling_app_be.dto.request.SendOtpRequest();
        request.setEmail("newuser@gmail.com");

        when(userService.existsByEmail("newuser@gmail.com")).thenReturn(false);
        when(otpService.generateAndSendOtp("newuser@gmail.com")).thenReturn("123456");

        ResponseEntity<ApiResponse<String>> response = authController.sendOtp(request);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isSuccess());
        verify(otpService, times(1)).generateAndSendOtp("newuser@gmail.com");
    }

    @Test
    void testSendOtp_EmailAlreadyExists() {
        fit.se.travelling_app_be.dto.request.SendOtpRequest request = new fit.se.travelling_app_be.dto.request.SendOtpRequest();
        request.setEmail("existing@gmail.com");

        when(userService.existsByEmail("existing@gmail.com")).thenReturn(true);

        ResponseEntity<ApiResponse<String>> response = authController.sendOtp(request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertFalse(response.getBody().isSuccess());
        verify(otpService, never()).generateAndSendOtp(anyString());
    }
}
