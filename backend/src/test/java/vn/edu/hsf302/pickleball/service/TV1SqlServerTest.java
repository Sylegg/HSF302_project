package vn.edu.hsf302.pickleball.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.CreateStaffRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.RegisterRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ResendOtpRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.VerifyRegistrationRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateAdditionalOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.RecordRentalReturnRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.ServiceLineRequest;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.account.AccountRepository;
import vn.edu.hsf302.pickleball.repository.order.OrderReceiptRepository;
import vn.edu.hsf302.pickleball.service.account.AccountService;
import vn.edu.hsf302.pickleball.service.booking.port.OrderBookingPort;
import vn.edu.hsf302.pickleball.service.order.OrderService;

@SpringBootTest(properties = {
        "spring.datasource.url=${DB_TEST_URL}",
        "spring.datasource.username=${DB_TEST_USER:}",
        "spring.datasource.password=${DB_TEST_PASSWORD:}",
        "spring.flyway.locations=classpath:db/migration,classpath:db/devseed",
        "spring.mail.username="
})
@ActiveProfiles({"test","legacy-api"})
@AutoConfigureMockMvc
@Transactional
@EnabledIfEnvironmentVariable(named = "DB_TEST_URL",
        matches = "(?i)jdbc:sqlserver://[^;]*;(?:(?!database(?:Name)?=)[^;]+;)*"
                + "databaseName=HSF302_Foundation_Test(?:;(?!(?:database(?:Name)?=))[^;]+)*;?")
class TV1SqlServerTest {
    @Autowired JdbcTemplate sql;
    @Autowired AccountService accounts;
    @Autowired OrderReceiptRepository receipts;
    @Autowired EntityManager entities;
    @Autowired OrderBookingPort bookingOrders;
    @Autowired OrderService orders;
    @Autowired AccountRepository accountRepository;
    @Autowired MockMvc mvc;

    @BeforeEach
    void checkTestDatabase() {
        assertThat(sql.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("HSF302_Foundation_Test");
    }

    @Test
    void adminReassignsStaffAndInvalidatesTheOldBranchSession() throws Exception {
        long first = addBranch("TV1 branch A", "active");
        long second = addBranch("TV1 branch B", "active");
        long inactive = addBranch("TV1 branch closed", "inactive");
        long adminId = sql.queryForObject("""
                INSERT dbo.account (role,phone_normalized,password_hash,account_status)
                OUTPUT INSERTED.account_id VALUES ('admin','0901999910','inert-test-value','active')
                """, Long.class);
        long staffId = accounts.createStaff(new CreateStaffRequest(
                "Staff test", "0901999911", "tv1-assignment@example.test", "Temporary123", first)).id();
        var admin = principal(adminId);
        var oldStaff = principal(staffId);
        String assignment = "/api/v1/admin/staff/" + staffId + "/branch";
        String firstCourts = "/api/v1/ops/branches/" + first + "/courts";
        String secondCourts = "/api/v1/ops/branches/" + second + "/courts";
        mvc.perform(get(firstCourts).with(user(oldStaff))).andExpect(status().isOk());
        mvc.perform(get(secondCourts).with(user(oldStaff))).andExpect(status().isForbidden());
        mvc.perform(put(assignment).with(user(oldStaff)).with(csrf())
                .contentType("application/json").content(branchJson(second))).andExpect(status().isForbidden());
        mvc.perform(put(assignment).with(user(admin)).with(csrf())
                .contentType("application/json").content(branchJson(second)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.staffBranchId").value(second));

        entities.flush();
        entities.clear();
        assertThat(sql.queryForObject("SELECT staff_branch_id FROM dbo.account WHERE account_id = ?",
                Long.class, staffId)).isEqualTo(second);
        mvc.perform(get(firstCourts).with(user(oldStaff))).andExpect(status().isUnauthorized());
        var currentStaff = principal(staffId);
        mvc.perform(get(firstCourts).with(user(currentStaff))).andExpect(status().isForbidden());
        mvc.perform(get(secondCourts).with(user(currentStaff))).andExpect(status().isOk());
        mvc.perform(put(assignment).with(user(admin)).with(csrf())
                .contentType("application/json").content(branchJson(inactive))).andExpect(status().isUnprocessableEntity());
        assertThat(sql.queryForObject("SELECT staff_branch_id FROM dbo.account WHERE account_id = ?",
                Long.class, staffId)).isEqualTo(second);
    }

    private long addBranch(String name, String status) {
        return sql.queryForObject("""
                INSERT dbo.branch (name, operating_status) OUTPUT INSERTED.branch_id VALUES (?, ?)
                """, Long.class, name, status);
    }

    private AccountPrincipal principal(long id) {
        return new AccountPrincipal(accountRepository.findById(id).orElseThrow());
    }

    private static String branchJson(long id) {
        return "{\"branchId\":" + id + "}";
    }

    @Test
    void registrationCanReplaceAnExpiredOtpWithAValidCodeForTheNewEmail() {
        String phone = "0901999901";
        String oldEmail = "tv1-old@example.test";
        String newEmail = "tv1-new@example.test";
        accounts.registerCustomer(new RegisterRequest("TV1 test", phone, oldEmail, "Temporary123"));
        sql.update("""
                UPDATE dbo.account_verification
                SET issued_at = DATEADD(minute, -2, SYSDATETIME()),
                    last_sent_at = DATEADD(minute, -2, SYSDATETIME()),
                    expires_at = DATEADD(minute, -1, SYSDATETIME())
                WHERE target_email_normalized = ?
                """, oldEmail);
        entities.clear();

        var newChallenge = accounts.registerCustomer(new RegisterRequest("TV1 test", phone, newEmail, "Temporary456"));
        assertThat(accounts.verifyRegistration(new VerifyRegistrationRequest(newEmail, newChallenge.devOtp())).status())
                .isEqualTo("active");
        assertThat(sql.queryForObject("""
                SELECT COUNT(*) FROM dbo.account_verification
                WHERE target_email_normalized = ? AND consumed_at IS NULL
                """, Integer.class, oldEmail)).isEqualTo(1);
        assertThatThrownBy(() -> accounts.resendOtp(new ResendOtpRequest(oldEmail, "registration")))
                .isInstanceOf(ContractException.class);
    }

    @Test
    void receiptOnlyReadsVerifiedCollectionLinkedToTheOrder() {
        Long branchId = sql.queryForObject("""
                INSERT dbo.branch (name, operating_status)
                OUTPUT INSERTED.branch_id VALUES (N'TV1 Receipt Test', 'active')
                """, Long.class);
        Long orderId = sql.queryForObject("""
                INSERT dbo.orders (branch_id, order_kind, order_status, amount_due, currency, created_at)
                OUTPUT INSERTED.order_id
                VALUES (?, 'standalone', 'collected', 300000, 'VND', SYSUTCDATETIME())
                """, Long.class, branchId);
        assertThat(receipts.findVerifiedCollection(orderId)).isEmpty();

        Long attemptId = sql.queryForObject("""
                INSERT dbo.payment_attempt (order_id, channel, requested_amount, request_reference, attempt_status, requested_at)
                OUTPUT INSERTED.payment_attempt_id
                VALUES (?, 'cash', 250000, 'tv1-test-receipt', 'succeeded', SYSUTCDATETIME())
                """, Long.class, orderId);
        Long transactionId = sql.queryForObject("""
                INSERT dbo.financial_transaction (payment_attempt_id, context_order_id, flow_kind, amount_observed,
                    currency, verification_status, reconciliation_status, recorded_at)
                OUTPUT INSERTED.financial_transaction_id
                VALUES (?, ?, 'receipt', 250000, 'VND', 'verified', 'not_required', SYSUTCDATETIME())
                """, Long.class, attemptId, orderId);
        sql.update("""
                INSERT dbo.order_collection (order_id, financial_transaction_id, credited_at)
                VALUES (?, ?, SYSUTCDATETIME())
                """, orderId, transactionId);

        var receipt = receipts.findVerifiedCollection(orderId).orElseThrow();
        assertThat(receipt.financialTransactionId()).isEqualTo(transactionId.toString());
        assertThat(receipt.collectedAmount()).isEqualByComparingTo("250000");
        assertThat(receipt.channel()).isEqualTo("cash");
        assertThat(receipt.recordedAt()).isNotNull();
        assertThat(receipt.refundedAmount()).isZero();
    }

    @Test
    void principalStaysOpenUntilRentedItemsAreReturnedAfterCheckout() {
        long branchId = sql.queryForObject("""
                INSERT dbo.branch (name, operating_status)
                OUTPUT INSERTED.branch_id VALUES (N'TV1 rental test', 'active')
                """, Long.class);
        long courtTypeId = sql.queryForObject("""
                INSERT dbo.court_type (name)
                OUTPUT INSERTED.court_type_id VALUES (N'TV1 court type')
                """, Long.class);
        long bookingId = sql.queryForObject("""
                INSERT dbo.booking (branch_id, court_type_id, source_kind, requested_court_count,
                    starts_at, ends_at, booking_status, collection_mode, walk_in_name, walk_in_phone)
                OUTPUT INSERTED.booking_id
                VALUES (?, ?, 'walk_in', 1, SYSUTCDATETIME(), DATEADD(hour, 1, SYSUTCDATETIME()),
                    'confirmed', 'at_venue', N'TV1 Test', '0901999902')
                """, Long.class, branchId, courtTypeId);
        long serviceId = sql.queryForObject("""
                INSERT dbo.service (name, service_kind, unit_label)
                OUTPUT INSERTED.service_id VALUES (N'TV1 rental', 'rental', N'cây')
                """, Long.class);
        long offeringId = sql.queryForObject("""
                INSERT dbo.branch_service_offering (branch_id, service_id, unit_price, availability_status)
                OUTPUT INSERTED.branch_service_offering_id VALUES (?, ?, 50000, 'available')
                """, Long.class, branchId, serviceId);
        accounts.registerCustomer(new RegisterRequest("TV1 Test", "0901999903", "tv1-orders@example.test", "Temporary123"));
        long actorId = sql.queryForObject("SELECT account_id FROM dbo.account WHERE email_normalized = ?",
                Long.class, "tv1-orders@example.test");

        long principalId = bookingOrders.createForBooking(bookingId, branchId, null, actorId,
                "TV1 Test", "0901999902", new BigDecimal("300000"));
        var order = orders.createAdditionalOrder(branchId, actorId,
                new CreateAdditionalOrderRequest(bookingId, null,
                        List.of(new ServiceLineRequest(offeringId, new BigDecimal("2")))));
        assertThat(order.id()).isEqualTo(principalId);
        assertThat(order.amountDue()).isEqualByComparingTo("400000");
        long itemId = order.items().stream().filter(item -> "rental".equals(item.itemKind())).findFirst().orElseThrow().id();

        // The existing booking adapter must not collect a principal with an unconfirmed service.
        assertThatThrownBy(() -> bookingOrders.markCollected(bookingId)).isInstanceOf(ContractException.class);
        orders.confirmItemAvailability(branchId, principalId, itemId, actorId);
        bookingOrders.markCollected(bookingId);
        bookingOrders.markCompleted(bookingId);
        entities.clear();

        assertThat(orders.fulfillItem(branchId, principalId, itemId).orderStatus()).isEqualTo("collected");
        var partial = orders.recordRentalReturn(branchId, principalId, itemId, new RecordRentalReturnRequest(BigDecimal.ONE));
        assertThat(orders.recordRentalReturn(branchId, principalId, itemId, new RecordRentalReturnRequest(BigDecimal.ONE)))
                .isEqualTo(partial);
        assertThat(orders.recordRentalReturn(branchId, principalId, itemId, new RecordRentalReturnRequest(new BigDecimal("2")))
                .orderStatus()).isEqualTo("completed");
    }
}
