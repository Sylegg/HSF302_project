package vn.edu.hsf302.pickleball.controller.loyalty;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.loyalty.VoucherApplicationApi.ApplyVoucherRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.OrderView;
import vn.edu.hsf302.pickleball.service.loyalty.VoucherApplicationService;
import vn.edu.hsf302.pickleball.service.order.OrderService;

/** UC-031 apply a voucher to an Order. The updated Order is read after the voucher transaction commits. */
@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1")
class VoucherApplicationController {
    private final VoucherApplicationService vouchers;
    private final OrderService orders;

    VoucherApplicationController(VoucherApplicationService vouchers, OrderService orders) {
        this.vouchers = vouchers;
        this.orders = orders;
    }

    @PostMapping("/orders/{orderId}/voucher")
    OrderView apply(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                    @PathVariable long orderId, @RequestBody ApplyVoucherRequest request) {
        vouchers.apply(principal.actor(), null, orderId, request);
        return orders.getMyOrder(principal.accountId(), orderId);
    }

    @PostMapping("/ops/branches/{branchId}/orders/{orderId}/voucher")
    OrderView applyAtBranch(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                            @PathVariable long branchId, @PathVariable long orderId,
                            @RequestBody ApplyVoucherRequest request) {
        vouchers.apply(principal.actor(), branchId, orderId, request);
        return orders.getBranchOrder(branchId, orderId);
    }
}
