package vn.edu.hsf302.pickleball.service.account;

import java.util.List;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.AccountView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.CreateStaffRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ForgotPasswordRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.OtpChallengeView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.RegisterRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ResendOtpRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ResetPasswordRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.VerifyRegistrationRequest;

public interface AccountService {

    OtpChallengeView registerCustomer(RegisterRequest request);

    AccountView verifyRegistration(VerifyRegistrationRequest request);

    OtpChallengeView resendOtp(ResendOtpRequest request);

    OtpChallengeView requestPasswordReset(ForgotPasswordRequest request);

    void resetPassword(ResetPasswordRequest request);

    List<AccountView> listManagedAccounts();

    AccountView createStaff(CreateStaffRequest request);

    AccountView assignStaffBranch(Long accountId, Long branchId);

    AccountView lockAccount(Long accountId);

    AccountView unlockAccount(Long accountId);
}
