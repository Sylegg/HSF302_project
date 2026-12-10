package vn.edu.hsf302.pickleball.service.payment;

import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentApi.ReconciliationView;

/** Payment use cases. Only the UC-027 reconciliation list is available until the Order module exists. */
public interface PaymentService {
    PageView<ReconciliationView> listReconciliation(Actor actor, PageQuery page);
}
