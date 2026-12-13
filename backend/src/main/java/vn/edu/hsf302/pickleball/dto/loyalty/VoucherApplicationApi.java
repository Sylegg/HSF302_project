package vn.edu.hsf302.pickleball.dto.loyalty;

/** UC-031 request. The Order and the owner come from the path and the session. */
public final class VoucherApplicationApi {
    private VoucherApplicationApi() {}

    public record ApplyVoucherRequest(String voucherId) {}
}
