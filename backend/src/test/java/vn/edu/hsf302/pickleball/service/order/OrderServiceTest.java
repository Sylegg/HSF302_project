package vn.edu.hsf302.pickleball.service.order;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateStandaloneOrderRequest;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateCustomerAdditionalOrderRequest;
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
import vn.edu.hsf302.pickleball.service.order.OrderBookingPort.PrincipalOrderCommand;
import vn.edu.hsf302.pickleball.service.order.OrderBookingPort.PrincipalOrderLine;

class OrderServiceTest {

    private OrderRepository orderRepository;
    private OrderItemRepository orderItemRepository;
    private BranchRepository branchRepository;
    private ServiceCatalog serviceCatalog;
    private OrderServiceImpl service;

    @BeforeEach
    void setUp() {
        orderRepository = mock(OrderRepository.class);
        orderItemRepository = mock(OrderItemRepository.class);
        branchRepository = mock(BranchRepository.class);
        serviceCatalog = mock(ServiceCatalog.class);
        service = new OrderServiceImpl(orderRepository, orderItemRepository, branchRepository, serviceCatalog);
    }

    @Test
    void standaloneRentalFlowCompletesAfterCollectionFulfillmentAndCumulativeReturns() {
        AtomicReference<Order> savedOrder = new AtomicReference<>();
        AtomicReference<OrderItem> savedItem = new AtomicReference<>();

        when(branchRepository.existsById(1L)).thenReturn(true);
        when(serviceCatalog.findAvailableOffering(1L, 100L)).thenReturn(Optional.of(
                new ServiceCatalog.Offering(100L, 10L, "Vợt Pickleball", "rental", "cây", new BigDecimal("50000"))
        ));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) {
                ReflectionTestUtils.setField(o, "id", 500L);
            }
            savedOrder.set(o);
            return o;
        });
        when(orderItemRepository.saveAll(anyList())).thenAnswer(inv -> {
            List<OrderItem> list = inv.getArgument(0);
            OrderItem first = list.get(0);
            if (first.getId() == null) {
                ReflectionTestUtils.setField(first, "id", 600L);
            }
            savedItem.set(first);
            return list;
        });
        when(orderItemRepository.save(any(OrderItem.class))).thenAnswer(inv -> {
            OrderItem item = inv.getArgument(0);
            savedItem.set(item);
            return item;
        });
        when(orderRepository.findById(500L)).thenAnswer(inv -> Optional.ofNullable(savedOrder.get()));
        when(orderItemRepository.findById(600L)).thenAnswer(inv -> Optional.ofNullable(savedItem.get()));
        when(orderItemRepository.findByOrderIdOrderByIdAsc(500L))
                .thenAnswer(inv -> List.of(savedItem.get()));

        OrderView created = service.createStandaloneOrder(
                1L,
                2L,
                new CreateStandaloneOrderRequest(
                        null,
                        "Khách vãng lai",
                        "0901234567",
                        List.of(new ServiceLineRequest(100L, new BigDecimal("2")))
                )
        );
        assertEquals(0, new BigDecimal("100000.0000").compareTo(created.amountDue()));
        assertEquals("awaiting_collection", created.orderStatus());

        service.markOrderCollected(500L);
        assertEquals("collected", savedOrder.get().getOrderStatus());

        service.confirmItemAvailability(1L, 500L, 600L, 2L);
        assertEquals("confirmed", savedItem.get().getFulfillmentStatus());

        OrderView fulfilled = service.fulfillItem(1L, 500L, 600L);
        assertEquals("collected", fulfilled.orderStatus());

        OrderView partialReturn = service.recordRentalReturn(
                1L, 500L, 600L, new RecordRentalReturnRequest(new BigDecimal("1"))
        );
        assertEquals("collected", partialReturn.orderStatus());
        assertEquals("partially_returned", partialReturn.items().get(0).fulfillmentStatus());
        assertEquals(0, new BigDecimal("1.000").compareTo(savedItem.get().getReturnedQuantity()));

        OrderView fullReturn = service.recordRentalReturn(
                1L, 500L, 600L, new RecordRentalReturnRequest(new BigDecimal("1"))
        );
        assertEquals("completed", fullReturn.orderStatus());
        assertEquals("returned", fullReturn.items().get(0).fulfillmentStatus());
        assertNotNull(fullReturn.serviceCompletedAt());
    }

    @Test
    void recordRentalReturnRejectsExcessQuantity() {
        Order order = Order.standalone(
                1L, null, 2L, "Guest", "0901", new BigDecimal("50000"), "VND", java.time.LocalDateTime.now()
        );
        ReflectionTestUtils.setField(order, "id", 501L);
        order.markCollected();

        OrderItem item = OrderItem.serviceOffering(
                501L, "rental", 100L, new BigDecimal("2"), new BigDecimal("50000")
        );
        ReflectionTestUtils.setField(item, "id", 601L);
        item.markFulfilled(java.time.LocalDateTime.now());

        when(orderRepository.findById(501L)).thenReturn(Optional.of(order));
        when(orderItemRepository.findById(601L)).thenReturn(Optional.of(item));

        ContractException ex = assertThrows(ContractException.class, () ->
                service.recordRentalReturn(1L, 501L, 601L, new RecordRentalReturnRequest(new BigDecimal("3")))
        );
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, ex.status());
    }

    @Test
    void serviceOrderRejectsFractionalZeroAndExcessiveItemQuantities() {
        for (String invalidQuantity : List.of("0", "1.5", "1000")) {
            ContractException ex = assertThrows(ContractException.class, () -> service.createStandaloneOrder(
                    1L, 2L,
                    new CreateStandaloneOrderRequest(null, "Guest", null,
                            List.of(new ServiceLineRequest(100L, new BigDecimal(invalidQuantity))))
            ));
            assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, ex.status());
        }
    }

    @Test
    void serviceCannotBeFulfilledBeforeAvailabilityConfirmation() {
        Order order = Order.standalone(
                1L, null, 2L, "Guest", null, new BigDecimal("50000"), "VND", java.time.LocalDateTime.now()
        );
        ReflectionTestUtils.setField(order, "id", 503L);
        OrderItem item = OrderItem.serviceOffering(503L, "rental", 100L, BigDecimal.ONE, new BigDecimal("50000"));
        ReflectionTestUtils.setField(item, "id", 603L);
        when(orderRepository.findById(503L)).thenReturn(Optional.of(order));
        when(orderItemRepository.findById(603L)).thenReturn(Optional.of(item));

        ContractException ex = assertThrows(ContractException.class, () ->
                service.fulfillItem(1L, 503L, 603L)
        );

        assertEquals(HttpStatus.CONFLICT, ex.status());
        verify(orderItemRepository, org.mockito.Mockito.never()).save(any(OrderItem.class));
    }

    @Test
    void rentalReturnRejectsFractionalQuantity() {
        Order order = Order.standalone(
                1L, null, 2L, "Guest", null, new BigDecimal("50000"), "VND", java.time.LocalDateTime.now()
        );
        ReflectionTestUtils.setField(order, "id", 504L);
        OrderItem item = OrderItem.serviceOffering(504L, "rental", 100L, BigDecimal.valueOf(2), new BigDecimal("50000"));
        ReflectionTestUtils.setField(item, "id", 604L);
        item.markFulfilled(java.time.LocalDateTime.now());
        when(orderRepository.findById(504L)).thenReturn(Optional.of(order));
        when(orderItemRepository.findById(604L)).thenReturn(Optional.of(item));

        ContractException ex = assertThrows(ContractException.class, () -> service.recordRentalReturn(
                1L, 504L, 604L, new RecordRentalReturnRequest(new BigDecimal("1.5"))
        ));

        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, ex.status());
    }

    @Test
    void cancelledBookingOrderCannotReceiveAdditionalServices() {
        Order principal = Order.principalForBooking(
                1L, 99L, 7L, 7L, BigDecimal.ZERO, "VND", java.time.LocalDateTime.now()
        );
        principal.cancel();
        when(branchRepository.existsById(1L)).thenReturn(true);
        when(orderRepository.findByBookingIdAndOrderKind(99L, "principal")).thenReturn(Optional.of(principal));

        ContractException ex = assertThrows(ContractException.class, () -> service.createAdditionalOrder(
                1L, 8L, new vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateAdditionalOrderRequest(
                        99L, 7L, List.of(new ServiceLineRequest(100L, BigDecimal.ONE))
                )
        ));

        assertEquals(HttpStatus.CONFLICT, ex.status());
        verify(orderRepository, org.mockito.Mockito.never()).save(any(Order.class));
    }

    @Test
    void createPrincipalOrderRejectsDuplicateForSameBooking() {
        Order existing = Order.principalForBooking(
                1L, 99L, 5L, 5L, new BigDecimal("200000"), "VND", java.time.LocalDateTime.now()
        );
        when(branchRepository.existsById(1L)).thenReturn(true);
        when(orderRepository.findByBookingIdAndOrderKind(99L, "principal")).thenReturn(Optional.of(existing));

        PrincipalOrderCommand cmd = new PrincipalOrderCommand(
                1L, 99L, 5L, 5L, "VND",
                List.of(new PrincipalOrderLine("court_fee", null, null, BigDecimal.ONE, new BigDecimal("200000")))
        );

        ContractException ex = assertThrows(ContractException.class, () -> service.createPrincipalOrder(cmd));
        assertEquals(HttpStatus.CONFLICT, ex.status());
    }

    @Test
    void createPrincipalOrderReturnsBookingOrderSummary() {
        when(branchRepository.existsById(1L)).thenReturn(true);
        when(orderRepository.findByBookingIdAndOrderKind(99L, "principal")).thenReturn(Optional.empty());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order order = inv.getArgument(0);
            if (order.getId() == null) ReflectionTestUtils.setField(order, "id", 502L);
            return order;
        });
        when(orderItemRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

        var result = service.createPrincipalOrder(new PrincipalOrderCommand(
                1L, 99L, 7L, 8L, "VND",
                List.of(new PrincipalOrderLine("court_fee", null, null, BigDecimal.ONE, new BigDecimal("200000")))
        ));

        assertEquals(502L, result.orderId());
        assertEquals(99L, result.bookingId());
        assertEquals("awaiting_collection", result.orderStatus());
        assertEquals(0, new BigDecimal("200000.0000").compareTo(result.amountDue()));
    }

    @Test
    void customerCanRequestAdditionalServicesOnlyForTheirOwnBookingOrder() {
        AtomicReference<OrderItem> savedItem = new AtomicReference<>();
        Order principal = Order.principalForBooking(
                1L, 99L, 7L, 7L, BigDecimal.ZERO, "VND", java.time.LocalDateTime.now()
        );
        ReflectionTestUtils.setField(principal, "id", 499L);
        when(orderRepository.findById(499L)).thenReturn(Optional.of(principal));
        when(orderRepository.findByBookingIdAndOrderKind(99L, "principal")).thenReturn(Optional.of(principal));
        when(branchRepository.existsById(1L)).thenReturn(true);
        when(serviceCatalog.findAvailableOffering(1L, 100L)).thenReturn(Optional.of(
                new ServiceCatalog.Offering(100L, 10L, "Vợt", "rental", "cây", new BigDecimal("50000"))
        ));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order order = inv.getArgument(0);
            if (order.getId() == null) ReflectionTestUtils.setField(order, "id", 500L);
            return order;
        });
        when(orderItemRepository.saveAll(anyList())).thenAnswer(inv -> {
            List<OrderItem> items = inv.getArgument(0);
            if (items.get(0).getId() == null) ReflectionTestUtils.setField(items.get(0), "id", 600L);
            savedItem.set(items.get(0));
            return items;
        });
        when(orderItemRepository.findByOrderIdOrderByIdAsc(500L))
                .thenAnswer(inv -> List.of(savedItem.get()));

        OrderView created = service.createCustomerAdditionalOrder(
                7L, 499L,
                new CreateCustomerAdditionalOrderRequest(List.of(new ServiceLineRequest(100L, BigDecimal.ONE)))
        );

        assertEquals(99L, created.bookingId());
        assertEquals(7L, created.customerAccountId());
        assertEquals("additional", created.orderKind());
    }

    @Test
    void customerCannotRequestServicesForAnotherCustomersOrder() {
        Order principal = Order.principalForBooking(
                1L, 99L, 7L, 7L, BigDecimal.ZERO, "VND", java.time.LocalDateTime.now()
        );
        ReflectionTestUtils.setField(principal, "id", 499L);
        when(orderRepository.findById(499L)).thenReturn(Optional.of(principal));

        ContractException ex = assertThrows(ContractException.class, () -> service.createCustomerAdditionalOrder(
                8L, 499L,
                new CreateCustomerAdditionalOrderRequest(List.of(new ServiceLineRequest(100L, BigDecimal.ONE)))
        ));

        assertEquals(HttpStatus.NOT_FOUND, ex.status());
        verify(orderRepository, org.mockito.Mockito.never()).save(any(Order.class));
    }

    @Test
    void staffCannotCreateAdditionalOrderForBookingAtAnotherBranch() {
        Order principal = Order.principalForBooking(
                1L, 99L, 7L, 7L, BigDecimal.ZERO, "VND", java.time.LocalDateTime.now()
        );
        when(branchRepository.existsById(2L)).thenReturn(true);
        when(orderRepository.findByBookingIdAndOrderKind(99L, "principal")).thenReturn(Optional.of(principal));

        ContractException ex = assertThrows(ContractException.class, () -> service.createAdditionalOrder(
                2L, 3L,
                new vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateAdditionalOrderRequest(
                        99L, 7L, List.of(new ServiceLineRequest(100L, BigDecimal.ONE))
                )
        ));

        assertEquals(HttpStatus.NOT_FOUND, ex.status());
        verify(orderRepository, org.mockito.Mockito.never()).save(any(Order.class));
    }

    @Test
    void staffCanCreateAdditionalOrderForBookingAtTheirBranch() {
        AtomicReference<OrderItem> savedItem = new AtomicReference<>();
        Order principal = Order.principalForBooking(
                1L, 99L, 7L, 7L, BigDecimal.ZERO, "VND", java.time.LocalDateTime.now()
        );
        ReflectionTestUtils.setField(principal, "id", 499L);
        when(branchRepository.existsById(1L)).thenReturn(true);
        when(orderRepository.findByBookingIdAndOrderKind(99L, "principal")).thenReturn(Optional.of(principal));
        when(serviceCatalog.findAvailableOffering(1L, 100L)).thenReturn(Optional.of(
                new ServiceCatalog.Offering(100L, 10L, "Vợt", "rental", "cây", new BigDecimal("50000"))
        ));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order order = inv.getArgument(0);
            if (order.getId() == null) ReflectionTestUtils.setField(order, "id", 500L);
            return order;
        });
        when(orderItemRepository.saveAll(anyList())).thenAnswer(inv -> {
            List<OrderItem> items = inv.getArgument(0);
            if (items.get(0).getId() == null) ReflectionTestUtils.setField(items.get(0), "id", 600L);
            savedItem.set(items.get(0));
            return items;
        });
        when(orderItemRepository.findByOrderIdOrderByIdAsc(500L))
                .thenAnswer(inv -> List.of(savedItem.get()));

        OrderView created = service.createAdditionalOrder(1L, 8L,
                new vn.edu.hsf302.pickleball.dto.order.OrderApi.CreateAdditionalOrderRequest(
                        99L, 7L, List.of(new ServiceLineRequest(100L, BigDecimal.ONE))
                ));

        assertEquals("additional", created.orderKind());
        assertEquals(99L, created.bookingId());
        assertEquals(7L, created.customerAccountId());
        assertEquals(8L, created.createdByAccountId());
    }
}