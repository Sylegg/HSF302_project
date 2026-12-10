package vn.edu.hsf302.pickleball.entity.booking;

/** Raised when a Booking is asked to move to a status its current status does not allow. */
public class IllegalStateTransitionException extends RuntimeException {
    private final String code;

    public IllegalStateTransitionException(BookingStatus from, String action) {
        super("Không thể " + action + " khi Booking đang ở trạng thái " + from.code() + ".");
        this.code = "STATE_CONFLICT";
    }

    public String code() { return code; }
}
