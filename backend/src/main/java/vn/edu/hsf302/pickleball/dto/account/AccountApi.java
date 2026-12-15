package vn.edu.hsf302.pickleball.dto.account;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public final class AccountApi {

    private AccountApi() {}

    public record RegisterRequest(
            @NotBlank @Size(max = 160) String name,
            @NotBlank @Size(max = 32) String phone,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 8, max = 128) String password
    ) {}

    public record VerifyRegistrationRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Pattern(regexp = "\\d{6}") String otp
    ) {}

    public record ResendOtpRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank String purpose
    ) {}

    public record ForgotPasswordRequest(
            @NotBlank @Email @Size(max = 254) String email
    ) {}

    public record ResetPasswordRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Pattern(regexp = "\\d{6}") String otp,
            @NotBlank @Size(min = 8, max = 128) String newPassword
    ) {}

    public record CreateStaffRequest(
            @NotBlank @Size(max = 160) String name,
            @NotBlank @Size(max = 32) String phone,
            @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 8, max = 128) String password,
            @NotNull Long branchId
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record AccountView(
            Long id,
            String name,
            String role,
            Long staffBranchId,
            String phone,
            String email,
            String status,
            LocalDateTime emailVerifiedAt
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OtpChallengeView(
            String email,
            String purpose,
            LocalDateTime expiresAt,
            int resendCooldownSeconds,
            String devOtp
    ) {}
}