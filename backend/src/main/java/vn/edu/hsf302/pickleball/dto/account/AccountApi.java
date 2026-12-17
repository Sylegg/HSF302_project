package vn.edu.hsf302.pickleball.dto.account;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.Locale;

public final class AccountApi {

    private AccountApi() {}

    public record CoachInviteRequest(
            @NotBlank @Size(min = 2, max = 100) String name,
            @NotBlank @Size(max = 32) String phone,
            @NotBlank @Email @Size(max = 150) String email
    ) {}

    public record RegisterRequest(
            @NotBlank(message = "Họ và tên là bắt buộc.")
            @Size(min = 2, max = 100, message = "Họ và tên phải dài từ 2 đến 100 ký tự.") String name,
            @NotBlank(message = "Số điện thoại là bắt buộc.")
            @Pattern(regexp = "(?:0\\d{9}|\\+[1-9]\\d{1,14})",
                    message = "Số điện thoại phải là số Việt Nam hợp lệ hoặc số E.164.") @Size(max = 32) String phone,
            @NotBlank(message = "Email là bắt buộc.")
            @Email(message = "Email không đúng định dạng.")
            @Size(max = 150, message = "Email không được vượt quá 150 ký tự.") String email,
            @NotBlank(message = "Mật khẩu là bắt buộc.")
            @Size(min = 8, max = 72, message = "Mật khẩu phải dài từ 8 đến 72 ký tự.")
            @Pattern(regexp = "(?s)(?=.*\\p{L})(?=.*\\d).*",
                    message = "Mật khẩu phải có ít nhất một chữ cái và một chữ số.") String password
    ) {
        public RegisterRequest {
            name = trim(name);
            phone = normalizePhone(phone);
            email = normalizeEmail(email);
        }
    }

    public record VerifyRegistrationRequest(
            @NotBlank(message = "Email là bắt buộc.") @Email(message = "Email không đúng định dạng.")
            @Size(max = 150, message = "Email không được vượt quá 150 ký tự.") String email,
            @NotBlank(message = "Mã OTP là bắt buộc.")
            @Pattern(regexp = "\\d{6}", message = "Mã OTP phải gồm đúng 6 chữ số.") String otp
    ) {
        public VerifyRegistrationRequest {
            email = normalizeEmail(email);
        }
    }

    public record ResendOtpRequest(
            @NotBlank(message = "Email là bắt buộc.") @Email(message = "Email không đúng định dạng.")
            @Size(max = 150, message = "Email không được vượt quá 150 ký tự.") String email,
            @NotBlank(message = "Mục đích gửi mã là bắt buộc.")
            @Pattern(regexp = "registration|password_reset", message = "Mục đích gửi mã OTP không hợp lệ.")
            String purpose
    ) {
        public ResendOtpRequest {
            email = normalizeEmail(email);
            purpose = trim(purpose);
        }
    }

    public record ForgotPasswordRequest(
            @NotBlank(message = "Email là bắt buộc.") @Email(message = "Email không đúng định dạng.")
            @Size(max = 150, message = "Email không được vượt quá 150 ký tự.") String email
    ) {
        public ForgotPasswordRequest {
            email = normalizeEmail(email);
        }
    }

    public record ResetPasswordRequest(
            @NotBlank(message = "Email là bắt buộc.") @Email(message = "Email không đúng định dạng.")
            @Size(max = 150, message = "Email không được vượt quá 150 ký tự.") String email,
            @NotBlank(message = "Mã OTP là bắt buộc.")
            @Pattern(regexp = "\\d{6}", message = "Mã OTP phải gồm đúng 6 chữ số.") String otp,
            @NotBlank(message = "Mật khẩu mới là bắt buộc.")
            @Size(min = 8, max = 72, message = "Mật khẩu mới phải dài từ 8 đến 72 ký tự.")
            @Pattern(regexp = "(?s)(?=.*\\p{L})(?=.*\\d).*",
                    message = "Mật khẩu mới phải có ít nhất một chữ cái và một chữ số.") String newPassword
    ) {
        public ResetPasswordRequest {
            email = normalizeEmail(email);
        }
    }

    public record CreateStaffRequest(
            @NotBlank(message = "Họ và tên là bắt buộc.")
            @Size(min = 2, max = 100, message = "Họ và tên phải dài từ 2 đến 100 ký tự.") String name,
            @NotBlank(message = "Số điện thoại là bắt buộc.")
            @Pattern(regexp = "(?:0\\d{9}|\\+[1-9]\\d{1,14})",
                    message = "Số điện thoại phải là số Việt Nam hợp lệ hoặc số E.164.") @Size(max = 32) String phone,
            @NotBlank(message = "Email là bắt buộc.") @Email(message = "Email không đúng định dạng.")
            @Size(max = 150, message = "Email không được vượt quá 150 ký tự.") String email,
            @NotBlank(message = "Mật khẩu là bắt buộc.")
            @Size(min = 8, max = 72, message = "Mật khẩu phải dài từ 8 đến 72 ký tự.")
            @Pattern(regexp = "(?s)(?=.*\\p{L})(?=.*\\d).*",
                    message = "Mật khẩu phải có ít nhất một chữ cái và một chữ số.") String password,
            @NotNull(message = "Chi nhánh là bắt buộc.")
            @Positive(message = "Chi nhánh không hợp lệ.") Long branchId
    ) {
        public CreateStaffRequest {
            name = trim(name);
            phone = normalizePhone(phone);
            email = normalizeEmail(email);
        }
    }

    public record StaffBranchRequest(
            @NotNull(message = "Chi nhánh là bắt buộc.")
            @Positive(message = "Chi nhánh không hợp lệ.") Long branchId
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
            LocalDateTime emailVerifiedAt,
            Long loyaltyPoints,
            Long totalBookings
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OtpChallengeView(
            String email,
            String purpose,
            LocalDateTime expiresAt,
            int resendCooldownSeconds,
            String devOtp
    ) {}

    private static String trim(String value) {
        return value == null ? null : value.trim();
    }

    private static String normalizePhone(String value) {
        return value == null ? null : value.replaceAll("\\s+", "");
    }

    private static String normalizeEmail(String value) {
        return value == null ? null : value.trim().toLowerCase(Locale.ROOT);
    }
}
