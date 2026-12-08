package vn.edu.hsf302.pickleball.shared.web;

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

    public static ContractException temporarilyUnavailable() {
        return new ContractException(HttpStatus.SERVICE_UNAVAILABLE, "TEMPORARILY_UNAVAILABLE",
                "Chưa thể xử lý. Hãy gửi lại với cùng mã yêu cầu.");
    }

    static ContractException foundationLoginUnavailable() {
        return new ContractException(HttpStatus.SERVICE_UNAVAILABLE, "TEMPORARILY_UNAVAILABLE",
                "Đăng nhập Foundation chỉ áp dụng trong profile dev.");
    }

    public HttpStatus status() { return status; }
    public String code() { return code; }
}
