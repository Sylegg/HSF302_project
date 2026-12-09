package vn.edu.hsf302.pickleball.controller.order;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateAdditionalOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateStandaloneOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.OrderView;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.RecordRentalReturnRequest;
import vn.edu.hsf302.pickleball.service.order.OrderService;

@RestController
@RequestMapping("/api/v1")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping("/orders/me")
    public ResponseEntity<List<OrderView>> listMyOrders(
            @AuthenticationPrincipal AccountPrincipal principal
    ) {
        return ResponseEntity.ok(orderService.listMyOrders(principal.accountId()));
    }

    @GetMapping("/ops/branches/{branchId}/orders")
    public ResponseEntity<List<OrderView>> listBranchOrders(@PathVariable Long branchId) {
        return ResponseEntity.ok(orderService.listBranchOrders(branchId));
    }

    @GetMapping("/ops/branches/{branchId}/orders/{orderId}")
    public ResponseEntity<OrderView> getBranchOrder(
            @PathVariable Long branchId,
            @PathVariable Long orderId
    ) {
        return ResponseEntity.ok(orderService.getBranchOrder(branchId, orderId));
    }

    @PostMapping("/ops/branches/{branchId}/orders/additional")
    public ResponseEntity<OrderView> createAdditionalOrder(
            @PathVariable Long branchId,
            @AuthenticationPrincipal AccountPrincipal principal,
            @Valid @RequestBody CreateAdditionalOrderRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(orderService.createAdditionalOrder(branchId, principal.accountId(), request));
    }

    @PostMapping("/ops/branches/{branchId}/orders/standalone")
    public ResponseEntity<OrderView> createStandaloneOrder(
            @PathVariable Long branchId,
            @AuthenticationPrincipal AccountPrincipal principal,
            @Valid @RequestBody CreateStandaloneOrderRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(orderService.createStandaloneOrder(branchId, principal.accountId(), request));
    }

    @PostMapping("/ops/branches/{branchId}/orders/{orderId}/items/{itemId}/confirm")
    public ResponseEntity<OrderView> confirmItemAvailability(
            @PathVariable Long branchId,
            @PathVariable Long orderId,
            @PathVariable Long itemId,
            @AuthenticationPrincipal AccountPrincipal principal
    ) {
        return ResponseEntity.ok(orderService.confirmItemAvailability(
                branchId,
                orderId,
                itemId,
                principal.accountId()
        ));
    }

    @PostMapping("/ops/branches/{branchId}/orders/{orderId}/items/{itemId}/fulfill")
    public ResponseEntity<OrderView> fulfillItem(
            @PathVariable Long branchId,
            @PathVariable Long orderId,
            @PathVariable Long itemId
    ) {
        return ResponseEntity.ok(orderService.fulfillItem(branchId, orderId, itemId));
    }

    @PostMapping("/ops/branches/{branchId}/orders/{orderId}/items/{itemId}/return")
    public ResponseEntity<OrderView> recordRentalReturn(
            @PathVariable Long branchId,
            @PathVariable Long orderId,
            @PathVariable Long itemId,
            @Valid @RequestBody RecordRentalReturnRequest request
    ) {
        return ResponseEntity.ok(orderService.recordRentalReturn(branchId, orderId, itemId, request));
    }

    @PostMapping("/ops/branches/{branchId}/orders/{orderId}/cancel")
    public ResponseEntity<OrderView> cancelOrder(
            @PathVariable Long branchId,
            @PathVariable Long orderId
    ) {
        return ResponseEntity.ok(orderService.cancelOrder(branchId, orderId));
    }
}