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
import vn.edu.hsf302.pickleball.service.payment.RefundService;
import vn.edu.hsf302.pickleball.service.payment.RefundBanks;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.*;

@Controller
@HtmlPage
class RefundPages {
    private final BranchPicker picker;
    private final RefundService refunds;

    RefundPages(BranchPicker picker, RefundService refunds) {
        this.picker = picker;
        this.refunds = refunds;
    }

    @GetMapping({"/admin/refunds","/ops/refunds","/orders/{orderId}/refunds"})
    String list(@AuthenticationPrincipal AccountPrincipal p, Model m, @PathVariable(required=false) Long orderId,
                @RequestParam(required=false) Long branchId,@RequestParam(defaultValue="0") int page,
                @RequestParam(required=false) Long recipient) {
        m.addAttribute("banks", RefundBanks.NAMES);
        if (orderId != null) {
            m.addAttribute("orderId",orderId);
            m.addAttribute("items",refunds.mine(p.actor(),orderId));
        } else {
            var rows = "admin".equals(p.actor().role()) ? refunds.list(p.actor(),page(page,50))
                    : refunds.listBranch(p.actor(),picker.choose(m,p,branchId),page(page,50));
            m.addAttribute("rows",rows);
            m.addAttribute("items",rows.items());
            if (recipient != null) m.addAttribute("recipient",refunds.recipient(p.actor(),recipient));
        }
        return "order/refunds";
    }

    @PostMapping({"/orders/{orderId}/refunds","/admin/refunds"})
    Object request(@AuthenticationPrincipal AccountPrincipal p,@PathVariable(required=false) Long orderId,
                   @RequestParam(required=false) Long order,@RequestParam String reason,
                   @RequestParam(required=false) String requestedAmount,@ModelAttribute Payout payout) {
        if (orderId != null) {
            refunds.requestMine(p.actor(),orderId,new RefundRequest(reason,null,payout));
            return go("/orders/" + orderId + "/refunds");
        }
        if (order == null) throw ContractException.validation("Thiếu đơn hàng.");
        refunds.request(p.actor(),order,new RefundRequest(reason,requestedAmount,payout));
        return go("/admin/refunds");
    }

    @PostMapping("/orders/{orderId}/refunds/{id}")
    Object choose(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long orderId,@PathVariable long id,
                  @ModelAttribute Payout payout) {
        refunds.choose(p.actor(),orderId,id,payout);
        return go("/orders/" + orderId + "/refunds");
    }

    @PostMapping("/admin/refunds/{id}")
    Object handle(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long id,@RequestParam String action,
                  @RequestParam(required=false) String evidenceRef,@RequestParam(defaultValue="false") boolean cashPaid,
                  @RequestParam(defaultValue="false") boolean confirmedClosedUnpaid,@ModelAttribute Payout payout,
                  org.springframework.web.servlet.mvc.support.RedirectAttributes flash) {
        var data = new RefundResultRequest(evidenceRef,cashPaid);
        var result = switch(action) {
            case "approve" -> refunds.approve(p.actor(),id);
            case "reject" -> refunds.reject(p.actor(),id,data);
            case "record" -> refunds.recordResult(p.actor(),id,data);
            case "convert" -> refunds.convert(p.actor(),id,new ManualConversion(payout,evidenceRef,confirmedClosedUnpaid));
            default -> throw ContractException.notFound();
        };
        flash.addFlashAttribute("notice",result.notice());
        return go("/admin/refunds");
    }

    @PostMapping("/ops/refunds/{id}")
    Object cash(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long id,@RequestParam long branchId,
                @RequestParam String action,@RequestParam(required=false) String evidenceRef) {
        long br = branch(p,branchId);
        if ("cash".equals(action)) refunds.confirmCash(p.actor(),br,id);
        else if ("reject".equals(action)) refunds.rejectCash(p.actor(),br,id,new RefundResultRequest(evidenceRef));
        else throw ContractException.notFound();
        return go("/ops/refunds?branchId=" + br);
    }
}
