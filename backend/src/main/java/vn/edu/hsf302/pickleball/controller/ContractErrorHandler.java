package vn.edu.hsf302.pickleball.controller;

import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AccountStatusException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import vn.edu.hsf302.pickleball.exception.ContractException;

@RestControllerAdvice
class ContractErrorHandler extends ResponseEntityExceptionHandler {
    private static final Logger LOG = LoggerFactory.getLogger(ContractErrorHandler.class);
    private static final Set<String> TV1_VALIDATION_OBJECTS = Set.of(
            "loginRequest", "registerRequest", "verifyRegistrationRequest", "resendOtpRequest",
            "forgotPasswordRequest", "resetPasswordRequest", "createStaffRequest", "staffBranchRequest",
            "createAdditionalOrderRequest", "createCustomerAdditionalOrderRequest",
            "createStandaloneOrderRequest", "recordRentalReturnRequest"
    );

    @ExceptionHandler(ContractException.class)
    ProblemDetail contractError(ContractException error) {
        return ProblemResponses.problem(error.status(), error.code(), error.getMessage());
    }

    @ExceptionHandler({BadCredentialsException.class, AccountStatusException.class})
    ProblemDetail invalidCredentials(Exception error) {
        if (error instanceof LockedException) {
            return ProblemResponses.problem(HttpStatus.UNAUTHORIZED, "ACCOUNT_LOCKED",
                    "Tài khoản đã bị khóa. Vui lòng liên hệ Quản trị viên để được hỗ trợ.");
        }
        if (error instanceof DisabledException) {
            return ProblemResponses.problem(HttpStatus.UNAUTHORIZED, "ACCOUNT_PENDING_VERIFICATION",
                    "Tài khoản chưa xác minh OTP. Vui lòng xác minh email trước khi đăng nhập.");
        }
        return ProblemResponses.problem(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                "Số điện thoại/email hoặc mật khẩu không chính xác.");
    }

    @ExceptionHandler(AccessDeniedException.class)
    ProblemDetail forbidden() {
        return ProblemResponses.problem(HttpStatus.FORBIDDEN, "FORBIDDEN", "Yêu cầu không được phép.");
    }

    @Override
    protected ResponseEntity<Object> handleMaxUploadSizeExceededException(MaxUploadSizeExceededException exception,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        var responseHeaders = new HttpHeaders();
        responseHeaders.putAll(headers);
        responseHeaders.setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        return handleExceptionInternal(exception,
                ProblemResponses.problem(HttpStatus.BAD_REQUEST, "INVALID_REQUEST",
                        "Ảnh bắt buộc và dung lượng tối đa là 2 MB."),
                responseHeaders, HttpStatus.BAD_REQUEST, request);
    }

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception exception, Object body, HttpHeaders headers,
            HttpStatusCode status, WebRequest request) {
        String code = switch (status.value()) {
            case 404 -> "NOT_FOUND";
            case 405 -> "METHOD_NOT_ALLOWED";
            case 406 -> "NOT_ACCEPTABLE";
            case 415 -> "UNSUPPORTED_MEDIA_TYPE";
            default -> status.is5xxServerError() ? "INTERNAL_ERROR" : "INVALID_REQUEST";
        };
        var problem = ProblemResponses.problem(status, code,
                status.is5xxServerError() ? "Không thể xử lý yêu cầu." : "Yêu cầu không hợp lệ hoặc không khả dụng.");
        if (exception instanceof MethodArgumentNotValidException validation) {
            boolean tv1Request = TV1_VALIDATION_OBJECTS.contains(validation.getBindingResult().getObjectName());
            problem.setProperty("fieldErrors", validation.getBindingResult().getFieldErrors().stream()
                    .map(field -> Map.of("field", field.getField(), "code", "INVALID_VALUE",
                            "message", tv1Request && field.getDefaultMessage() != null
                                    ? field.getDefaultMessage() : "Giá trị không hợp lệ.")).toList());
        }
        var responseHeaders = new HttpHeaders();
        responseHeaders.putAll(headers);
        responseHeaders.setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        return super.handleExceptionInternal(exception, problem, responseHeaders, status, request);
    }

    @ExceptionHandler(Exception.class)
    ProblemDetail unexpectedError(Exception exception) {
        LOG.error("API request failed ({})", exception.getClass().getName());
        return ProblemResponses.problem(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR",
                "Không thể xử lý yêu cầu.");
    }
}
