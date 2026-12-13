package vn.edu.hsf302.pickleball.service.order;

import java.util.List;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateAdditionalOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateCustomerAdditionalOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateStandaloneOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.OrderView;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.RecordRentalReturnRequest;

public interface OrderService {

    OrderView createAdditionalOrder(Long branchId, Long actorAccountId, CreateAdditionalOrderRequest request);

    OrderView createCustomerAdditionalOrder(
            Long customerAccountId,
            Long parentOrderId,
            CreateCustomerAdditionalOrderRequest request
    );

    OrderView createStandaloneOrder(Long branchId, Long actorAccountId, CreateStandaloneOrderRequest request);

    List<OrderView> listBranchOrders(Long branchId);

    OrderView getBranchOrder(Long branchId, Long orderId);

    OrderView getMyOrder(Long customerAccountId, Long orderId);

    List<OrderView> listMyOrders(Long customerAccountId);

    OrderView confirmItemAvailability(Long branchId, Long orderId, Long itemId, Long staffAccountId);

    OrderView fulfillItem(Long branchId, Long orderId, Long itemId);

    OrderView recordRentalReturn(Long branchId, Long orderId, Long itemId, RecordRentalReturnRequest request);

    OrderView cancelOrder(Long branchId, Long orderId);
}