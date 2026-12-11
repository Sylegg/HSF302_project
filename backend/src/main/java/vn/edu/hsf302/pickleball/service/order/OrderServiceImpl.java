package vn.edu.hsf302.pickleball.service.order;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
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
import vn.edu.hsf302.pickleball.repository.order.OrderRepository;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;
import vn.edu.hsf302.pickleball.service.ServiceCatalog;

@Service
public class OrderServiceImpl implements OrderService, OrderBookingPort, OrderPaymentPort {

    private static final String DEFAULT_CURRENCY = "VND";

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final BranchRepository branchRepository;
    private final ServiceCatalog serviceCatalog;

    public OrderServiceImpl(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            BranchRepository branchRepository,
            ServiceCatalog serviceCatalog
    ) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.branchRepository = branchRepository;
        this.serviceCatalog = serviceCatalog;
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
        Order order = orderRepository.findById(orderId)
                .orElseThrow(ContractException::notFound);
        if (!"awaiting_collection".equals(order.getOrderStatus())) {
            throw ContractException.stateConflict("Order is not awaiting collection.");
        }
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
        ensureBranchExists(branchId);
        Order principalOrder = orderRepository.findByBookingIdAndOrderKind(request.bookingId(), "principal")
                .orElseThrow(ContractException::notFound);
        if (!Objects.equals(principalOrder.getBranchId(), branchId)
                || (request.customerAccountId() != null
                && !Objects.equals(principalOrder.getCustomerAccountId(), request.customerAccountId()))) {
            throw ContractException.notFound();
        }
        ensureOrderModifiable(principalOrder);

        Order order = orderRepository.save(Order.additionalForBooking(
                branchId,
                request.bookingId(),
                principalOrder.getCustomerAccountId(),
                actorAccountId,
                BigDecimal.ZERO,
                DEFAULT_CURRENCY,
                LocalDateTime.now()
        ));

        List<OrderItem> items = saveServiceItems(order, branchId, request.items());
        return toView(order, items);
    }

    @Override
    @Transactional
    public OrderView createCustomerAdditionalOrder(
            Long customerAccountId,
            Long parentOrderId,
            CreateCustomerAdditionalOrderRequest request
    ) {
        Order parentOrder = orderRepository.findById(parentOrderId)
                .filter(order -> Objects.equals(order.getCustomerAccountId(), customerAccountId))
                .orElseThrow(ContractException::notFound);
        if (parentOrder.getBookingId() == null) {
            throw ContractException.validation("Service requests must be linked to a booking.");
        }
        ensureOrderModifiable(parentOrder);

        return createAdditionalOrder(
                parentOrder.getBranchId(),
                customerAccountId,
                new CreateAdditionalOrderRequest(parentOrder.getBookingId(), customerAccountId, request.items())
        );
    }

    @Override
    @Transactional
    public OrderView createStandaloneOrder(
            Long branchId,
            Long actorAccountId,
            CreateStandaloneOrderRequest request
    ) {
        ensureBranchExists(branchId);

        String guestName = normalizeNullable(request.guestName());
        String guestPhone = normalizeNullable(request.guestPhone());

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
        return orderRepository.findByBranchIdOrderByCreatedAtDesc(branchId).stream()
                .map(order -> toView(order, orderItemRepository.findByOrderIdOrderByIdAsc(order.getId())))
                .toList();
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
        return orderRepository.findByCustomerAccountIdOrderByCreatedAtDesc(customerAccountId).stream()
                .map(order -> toView(order, orderItemRepository.findByOrderIdOrderByIdAsc(order.getId())))
                .toList();
    }

    @Override
    @Transactional
    public OrderView confirmItemAvailability(Long branchId, Long orderId, Long itemId, Long staffAccountId) {
        Order order = findBranchOrder(branchId, orderId);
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
        Order order = findBranchOrder(branchId, orderId);
        ensureOrderModifiable(order);

        OrderItem item = findOrderItem(order.getId(), itemId);
        if ("fulfilled".equals(item.getFulfillmentStatus())
                || "partially_returned".equals(item.getFulfillmentStatus())
                || "returned".equals(item.getFulfillmentStatus())
                || "cancelled".equals(item.getFulfillmentStatus())) {
            throw ContractException.stateConflict("Item cannot be fulfilled in its current status.");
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
        Order order = findBranchOrder(branchId, orderId);
        if ("cancelled".equals(order.getOrderStatus())) {
            throw ContractException.stateConflict("Cancelled order cannot accept rental returns.");
        }

        OrderItem item = findOrderItem(order.getId(), itemId);
        if (!"rental".equals(item.getItemKind())) {
            throw ContractException.validation("Only rental items can record returns.");
        }
        if (!"fulfilled".equals(item.getFulfillmentStatus())
                && !"partially_returned".equals(item.getFulfillmentStatus())) {
            throw ContractException.stateConflict("Rental item must be fulfilled before returning.");
        }

        BigDecimal alreadyReturned = item.getReturnedQuantity() == null
                ? BigDecimal.ZERO
                : item.getReturnedQuantity();
        BigDecimal newTotalReturned = alreadyReturned.add(request.returnedQuantity());
        if (newTotalReturned.compareTo(item.getQuantity()) > 0) {
            throw ContractException.validation("Returned quantity exceeds rented quantity.");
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
        BigDecimal total = BigDecimal.ZERO;
        List<OrderItem> items = new ArrayList<>();
        for (ServiceLineRequest line : requests) {
            ServiceCatalog.Offering offering = serviceCatalog
                    .findAvailableOffering(branchId, line.branchServiceOfferingId())
                    .orElseThrow(() -> ContractException.validation("Service offering is not available at this branch."));

            String kind = offering.kind() == null ? "" : offering.kind().trim().toLowerCase(Locale.ROOT);
            if (!"rental".equals(kind) && !"sale".equals(kind)) {
                throw ContractException.validation("Unsupported service offering kind: " + offering.kind());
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
        order.updateAmountDue(total);
        orderRepository.save(order);
        return saved;
    }

    private OrderItem buildPrincipalItem(Long orderId, PrincipalOrderLine line) {
        if (line.quantity() == null || line.quantity().compareTo(BigDecimal.ZERO) <= 0) {
            throw ContractException.validation("Order item quantity must be positive.");
        }
        if (line.unitPrice() == null || line.unitPrice().compareTo(BigDecimal.ZERO) < 0) {
            throw ContractException.validation("Order item unit price cannot be negative.");
        }

        String kind = line.itemKind() == null ? "" : line.itemKind().trim().toLowerCase(Locale.ROOT);
        return switch (kind) {
            case "court_fee" -> {
                if (line.branchServiceOfferingId() != null || line.coachReservationId() != null) {
                    throw ContractException.validation("Court fee item must not reference service or coach.");
                }
                yield OrderItem.courtFee(orderId, line.quantity(), line.unitPrice());
            }
            case "coach_fee" -> {
                if (line.coachReservationId() == null || line.branchServiceOfferingId() != null) {
                    throw ContractException.validation("Coach fee item requires coachReservationId only.");
                }
                yield OrderItem.coachFee(orderId, line.coachReservationId(), line.quantity(), line.unitPrice());
            }
            case "rental", "sale" -> {
                if (line.branchServiceOfferingId() == null || line.coachReservationId() != null) {
                    throw ContractException.validation("Service item requires branchServiceOfferingId only.");
                }
                yield OrderItem.serviceOffering(
                        orderId,
                        kind,
                        line.branchServiceOfferingId(),
                        line.quantity(),
                        line.unitPrice()
                );
            }
            default -> throw ContractException.validation("Unsupported order item kind: " + line.itemKind());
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

    private OrderView toView(Order order, List<OrderItem> items) {
        return new OrderView(
                order.getId(),
                order.getBranchId(),
                order.getBookingId(),
                order.getCustomerAccountId(),
                order.getCreatedByAccountId(),
                order.getServiceGuestName(),
                order.getServiceGuestPhone(),
                order.getOrderKind(),
                order.getOrderStatus(),
                order.getAmountDue(),
                order.getCurrency(),
                order.getServiceCompletedAt(),
                order.getCreatedAt(),
                items.stream().map(this::toItemView).toList()
        );
    }

    private OrderItemView toItemView(OrderItem item) {
        return new OrderItemView(
                item.getId(),
                item.getItemKind(),
                item.getBranchServiceOfferingId(),
                item.getCoachReservationId(),
                item.getQuantity(),
                item.getUnitPrice(),
                item.getLineAmount(),
                item.getFulfillmentStatus(),
                item.getAvailabilityConfirmedAt(),
                item.getConfirmedByAccountId(),
                item.getServedAt(),
                item.getReturnedQuantity(),
                item.getReturnedAt()
        );
    }
}