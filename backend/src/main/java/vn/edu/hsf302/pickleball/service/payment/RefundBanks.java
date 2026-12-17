package vn.edu.hsf302.pickleball.service.payment;

import java.util.List;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout;
import vn.edu.hsf302.pickleball.exception.ContractException;

/** Banks a customer may select when asking for a manual transfer refund. */
public final class RefundBanks {
    public static final List<String> NAMES = List.of(
            "Vietcombank", "BIDV", "VietinBank", "Agribank", "MB Bank", "Techcombank", "ACB",
            "VPBank", "TPBank", "Sacombank", "VIB", "HDBank", "SHB", "OCB", "NCB", "LPBank", "MSB", "SeABank");

    private RefundBanks() {}

    public static void require(Payout payout) {
        if (payout != null && "cash".equals(payout.method())) return;
        if (payout == null || !"transfer".equals(payout.method())
                || payout.account() == null || !payout.account().matches("[0-9]{6,24}")
                || payout.bank() == null || !NAMES.contains(payout.bank())
                || !validName(payout.holder())) {
            throw ContractException.validation(
                    "Chọn tiền mặt tại chi nhánh, hoặc ngân hàng trong danh sách cùng số tài khoản và tên chủ tài khoản.");
        }
    }

    private static boolean validName(String name) {
        return name != null && !name.isBlank() && name.length() <= 120 && name.chars().noneMatch(Character::isISOControl);
    }
}
