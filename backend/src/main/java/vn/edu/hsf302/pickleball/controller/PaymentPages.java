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
import vn.edu.hsf302.pickleball.service.payment.*;
import vn.edu.hsf302.pickleball.service.payment.gateway.*;
import vn.edu.hsf302.pickleball.service.order.OrderService;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.*;

@Controller
@HtmlPage
class PaymentPages {
    private final PaymentCollectionService payments;
    private final OnlinePaymentService online;
    private final PaymentGateway gateway;
    private final ZaloPayGateway zaloPay;
    private final ZaloPayCheckoutService checkout;
    private final OrderService orders;
    private final PaymentService ledger;

    PaymentPages(PaymentCollectionService payments, OnlinePaymentService online, PaymentGateway gateway, ZaloPayGateway zaloPay, ZaloPayCheckoutService checkout, OrderService orders, PaymentService ledger) {
        this.payments = payments;
        this.online = online;
        this.gateway = gateway;
        this.zaloPay = zaloPay;
        this.checkout = checkout;
        this.orders = orders;
        this.ledger = ledger;
    }

    @GetMapping("/orders/{orderId}/payment")
    String pay(Model m,@AuthenticationPrincipal AccountPrincipal p,@PathVariable long orderId) {
        m.addAttribute("o",orders.getMyOrder(p.accountId(),orderId));
        m.addAttribute("state",payments.readStatus(p.actor(),null,orderId));
        m.addAttribute("vnpay",gateway.enabled());
        m.addAttribute("zalo",zaloPay.enabled());
        return "order/pay";
    }

    @PostMapping("/orders/{orderId}/payment")
    Object start(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long orderId,@RequestParam String provider,
                 @ModelAttribute PaymentAttemptRequest form,jakarta.servlet.http.HttpServletRequest request) {
        var started = switch(provider) {
            case "zalopay" -> checkout.start(p.actor(),orderId,form).view();
            case "vnpay" -> payments.startOnline(p.actor(),orderId,form,request.getRemoteAddr()).view();
            default -> throw ContractException.invalidRequest("Chọn cổng thanh toán.");
        };
        if (started.redirectUrl() == null) return go("/orders/" + orderId + "/payment");
        var url = java.net.URI.create(started.redirectUrl());
        if (!"https".equalsIgnoreCase(url.getScheme()) || url.getHost() == null)
            throw ContractException.stateConflict("Liên kết thanh toán không hợp lệ.");
        var redirect = go(started.redirectUrl());
        redirect.setExpandUriTemplateVariables(false);
        return redirect;
    }

    @GetMapping("/payment/result")
    String result(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam Map<String,String> params) {
        if (params.size() > 40) throw ContractException.invalidRequest("Quá nhiều tham số thanh toán.");
        String provider = "zalopay";
        String reference = params.getOrDefault("apptransid",params.get("appTransId"));
        if (params.containsKey("vnp_SecureHash") || params.containsKey("vnp_TxnRef")) {
            provider = "vnpay";
            reference = params.get("vnp_TxnRef");
            // Same signature, amount and idempotency checks as the signed provider callback.
            var result = online.acceptCallback(provider,params);
            switch (result) {
                case APPLIED, DUPLICATE, FAILED_RECORDED -> { }
                case RECONCILIATION_REQUIRED, AMOUNT_MISMATCH ->
                        m.addAttribute("notice","Giao dịch cần được đối soát.");
                default -> {
                    m.addAttribute("notice","Không xác minh được phản hồi VNPay. Hãy kiểm tra đơn hàng.");
                    return "order/result";
                }
            }
        }
        if (p != null && reference != null) {
            payments.returnedStatus(p.actor(),provider,reference).ifPresent(state -> {
                m.addAttribute("paymentOrder",state.orderId());
                m.addAttribute("state",state);
            });
        }
        return "order/result";
    }

    @PostMapping("/orders/{orderId}/sync")
    Object check(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long orderId) {
        payments.readStatus(p.actor(),null,orderId);
        online.syncPending(orderId);
        return go("/orders/" + orderId + "/payment");
    }

    @GetMapping("/ops/orders/{orderId}/collections")
    String desk(Model m,@AuthenticationPrincipal AccountPrincipal p,@PathVariable long orderId,@RequestParam Long branchId) {
        long br = branch(p,branchId);
        m.addAttribute("branchId",br);
        m.addAttribute("o",orders.getBranchOrder(br,orderId));
        m.addAttribute("state",payments.readStatus(p.actor(),br,orderId));
        return "order/pay";
    }

    @PostMapping("/ops/orders/{orderId}/collections")
    Object collect(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long orderId,@RequestParam Long branchId,
                   @ModelAttribute VenueCollectionRequest form) {
        payments.recordVenueCollection(p.actor(),branch(p,branchId),orderId,form);
        return go("/ops/orders/" + orderId + "?branchId=" + branchId);
    }

    @GetMapping("/admin/reconciliation")
    String ledger(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(defaultValue="0") int page) {
        m.addAttribute("rows",ledger.listReconciliation(p.actor(),page(page,50)));
        return "order/ledger";
    }

    @PostMapping("/admin/reconciliation/{id}")
    Object verify(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long id) {
        online.recheck(p.actor(),id);
        return go("/admin/reconciliation");
    }
}
