package vn.edu.hsf302.pickleball.controller;

import static vn.edu.hsf302.pickleball.support.VenueValidation.*;
import static vn.edu.hsf302.pickleball.controller.Pages.*;

import java.time.*;
import java.util.*;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.controller.HtmlPage;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.VenueCatalogService;
import vn.edu.hsf302.pickleball.service.order.OrderService;
import vn.edu.hsf302.pickleball.service.loyalty.*;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.*;
import vn.edu.hsf302.pickleball.dto.loyalty.VoucherApplicationApi.ApplyVoucherRequest;

@Controller
@HtmlPage
class OrderPages {
    private final BranchPicker picker;
    private final OrderService orders;
    private final VenueCatalogService catalog;
    private final VoucherApplicationService vouchers;
    private final LoyaltyService loyalty;

    OrderPages(BranchPicker picker, OrderService orders, VenueCatalogService catalog, VoucherApplicationService vouchers, LoyaltyService loyalty) {
        this.picker = picker;
        this.orders = orders;
        this.catalog = catalog;
        this.vouchers = vouchers;
        this.loyalty = loyalty;
    }

    @GetMapping({"/orders","/ops/orders"})
    String list(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(required=false) Long branchId) {
        if ("customer".equals(p.actor().role())) m.addAttribute("orders",orders.listMyOrders(p.accountId()));
        else {
            long br = picker.choose(m,p,branchId);
            m.addAttribute("orders",orders.listBranchOrders(br));
            m.addAttribute("offers",catalog.offerings(br,page(0,100)).items());
        }
        return "order/list";
    }

    @GetMapping({"/orders/{orderId}","/ops/orders/{orderId}"})
    String order(Model m,@AuthenticationPrincipal AccountPrincipal p,@PathVariable long orderId,
                 @RequestParam(required=false) Long branchId) {
        boolean customer = "customer".equals(p.actor().role());
        var order = customer ? orders.getMyOrder(p.accountId(),orderId)
                : orders.getBranchOrder(picker.choose(m,p,branchId),orderId);
        m.addAttribute("o",order);
        m.addAttribute("offers",catalog.offerings(order.branchId(),page(0,100)).items());
        if (customer) m.addAttribute("wallet",loyalty.readLoyalty(p.actor()));
        return "order/detail";
    }

    @PostMapping("/ops/orders")
    Object create(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,
                  @Valid @ModelAttribute CreateStandaloneOrderRequest form) {
        var o = orders.createStandaloneOrder(branch(p,branchId),p.accountId(),form);
        return go("/ops/orders/" + o.id() + "?branchId=" + branchId);
    }

    @PostMapping("/ops/orders/additional")
    Object add(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,
               @Valid @ModelAttribute CreateAdditionalOrderRequest form) {
        var o = orders.createAdditionalOrder(branch(p,branchId),p.accountId(),form);
        return go("/ops/orders/" + o.id() + "?branchId=" + branchId);
    }

    @PostMapping("/orders/{orderId}/additional")
    Object addMine(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long orderId,
                   @Valid @ModelAttribute CreateCustomerAdditionalOrderRequest form) {
        var o = orders.createCustomerAdditionalOrder(p.accountId(),orderId,form);
        return go("/orders/" + o.id());
    }

    @PostMapping({"/orders/{orderId}/voucher","/ops/orders/{orderId}/voucher"})
    Object apply(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long orderId,@RequestParam(required=false) Long branchId,
                 @ModelAttribute ApplyVoucherRequest form) {
        Long br = null;
        if (!"customer".equals(p.actor().role())) br = branch(p,branchId);
        vouchers.apply(p.actor(),br,orderId,form);
        return go(br == null ? "/orders/" + orderId : "/ops/orders/" + orderId + "?branchId=" + br);
    }

    @PostMapping("/ops/orders/{orderId}/items/{itemId}/{action}")
    Object serve(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,@PathVariable long orderId,
                 @PathVariable long itemId,@PathVariable String action) {
        long br = branch(p,branchId);
        if ("confirm".equals(action)) orders.confirmItemAvailability(br,orderId,itemId,p.accountId());
        else if ("fulfill".equals(action)) orders.fulfillItem(br,orderId,itemId);
        else throw ContractException.notFound();
        return go("/ops/orders/" + orderId + "?branchId=" + br);
    }

    @PostMapping("/ops/orders/{orderId}/items/{itemId}/return")
    Object returns(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,@PathVariable long orderId,
                   @PathVariable long itemId,@Valid @ModelAttribute RecordRentalReturnRequest form) {
        orders.recordRentalReturn(branch(p,branchId),orderId,itemId,form);
        return go("/ops/orders/" + orderId + "?branchId=" + branchId);
    }

    @PostMapping("/ops/orders/{orderId}/cancel")
    Object cancel(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,@PathVariable long orderId) {
        orders.cancelOrder(branch(p,branchId),orderId);
        return go("/ops/orders/" + orderId + "?branchId=" + branchId);
    }
}
