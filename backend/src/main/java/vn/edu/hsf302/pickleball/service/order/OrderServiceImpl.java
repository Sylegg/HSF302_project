package vn.edu.hsf302.pickleball.service.order;

import vn.edu.hsf302.pickleball.support.PhoneValidation;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import vn.edu.hsf302.pickleball.repository.order.OrderRepository.OrderInfo;
import vn.edu.hsf302.pickleball.entity.booking.BookingStatus;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateAdditionalOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateCustomerAdditionalOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateStandaloneOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.OrderItemView;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.OrderView;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.RecordRentalReturnRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.ServiceLineRequest;
import vn.edu.hsf302.pickleball.entity.order.Order;
import vn.edu.hsf302.pickleball.entity.order.OrderItem;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.order.OrderItemRepository;
import vn.edu.hsf302.pickleball.repository.order.OrderReceiptRepository;
import vn.edu.hsf302.pickleball.repository.order.OrderRepository;
import vn.edu.hsf302.pickleball.repository.payment.PaymentAttemptRepository;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;
import vn.edu.hsf302.pickleball.service.ServiceCatalog;
import vn.edu.hsf302.pickleball.service.loyalty.LoyaltyEffects;

@Service
public class OrderServiceImpl implements OrderService, OrderBookingPort, OrderPaymentPort {

    private static final String DEFAULT_CURRENCY = "VND";
    private static final int MAX_SERVICE_ITEM_QUANTITY = 999;

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final BranchRepository branchRepository;
    private final ServiceCatalog serviceCatalog;
    private final OrderReceiptRepository orderReceipts;
    private final PaymentAttemptRepository paymentAttempts;
    private final LoyaltyEffects loyaltyEffects;

    public OrderServiceImpl(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            BranchRepository branchRepository,
            ServiceCatalog serviceCatalog,
            OrderReceiptRepository orderReceipts,
            PaymentAttemptRepository paymentAttempts, LoyaltyEffects loyaltyEffects
    ) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.branchRepository = branchRepository;
        this.serviceCatalog = serviceCatalog;
        this.orderReceipts = orderReceipts;
        this.paymentAttempts = paymentAttempts;
        this.loyaltyEffects = loyaltyEffects;
    }

    @Override
    @Transactional
    public PrincipalOrderSummary createPrincipalOrder(PrincipalOrderCommand command) {
        if (command == null || command.branchId() == null || command.bookingId() == null) {
            throw ContractException.validation("Branch and booking are required for a principal order.");
        }
        if (command.lines() == null || command.lines().isEmpty()) {
            throw ContractException.validation("Principal order must contain at least one item.");
        }
        if (!branchRepository.existsById(command.branchId())) {
            throw ContractException.notFound();
        }
        if (orderRepository.findByBookingIdAndOrderKind(command.bookingId(), "principal").isPresent()) {
            throw ContractException.stateConflict("Principal order already exists for this booking.");
        }

        Order order = orderRepository.save(Order.principalForBooking(
                command.branchId(),
                command.bookingId(),
                command.customerAccountId(),
                command.createdByAccountId(),
                BigDecimal.ZERO,
                command.currency(),
                LocalDateTime.now()
        ));

        BigDecimal total = BigDecimal.ZERO;
        List<OrderItem> savedItems = new ArrayList<>();
        for (PrincipalOrderLine line : command.lines()) {
            OrderItem item = buildPrincipalItem(order.getId(), line);
            savedItems.add(item);
            total = total.add(item.getLineAmount());
        }
        orderItemRepository.saveAll(savedItems);
        order.updateAmountDue(total);
        order = orderRepository.save(order);

        return new PrincipalOrderSummary(
                order.getId(),
                order.getBookingId(),
                order.getOrderStatus(),
                order.getAmountDue(),
                order.getCurrency()
        );
    }

    @Override
    @Transactional
    public void cancelOrdersForBooking(Long bookingId) {
        List<Order> orders = orderRepository.findByBookingIdOrderByCreatedAtAsc(bookingId);
        for (Order order : orders) {
            if ("completed".equals(order.getOrderStatus()) || "cancelled".equals(order.getOrderStatus())) {
                continue;
            }
            cancelOrderInternal(order);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public OrderPayableSnapshot getPayableSnapshot(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(ContractException::notFound);
        if (!"additional".equals(order.getOrderKind())) {
            ensureServicesReadyForCollection(orderId);
        }
        return new OrderPayableSnapshot(
                order.getId(),
                order.getBranchId(),
                order.getBookingId(),
                order.getOrderKind(),
                order.getOrderStatus(),
                order.getAmountDue(),
                order.getCurrency()
        );
    }

    @Override
    @Transactional
    public void markOrderCollected(Long orderId) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(ContractException::notFound);
        if (!"awaiting_collection".equals(order.getOrderStatus())) {
            throw ContractException.stateConflict("Order is not awaiting collection.");
        }
        if ("additional".equals(order.getOrderKind())) {
            acceptRequestedServices(orderId);
        }
        ensureServicesReadyForCollection(orderId);
        order.markCollected();
        maybeCompleteOrder(order, orderItemRepository.findByOrderIdOrderByIdAsc(order.getId()), LocalDateTime.now());
        orderRepository.save(order);
    }

    @Override
    @Transactional
    public OrderView createAdditionalOrder(
            Long branchId,
            Long actorAccountId,
            CreateAdditionalOrderRequest request
    ) {
        validateServiceLines(request.items());
        ensureBranchExists(branchId);
        Order principalOrder = orderRepository.findPrincipalForUpdate(request.bookingId())
                .orElseThrow(ContractException::notFound);
        if (!Objects.equals(principalOrder.getBranchId(), branchId)
                || (request.customerAccountId() != null
                && !Objects.equals(principalOrder.getCustomerAccountId(), request.customerAccountId()))) {
            throw ContractException.notFound();
        }
        return addBookingServices(principalOrder, actorAccountId, request.items());
    }

    private OrderView addBookingServices(Order principal, Long actorAccountId, List<ServiceLineRequest> requests) {
        String status = principal.getOrderStatus();
        boolean alreadyCollected = "collected".equals(status) || "completed".equals(status);
        if (!alreadyCollected && !"draft".equals(status) && !"awaiting_collection".equals(status)) {
            throw ContractException.stateConflict("Đơn chính không còn nhận yêu cầu dịch vụ.");
        }
        if (!alreadyCollected && paymentAttempts.existsByOrderId(principal.getId())) {
            throw ContractException.stateConflict("Đơn chính đã bắt đầu thanh toán. Vui lòng hoàn tất thanh toán trước khi thêm dịch vụ.");
        }

        Order order = alreadyCollected ? orderRepository.save(Order.additionalForBooking(
                principal.getBranchId(), principal.getBookingId(), principal.getCustomerAccountId(),
                actorAccountId, BigDecimal.ZERO, principal.getCurrency(), LocalDateTime.now())) : principal;
        List<OrderItem> added = saveServiceItems(order, order.getBranchId(), requests);
        if (alreadyCollected) {
            LocalDateTime now = LocalDateTime.now();
            for (OrderItem item : added) {
                item.confirmAvailability(null, now);
            }
            orderItemRepository.saveAll(added);
        }
        List<OrderItem> items = orderItemRepository.findByOrderIdOrderByIdAsc(order.getId());
        return toView(order, items);
    }

    @Override
    @Transactional
    public OrderView createCustomerAdditionalOrder(
            Long customerAccountId,
            Long parentOrderId,
            CreateCustomerAdditionalOrderRequest request
    ) {
        validateServiceLines(request.items());
        String bookingStatus = orderRepository.lockCustomerBookingStatus(parentOrderId, customerAccountId)
                .orElseThrow(ContractException::notFound);
        Order parentOrder = orderRepository.findByIdForUpdate(parentOrderId)
                .filter(order -> Objects.equals(order.getCustomerAccountId(), customerAccountId))
                .orElseThrow(ContractException::notFound);
        if (parentOrder.getBookingId() == null) {
            throw ContractException.validation("Service requests must be linked to a booking.");
        }
        if (!canRequestServices(parentOrder, bookingStatus)) {
            throw ContractException.stateConflict("Lịch đặt sân hoặc đơn hàng không còn nhận yêu cầu dịch vụ.");
        }
        Order principal = "principal".equals(parentOrder.getOrderKind()) ? parentOrder
                : orderRepository.findPrincipalForUpdate(parentOrder.getBookingId())
                        .orElseThrow(ContractException::notFound);
        return addBookingServices(principal, customerAccountId, request.items());
    }

    private static boolean canRequestServices(Order order, String bookingStatus) {
        return bookingStatus != null && BookingStatus.of(bookingStatus).active()
                && !"cancelled".equals(order.getOrderStatus());
    }

    @Override
    @Transactional
    public OrderView createStandaloneOrder(
            Long branchId,
            Long actorAccountId,
            CreateStandaloneOrderRequest request
    ) {
        validateServiceLines(request.items());
        ensureBranchExists(branchId);

        String guestName = normalizeNullable(request.guestName());
        String guestPhone = request.guestPhone() == null ? null : PhoneValidation.requireValid(request.guestPhone());

        Order order = orderRepository.save(Order.standalone(
                branchId,
                request.customerAccountId(),
                actorAccountId,
                guestName,
                guestPhone,
                BigDecimal.ZERO,
                DEFAULT_CURRENCY,
                LocalDateTime.now()
        ));

        List<OrderItem> items = saveServiceItems(order, branchId, request.items());
        return toView(order, items);
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderView> listBranchOrders(Long branchId) {
        ensureBranchExists(branchId);
        return views(orderRepository.findByBranchIdOrderByCreatedAtDesc(branchId));
    }

    @Override
    @Transactional(readOnly = true)
    public OrderView getBranchOrder(Long branchId, Long orderId) {
        Order order = findBranchOrder(branchId, orderId);
        return toView(order, orderItemRepository.findByOrderIdOrderByIdAsc(order.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public OrderView getMyOrder(Long customerAccountId, Long orderId) {
        Order order = orderRepository.findById(orderId)
                .filter(candidate -> Objects.equals(candidate.getCustomerAccountId(), customerAccountId))
                .orElseThrow(ContractException::notFound);
        return toView(order, orderItemRepository.findByOrderIdOrderByIdAsc(order.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderView> listMyOrders(Long customerAccountId) {
        return views(orderRepository.findByCustomerAccountIdOrderByCreatedAtDesc(customerAccountId));
    }

    @Override
    @Transactional
    public OrderView confirmItemAvailability(Long branchId, Long orderId, Long itemId, Long staffAccountId) {
        Order order = findBranchOrderForUpdate(branchId, orderId);
        ensureOrderModifiable(order);

        OrderItem item = findOrderItem(order.getId(), itemId);
        if (!"pending".equals(item.getFulfillmentStatus())) {
            throw ContractException.stateConflict("Only pending items can be confirmed.");
        }

        item.confirmAvailability(staffAccountId, LocalDateTime.now());
        orderItemRepository.save(item);
        return toView(order, orderItemRepository.findByOrderIdOrderByIdAsc(order.getId()));
    }

    @Override
    @Transactional
    public OrderView fulfillItem(Long branchId, Long orderId, Long itemId) {
        Order order = findBranchOrderForUpdate(branchId, orderId);
        ensureOrderModifiable(order);

        OrderItem item = findOrderItem(order.getId(), itemId);
        if (!"confirmed".equals(item.getFulfillmentStatus())) {
            throw ContractException.stateConflict("Chỉ dịch vụ đã xác nhận còn hàng mới được ghi nhận phục vụ.");
        }

        LocalDateTime now = LocalDateTime.now();
        item.markFulfilled(now);
        orderItemRepository.save(item);

        List<OrderItem> items = orderItemRepository.findByOrderIdOrderByIdAsc(order.getId());
        maybeCompleteOrder(order, items, now);
        orderRepository.save(order);
        return toView(order, items);
    }

    @Override
    @Transactional
    public OrderView recordRentalReturn(
            Long branchId,
            Long orderId,
            Long itemId,
            RecordRentalReturnRequest request
    ) {
        Order order = findBranchOrderForUpdate(branchId, orderId);
        if ("cancelled".equals(order.getOrderStatus())) {
            throw ContractException.stateConflict("Cancelled order cannot accept rental returns.");
        }

        OrderItem item = findOrderItem(order.getId(), itemId);
        if (!"rental".equals(item.getItemKind())) {
            throw ContractException.validation("Chỉ dịch vụ thuê vợt mới được ghi nhận trả.");
        }
        if (request == null || !isValidWholeQuantity(request.returnedQuantity())) {
            throw ContractException.validation("Tổng số lượng đã trả phải là số nguyên từ 1 đến 999.");
        }

        BigDecimal alreadyReturned = item.getReturnedQuantity() == null
                ? BigDecimal.ZERO
                : item.getReturnedQuantity();
        BigDecimal newTotalReturned = request.returnedQuantity();
        if (newTotalReturned.compareTo(alreadyReturned) == 0) {
            return toView(order, orderItemRepository.findByOrderIdOrderByIdAsc(order.getId()));
        }
        if (!"fulfilled".equals(item.getFulfillmentStatus())
                && !"partially_returned".equals(item.getFulfillmentStatus())) {
            throw ContractException.stateConflict("Vợt phải được giao trước khi ghi nhận trả.");
        }
        if (newTotalReturned.compareTo(alreadyReturned) < 0) {
            throw ContractException.stateConflict("Tổng số lượng đã trả không được giảm.");
        }
        if (newTotalReturned.compareTo(item.getQuantity()) > 0) {
            throw ContractException.validation("Tổng số lượng trả không được vượt quá số vợt đã thuê.");
        }

        LocalDateTime now = LocalDateTime.now();
        item.recordRentalReturn(newTotalReturned, now);
        orderItemRepository.save(item);

        List<OrderItem> items = orderItemRepository.findByOrderIdOrderByIdAsc(order.getId());
        maybeCompleteOrder(order, items, now);
        orderRepository.save(order);
        return toView(order, items);
    }

    @Override
    @Transactional
    public OrderView cancelOrder(Long branchId, Long orderId) {
        Order order = findBranchOrder(branchId, orderId);
        if ("completed".equals(order.getOrderStatus()) || "cancelled".equals(order.getOrderStatus())) {
            throw ContractException.stateConflict("Order cannot be cancelled in its current status.");
        }
        cancelOrderInternal(order);
        return toView(order, orderItemRepository.findByOrderIdOrderByIdAsc(order.getId()));
    }

    private List<OrderItem> saveServiceItems(Order order, Long branchId, List<ServiceLineRequest> requests) {
        validateServiceLines(requests);
        BigDecimal total = BigDecimal.ZERO;
        List<OrderItem> items = new ArrayList<>();
        for (ServiceLineRequest line : requests) {
            ServiceCatalog.Offering offering = serviceCatalog
                    .findAvailableOffering(branchId, line.branchServiceOfferingId())
                    .orElseThrow(() -> ContractException.validation(
                            "Dịch vụ không tồn tại, đã ngừng hoạt động hoặc không thuộc chi nhánh này."
                    ));

            String kind = offering.kind() == null ? "" : offering.kind().trim().toLowerCase(Locale.ROOT);
            if (!"rental".equals(kind) && !"sale".equals(kind)) {
                throw ContractException.validation("Loại dịch vụ không được hỗ trợ.");
            }

            OrderItem item = OrderItem.serviceOffering(
                    order.getId(),
                    kind,
                    offering.offeringId(),
                    line.quantity(),
                    offering.unitPrice()
            );
            items.add(item);
            total = total.add(item.getLineAmount());
        }

        List<OrderItem> saved = orderItemRepository.saveAll(items);
        order.updateAmountDue(order.getAmountDue().add(total));
        orderRepository.save(order);
        return saved;
    }

    private void validateServiceLines(List<ServiceLineRequest> requests) {
        if (requests == null || requests.isEmpty()) {
            throw ContractException.validation("Đơn hàng phải có ít nhất một dịch vụ.");
        }
        for (ServiceLineRequest line : requests) {
            if (line == null || line.branchServiceOfferingId() == null
                    || line.branchServiceOfferingId() <= 0
                    || !isValidWholeQuantity(line.quantity())) {
                throw ContractException.validation(
                        "Mỗi dịch vụ phải hợp lệ và có số lượng nguyên từ 1 đến "
                                + MAX_SERVICE_ITEM_QUANTITY + "."
                );
            }
        }
    }

    private boolean isValidWholeQuantity(BigDecimal quantity) {
        return quantity != null
                && quantity.compareTo(BigDecimal.ONE) >= 0
                && quantity.compareTo(BigDecimal.valueOf(MAX_SERVICE_ITEM_QUANTITY)) <= 0
                && quantity.stripTrailingZeros().scale() <= 0;
    }

    private OrderItem buildPrincipalItem(Long orderId, PrincipalOrderLine line) {
        if (line.quantity() == null || line.quantity().compareTo(BigDecimal.ZERO) <= 0) {
            throw ContractException.validation("Số lượng món hàng phải lớn hơn 0.");
        }
        if (line.unitPrice() == null || line.unitPrice().compareTo(BigDecimal.ZERO) < 0) {
            throw ContractException.validation("Đơn giá món hàng không được âm.");
        }

        String kind = line.itemKind() == null ? "" : line.itemKind().trim().toLowerCase(Locale.ROOT);
        return switch (kind) {
            case "court_fee" -> {
                if (line.branchServiceOfferingId() != null || line.coachReservationId() != null) {
                    throw ContractException.validation("Phí sân không được tham chiếu dịch vụ hoặc huấn luyện viên.");
                }
                yield OrderItem.courtFee(orderId, line.quantity(), line.unitPrice());
            }
            case "coach_fee" -> {
                if (line.coachReservationId() == null || line.branchServiceOfferingId() != null) {
                    throw ContractException.validation("Phí huấn luyện viên cần đúng mã đặt huấn luyện viên.");
                }
                yield OrderItem.coachFee(orderId, line.coachReservationId(), line.quantity(), line.unitPrice());
            }
            case "rental", "sale" -> {
                if (line.branchServiceOfferingId() == null || line.coachReservationId() != null) {
                    throw ContractException.validation("Món dịch vụ cần đúng mã dịch vụ tại chi nhánh.");
                }
                yield OrderItem.serviceOffering(
                        orderId,
                        kind,
                        line.branchServiceOfferingId(),
                        line.quantity(),
                        line.unitPrice()
                );
            }
            default -> throw ContractException.validation("Loại món hàng không được hỗ trợ.");
        };
    }

    private void cancelOrderInternal(Order order) {
        order.cancel();
        orderRepository.save(order);
        List<OrderItem> items = orderItemRepository.findByOrderIdOrderByIdAsc(order.getId());
        for (OrderItem item : items) {
            if (!"fulfilled".equals(item.getFulfillmentStatus())
                    && !"partially_returned".equals(item.getFulfillmentStatus())
                    && !"returned".equals(item.getFulfillmentStatus())
                    && !"cancelled".equals(item.getFulfillmentStatus())) {
                item.cancel();
            }
        }
        orderItemRepository.saveAll(items);
    }

    private void maybeCompleteOrder(Order order, List<OrderItem> items, LocalDateTime now) {
        if (!"collected".equals(order.getOrderStatus())) {
            return;
        }
        boolean allDone = items.stream()
                .filter(item -> !"cancelled".equals(item.getFulfillmentStatus()))
                .allMatch(item -> {
                    if ("rental".equals(item.getItemKind())) {
                        return ("fulfilled".equals(item.getFulfillmentStatus())
                                || "partially_returned".equals(item.getFulfillmentStatus())
                                || "returned".equals(item.getFulfillmentStatus()))
                                && item.getReturnedQuantity() != null
                                && item.getReturnedQuantity().compareTo(item.getQuantity()) >= 0;
                    }
                    return "fulfilled".equals(item.getFulfillmentStatus());
                });
        if (allDone) {
            order.markCompleted(now);
            orderRepository.flush();
            loyaltyEffects.awardIfEligible(order.getId());
        }
    }

    private void ensureBranchExists(Long branchId) {
        if (!branchRepository.existsById(branchId)) {
            throw ContractException.notFound();
        }
    }

    private Order findBranchOrder(Long branchId, Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(ContractException::notFound);
        if (!order.getBranchId().equals(branchId)) {
            throw ContractException.notFound();
        }
        return order;
    }

    private Order findBranchOrderForUpdate(Long branchId, Long orderId) {
        return orderRepository.findByIdForUpdate(orderId)
                .filter(order -> order.getBranchId().equals(branchId))
                .orElseThrow(ContractException::notFound);
    }

    private void ensureServicesReadyForCollection(Long orderId) {
        if (orderItemRepository.existsByOrderIdAndFulfillmentStatusAndItemKindIn(
                orderId, "pending", List.of("rental", "sale"))) {
            throw ContractException.stateConflict("Cần xác nhận khả dụng của dịch vụ trước khi thu tiền.");
        }
    }

    /** Amenities added after the court is paid already come from an available offering, so collection can proceed. */
    private void acceptRequestedServices(Long orderId) {
        List<OrderItem> pending = orderItemRepository.findByOrderIdOrderByIdAsc(orderId).stream()
                .filter(item -> "pending".equals(item.getFulfillmentStatus())
                        && ("rental".equals(item.getItemKind()) || "sale".equals(item.getItemKind())))
                .toList();
        if (pending.isEmpty()) return;
        LocalDateTime now = LocalDateTime.now();
        for (OrderItem item : pending) {
            item.confirmAvailability(null, now);
        }
        orderItemRepository.saveAll(pending);
    }

    private OrderItem findOrderItem(Long orderId, Long itemId) {
        OrderItem item = orderItemRepository.findById(itemId)
                .orElseThrow(ContractException::notFound);
        if (!item.getOrderId().equals(orderId)) {
            throw ContractException.notFound();
        }
        return item;
    }

    private void ensureOrderModifiable(Order order) {
        if ("cancelled".equals(order.getOrderStatus()) || "completed".equals(order.getOrderStatus())) {
            throw ContractException.stateConflict("Order cannot be modified in its current status.");
        }
    }

    private String normalizeNullable(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private List<OrderView> views(List<Order> orders) {
        var info = new HashMap<Long, OrderInfo>();
        // Bound SQL Server parameters and resolve only authorized orders.
        for (int i = 0; i < orders.size(); i += 500) {
            var ids = orders.subList(i, Math.min(i + 500, orders.size())).stream().map(Order::getId).toList();
            orderRepository.findOrderInfo(ids).forEach(row -> info.put(row.getOrderId(), row));
        }
        return orders.stream().map(order -> toView(order,
                orderItemRepository.findByOrderIdOrderByIdAsc(order.getId()), info.get(order.getId()))).toList();
    }

    private OrderView toView(Order order, List<OrderItem> items) {
        var info = orderRepository.findOrderInfo(List.of(order.getId())).stream().findFirst().orElse(null);
        return toView(order, items, info);
    }

    private OrderView toView(Order order, List<OrderItem> items, OrderInfo info) {
        var offeringIds = items.stream().map(OrderItem::getBranchServiceOfferingId)
                .filter(Objects::nonNull).distinct().toList();
        var serviceDetails = new HashMap<Long, OrderItemRepository.ServiceNameRow>();
        if (!offeringIds.isEmpty()) {
            orderItemRepository.findServiceNames(offeringIds)
                    .forEach(row -> serviceDetails.put(row.getOfferingId(), row));
        }
        return new OrderView(
                order.getId(),
                order.getBranchId(),
                order.getBookingId(),
                info != null && canRequestServices(order, info.getBookingStatus()),
                order.getCustomerAccountId(),
                order.getCreatedByAccountId(),
                order.getServiceGuestName(),
                order.getServiceGuestPhone(),
                info == null ? null : info.getCustomerName(),
                info == null ? null : info.getCustomerPhone(),
                info == null ? null : info.getVoucherDiscount(),
                order.getOrderKind(),
                order.getOrderStatus(),
                order.getAmountDue(),
                order.getCurrency(),
                order.getServiceCompletedAt(),
                order.getCreatedAt(),
                items.stream().map(item -> toItemView(item, serviceDetails.get(item.getBranchServiceOfferingId()))).toList(),
                orderReceipts.findVerifiedCollection(order.getId()).orElse(null)
        );
    }

    private OrderItemView toItemView(OrderItem item, OrderItemRepository.ServiceNameRow service) {
        return new OrderItemView(
                item.getId(),
                item.getItemKind(),
                item.getBranchServiceOfferingId(),
                service == null ? null : service.getServiceName(),
                item.getCoachReservationId(),
                item.getQuantity(),
                item.getUnitPrice(),
                item.getLineAmount(),
                item.getFulfillmentStatus(),
                item.getAvailabilityConfirmedAt(),
                item.getConfirmedByAccountId(),
                item.getServedAt(),
                item.getReturnedQuantity(),
                item.getReturnedAt(),
                service == null ? null : service.getImageUrl()
        );
    }
}
