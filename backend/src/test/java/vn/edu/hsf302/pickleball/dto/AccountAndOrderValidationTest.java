package vn.edu.hsf302.pickleball.dto;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.CreateStaffRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.CoachInviteRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.RegisterRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateStandaloneOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.RecordRentalReturnRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.ServiceLineRequest;

class AccountAndOrderValidationTest {
    private static jakarta.validation.ValidatorFactory validatorFactory;
    private static Validator validator;

    @BeforeAll
    static void setUpValidator() {
        validatorFactory = Validation.buildDefaultValidatorFactory();
        validator = validatorFactory.getValidator();
    }

    @AfterAll
    static void closeValidator() {
        validatorFactory.close();
    }

    @Test
    void registrationTrimsNameAndEmailButRequiresAnUnformattedPhone() {
        RegisterRequest vietnamese = new RegisterRequest(
                "  Nguyễn An  ", "0908112233", " User@Example.com ", "ValidPass123"
        );
        RegisterRequest international = new RegisterRequest(
                "Customer", "+12025550101", "customer@example.com", "ValidPass123"
        );

        assertTrue(validator.validate(vietnamese).isEmpty());
        assertFalse(validator.validate(international).isEmpty());
        assertEquals("0908112233", vietnamese.phone());
        assertEquals("user@example.com", vietnamese.email());
    }

    @Test
    void rejectsInvalidPhonesOnAllWriteFormsAndAllowsOmittedGuestPhone() {
        var lines = List.of(new ServiceLineRequest(1L, BigDecimal.ONE));
        assertTrue(validator.validate(new CreateStandaloneOrderRequest(null, "Guest", null, lines)).isEmpty());
        for (String phone : List.of(" 0908112233", "0908 112233", "+84908112233", "0908112233a", "０９０８１１２２３３", "09081122334")) {
            var email = "test@example.com";
            assertFalse(validator.validate(new RegisterRequest("An", phone, email, "Password1")).isEmpty());
            assertFalse(validator.validate(new CreateStaffRequest("An", phone, email, "Password1", 1L)).isEmpty());
            assertFalse(validator.validate(new CoachInviteRequest("An", phone, email)).isEmpty());
            assertFalse(validator.validate(new CreateStandaloneOrderRequest(null, "Guest", phone, lines)).isEmpty());
        }
    }

    @Test
    void registrationRejectsInvalidNamePhoneEmailAndPassword() {
        RegisterRequest invalid = new RegisterRequest("A", "123", "not-an-email", "onlyletters");
        var violations = validator.validate(invalid);

        assertFalse(violations.isEmpty());
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("name")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("phone")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("email")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("password")));
    }

    @Test
    void staffRequiresValidEmailPasswordAndBranch() {
        CreateStaffRequest missingFields = new CreateStaffRequest(
                "Staff Member", "0901234567", "", "weakpass", null
        );
        var violations = validator.validate(missingFields);

        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("email")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("password")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("branchId")));
    }

    @Test
    void orderItemsMustBeNonEmptyWithIntegerQuantitiesWithinLimit() {
        assertFalse(validator.validate(new ServiceLineRequest(1L, BigDecimal.ONE)).stream()
                .anyMatch(v -> v.getPropertyPath().toString().equals("quantity")));
        for (String invalidQuantity : List.of("0", "1.5", "1000")) {
            var violations = validator.validate(new ServiceLineRequest(1L, new BigDecimal(invalidQuantity)));
            assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("quantity")));
        }

        var emptyItems = validator.validate(new CreateStandaloneOrderRequest(null, null, null, List.of()));
        assertTrue(emptyItems.stream().anyMatch(v -> v.getPropertyPath().toString().equals("items")));
    }

    @Test
    void rentalReturnMustBePositiveIntegerWithinLimit() {
        assertTrue(validator.validate(new RecordRentalReturnRequest(BigDecimal.ONE)).isEmpty());
        for (String invalidQuantity : List.of("0", "1.5", "1000")) {
            var violations = validator.validate(new RecordRentalReturnRequest(new BigDecimal(invalidQuantity)));
            assertFalse(violations.isEmpty());
        }
    }
}
