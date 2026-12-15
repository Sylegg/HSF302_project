package vn.edu.hsf302.pickleball.controller.account;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.AccountView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.CreateStaffRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ForgotPasswordRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.OtpChallengeView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.RegisterRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ResendOtpRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ResetPasswordRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.VerifyRegistrationRequest;
import vn.edu.hsf302.pickleball.service.account.AccountService;

@RestController
@RequestMapping("/api/v1")
public class AccountController {

    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @PostMapping("/auth/register")
    public ResponseEntity<OtpChallengeView> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(accountService.registerCustomer(request));
    }

    @PostMapping("/auth/register/verify")
    public ResponseEntity<AccountView> verifyRegistration(
            @Valid @RequestBody VerifyRegistrationRequest request
    ) {
        return ResponseEntity.ok(accountService.verifyRegistration(request));
    }

    @PostMapping("/auth/otp/resend")
    public ResponseEntity<OtpChallengeView> resendOtp(@Valid @RequestBody ResendOtpRequest request) {
        return ResponseEntity.ok(accountService.resendOtp(request));
    }

    @PostMapping("/auth/password-reset/request")
    public ResponseEntity<OtpChallengeView> requestPasswordReset(
            @Valid @RequestBody ForgotPasswordRequest request
    ) {
        return ResponseEntity.ok(accountService.requestPasswordReset(request));
    }

    @PostMapping("/auth/password-reset/confirm")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        accountService.resetPassword(request);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/admin/accounts")
    public ResponseEntity<List<AccountView>> listManagedAccounts() {
        return ResponseEntity.ok(accountService.listManagedAccounts());
    }

    @PostMapping("/admin/accounts/staff")
    public ResponseEntity<AccountView> createStaff(@Valid @RequestBody CreateStaffRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(accountService.createStaff(request));
    }

    @PostMapping("/admin/accounts/{accountId}/lock")
    public ResponseEntity<AccountView> lockAccount(@PathVariable Long accountId) {
        return ResponseEntity.ok(accountService.lockAccount(accountId));
    }

    @PostMapping("/admin/accounts/{accountId}/unlock")
    public ResponseEntity<AccountView> unlockAccount(@PathVariable Long accountId) {
        return ResponseEntity.ok(accountService.unlockAccount(accountId));
    }
}