package vn.edu.hsf302.pickleball.exception;

import org.springframework.http.HttpStatus;

public final class ContractException extends RuntimeException {
    private final HttpStatus status;
    private final String code;

    private ContractException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public static ContractException idempotencyConflict() {
        return new ContractException(HttpStatus.CONFLICT, "IDEMPOTENCY_CONFLICT",
                "Mã yêu cầu đã được dùng với nội dung khác.");
    }

    public static ContractException validation(String detail) {
        return new ContractException(HttpStatus.UNPROCESSABLE_ENTITY, "VALIDATION_FAILED", detail);
    }

    public static ContractException invalidRequest(String detail) {
        return new ContractException(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", detail);
    }

    public static ContractException stateConflict(String detail) {
        return new ContractException(HttpStatus.CONFLICT, "STATE_CONFLICT", detail);
    }

    public static ContractException scheduleConflict() {
        return new ContractException(HttpStatus.CONFLICT, "SCHEDULE_CONFLICT", "Không đủ sân trống trong khoảng yêu cầu.");
    }

    /** 409 with a module-specific code (for example PAYMENT_REQUIRED, SERIES_CONFLICT). */
    public static ContractException conflict(String code, String detail) {
        return new ContractException(HttpStatus.CONFLICT, code, detail);
    }

    public static ContractException forbidden(String detail) {
        return new ContractException(HttpStatus.FORBIDDEN, "FORBIDDEN", detail);
    }

    public static ContractException notFound() {
        return new ContractException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy tài nguyên.");
    }

    public static ContractException temporarilyUnavailable() {
        return new ContractException(HttpStatus.SERVICE_UNAVAILABLE, "TEMPORARILY_UNAVAILABLE",
                "Chưa thể xử lý. Hãy gửi lại với cùng mã yêu cầu.");
    }

    public static ContractException foundationLoginUnavailable() {
        return new ContractException(HttpStatus.SERVICE_UNAVAILABLE, "TEMPORARILY_UNAVAILABLE",
                "Đăng nhập Foundation chỉ áp dụng trong profile dev.");
    }

    public HttpStatus status() { return status; }
    public String code() { return code; }
}
