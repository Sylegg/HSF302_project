package vn.edu.hsf302.pickleball.controller;

import static org.hamcrest.Matchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import vn.edu.hsf302.pickleball.config.*;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;
import vn.edu.hsf302.pickleball.entity.account.Account;
import vn.edu.hsf302.pickleball.repository.account.AccountRepository;
import vn.edu.hsf302.pickleball.service.*;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.*;

@WebMvcTest(properties="booking.simulated-payment.enabled=false", controllers={vn.edu.hsf302.pickleball.controller.coach.CoachPages.class,vn.edu.hsf302.pickleball.controller.coach.PayrollPages.class,TournamentPages.class,ChatPages.class,ReportPages.class,LoyaltyPages.class,ManagementPages.class,OrderPages.class,RefundPages.class,PaymentPages.class,vn.edu.hsf302.pickleball.controller.booking.BookingPages.class,vn.edu.hsf302.pickleball.controller.booking.DeskPages.class,vn.edu.hsf302.pickleball.controller.booking.SeriesPages.class,PublicPages.class,AccountPages.class,MediaController.class})
@Import({SessionLogin.class,vn.edu.hsf302.pickleball.service.booking.BookingRetry.class,vn.edu.hsf302.pickleball.controller.booking.BookingSelections.class,SecurityConfiguration.class,BranchPicker.class})
class HtmlPagesTest {
    @Autowired MockMvc mvc;

    @MockitoBean vn.edu.hsf302.pickleball.service.coach.CoachPortal portal;
    @MockitoBean vn.edu.hsf302.pickleball.service.coach.CoachPayroll payroll;
    @MockitoBean vn.edu.hsf302.pickleball.service.tournament.TournamentService tournaments;
    @MockitoBean vn.edu.hsf302.pickleball.service.tournament.TournamentRegistrationService registration;
    @MockitoBean vn.edu.hsf302.pickleball.service.tournament.TournamentMatches matches;
    @MockitoBean vn.edu.hsf302.pickleball.service.ai.AiChatService chat;
    @MockitoBean vn.edu.hsf302.pickleball.support.AiChatRateLimiter limiter;
    @MockitoBean vn.edu.hsf302.pickleball.service.report.Reports reports;
    @MockitoBean vn.edu.hsf302.pickleball.service.loyalty.LoyaltyService loyalty;
    @MockitoBean vn.edu.hsf302.pickleball.service.VenueCatalogService catalog;
    @MockitoBean vn.edu.hsf302.pickleball.service.ServiceImageService images;
    @MockitoBean vn.edu.hsf302.pickleball.service.order.OrderService orders;
    @MockitoBean vn.edu.hsf302.pickleball.service.loyalty.VoucherApplicationService vouchers;
    @MockitoBean vn.edu.hsf302.pickleball.service.payment.RefundService refunds;
    @MockitoBean vn.edu.hsf302.pickleball.service.payment.PaymentCollectionService payments;
    @MockitoBean vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService online;
    @MockitoBean vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway gateway;
    @MockitoBean vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway zaloPay;
    @MockitoBean vn.edu.hsf302.pickleball.service.payment.ZaloPayCheckoutService checkout;
    @MockitoBean vn.edu.hsf302.pickleball.service.payment.PaymentService ledger;
    @MockitoBean vn.edu.hsf302.pickleball.service.VenueOperationsService venues;
    @MockitoBean vn.edu.hsf302.pickleball.service.booking.BookingService bookings;
    @MockitoBean vn.edu.hsf302.pickleball.service.booking.RecurringBookingService series;
    @MockitoBean vn.edu.hsf302.pickleball.service.coach.Coaches coaches;
    @MockitoBean vn.edu.hsf302.pickleball.service.coach.CoachSchedule coachSchedule;
    @MockitoBean vn.edu.hsf302.pickleball.service.coach.CoachReminderService reminders;
    @Autowired PasswordEncoder encoder;
    @MockitoBean AccountRepository repo;
    @MockitoBean vn.edu.hsf302.pickleball.service.account.AccountService accounts;
    @MockitoBean VenueConfigurationService config;

    static <T> PageView<T> one(T row) { return new PageView<>(List.of(row),0,50,1); }

    @BeforeEach void data() {
        when(config.bookableBranches(any(),any())).thenReturn(one(new BranchOption("1","Sân <A>")));
        when(config.branches(any())).thenReturn(one(new BranchView("1","A","active",List.of(),"TP HCM")));
        when(config.courtTypes(any(),any())).thenReturn(one(new CourtTypeView("1","Sân chuẩn","")));
    }

    RequestPostProcessor as(String role) {
        Account a = mock(Account.class);
        when(a.getId()).thenReturn(1L);
        when(a.getPhone()).thenReturn("0901234567");
        when(a.getPasswordHash()).thenReturn(encoder.encode("Demo12345"));
        when(a.getDisplayName()).thenReturn("Nguyễn An");
        when(a.isActive()).thenReturn(true);
        when(a.getRole()).thenReturn(role);
        if ("staff".equals(role)) when(a.getStaffBranchId()).thenReturn(1L);
        if ("coach".equals(role)) {
            when(a.getCoachId()).thenReturn(12L);
            when(repo.activeCoach(12L)).thenReturn(1);
        }
        when(repo.findById(1L)).thenReturn(Optional.of(a));
        when(repo.findByPhone(a.getPhone())).thenReturn(Optional.of(a));
        return user(new AccountPrincipal(a));
    }

    @Test void publicPagesRender() throws Exception {
        for (String path : List.of("/", "/login","/register","/register/verify","/forgot-password","/rules"))
            mvc.perform(get(path)).andExpect(status().isOk()).andExpect(content().contentTypeCompatibleWith("text/html"))
                    .andExpect(content().string(containsString("CourtLine")));
        mvc.perform(get("/")).andExpect(content().string(containsString("Sân &lt;A&gt;")));
        mvc.perform(get("/login")).andExpect(content().string(containsString("name=\"_csrf\"")));
    }

    @Test void loginAndAccessBoundaries() throws Exception {
        mvc.perform(get("/profile")).andExpect(redirectedUrl("/login"));
        mvc.perform(post("/login")).andExpect(status().isForbidden());
        as("customer");
        mvc.perform(post("/login").with(csrf()).param("identifier","0901234567").param("password","Demo12345"))
                .andExpect(status().isSeeOther()).andExpect(redirectedUrl("/"))
                .andExpect(request().sessionAttribute("SPRING_SECURITY_CONTEXT",notNullValue()));
        mvc.perform(get("/profile").with(as("customer"))).andExpect(status().isOk());
        mvc.perform(get("/admin/accounts").with(as("customer"))).andExpect(status().isForbidden());
        mvc.perform(get("/ops/orders").with(as("customer"))).andExpect(status().isForbidden());
    }

    @Test void invalidPasswordReturnsHtmlWithoutEchoingPassword() throws Exception {
        as("customer");
        mvc.perform(post("/login").with(csrf()).param("identifier","0901234567").param("password","invalid123"))
                .andExpect(status().isUnauthorized()).andExpect(view().name("auth/form"))
                .andExpect(content().string(containsString("Không thể đăng nhập")))
                .andExpect(content().string(not(containsString("invalid123"))));
    }

    @Test void badPhoneHasNoSideEffects() throws Exception {
        mvc.perform(post("/register").with(csrf()).param("name","Nguyễn An").param("email","a@b.vn")
                .param("password","DoNotEcho123").param("phone","090-123456"))
                .andExpect(status().isBadRequest()).andExpect(view().name("problem"))
                .andExpect(content().string(not(containsString("DoNotEcho123"))));
        verifyNoInteractions(accounts);
    }

    @Test void bookingPages() throws Exception {
        when(venues.dayAvailability(any(),anyLong(),anyLong(),any(),anyInt())).thenReturn(new DayAvailability(
            List.of(),List.of(new StartOption("09:00","10:00",2,"available","100000")),Instant.now()));
        mvc.perform(get("/availability")).andExpect(status().isOk()).andExpect(content().string(containsString("/availability/select")));
        var a = as("staff");
        var time = Instant.now();
        var schedule = new CourtScheduleView("Sân","active",time,time,List.of(),
            List.of(new ScheduleCourt("1","A","Sân","active")),List.of(new ScheduleAllocation("1","1",time,time.plusSeconds(3600),"allocated",null,"1",null,null,null)));
        when(venues.courtSchedule(any(),anyLong(),any())).thenReturn(schedule);
        var b = mock(vn.edu.hsf302.pickleball.dto.booking.BookingApi.BookingView.class);
        when(b.bookingId()).thenReturn("1");
        when(b.branchId()).thenReturn("1");
        when(b.status()).thenReturn("confirmed");
        when(b.courtCount()).thenReturn(1);
        when(b.paid()).thenReturn(true);
        when(b.startsAt()).thenReturn(time);
        when(b.endsAt()).thenReturn(time.plusSeconds(3600));
        when(b.slot()).thenReturn(new vn.edu.hsf302.pickleball.dto.booking.BookingApi.Slot(Pages.today(),"09:00","10:00"));
        when(b.courts()).thenReturn(List.of(new vn.edu.hsf302.pickleball.dto.booking.BookingApi.CourtRef("1","A","allocated")));
        when(bookings.branchDay(any(),anyLong(),any(),any())).thenReturn(one(b));
        when(series.branch(any(),anyLong(),any())).thenReturn(new PageView<>(List.of(),0,50,0));
        when(venues.maintenance(any(),anyLong(),any())).thenReturn(new PageView<>(List.of(),0,50,0));
        for (String path:List.of("/ops/schedule","/ops/bookings","/ops/maintenance","/ops/bookings/recurring-preview"))
            mvc.perform(get(path).with(a)).andExpect(status().isOk()).andExpect(content().string(containsString("CourtLine")));
        mvc.perform(get("/ops/bookings?branchId=2").with(a)).andExpect(status().isForbidden());
        when(bookings.get(any(),anyLong())).thenReturn(b);
        when(bookings.mine(any(),any(),any())).thenReturn(one(b));
        when(series.mine(any(),any())).thenReturn(new PageView<>(List.of(),0,50,0));
        var customer = as("customer");
        for (String path : List.of("/bookings","/bookings/1","/recurring/new"))
            mvc.perform(get(path).with(customer)).andExpect(status().isOk());
    }


    @Test void managementAndFinancePages() throws Exception {
        when(config.courts(anyLong(),any())).thenReturn(one(new CourtView("1","1","1","S1","active")));
        when(config.prices(anyLong(),any())).thenReturn(one(new PriceView("1","1",new PriceRequest(
            "1","weekday","08:00","09:00",Pages.today(),null,"100000"))));
        when(config.pricingReadiness(anyLong())).thenReturn(new PricingReadinessView("active",Pages.today(),Pages.today(),List.of()));
        when(catalog.services(any())).thenReturn(one(new ServiceView("1","Vợt","rental","cái")));
        when(catalog.operatingOfferings(anyLong(),any())).thenReturn(one(new OfferingView("1","1","1","12000","available","Vợt","rental","cái",null)));
        when(catalog.offerings(anyLong(),any())).thenReturn(new PageView<>(List.of(),0,50,0));
        var offer = one(new vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherOfferView("1","Coupon",5,"1000","2000",true));
        when(loyalty.listOffers(any(),any())).thenReturn(offer);
        when(loyalty.listActiveOffers(any(),any())).thenReturn(offer);
        when(loyalty.readLoyalty(any())).thenReturn(new vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.LoyaltyView(12,List.of(),List.of()));
        when(reports.readDashboard(any(),anyLong())).thenReturn(new vn.edu.hsf302.pickleball.service.report.Reports.DashboardView(Map.of(),List.of(),Map.of()));
        when(reports.readReport(any(),any(),any(),any(),any(),any())).thenReturn(new vn.edu.hsf302.pickleball.service.report.Reports.ReportView(List.of(),List.of()));
        when(refunds.list(any(),any())).thenReturn(one(new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundView("1","1","100",null,"VND","pending","online","Test",Instant.now(),null,null)));
        when(ledger.listReconciliation(any(),any())).thenReturn(new PageView<>(List.of(),0,50,0));
        var o = mock(vn.edu.hsf302.pickleball.dto.order.OrderApi.OrderView.class);
        when(o.id()).thenReturn(1L);
        when(o.branchId()).thenReturn(1L);
        when(orders.getBranchOrder(1L,1L)).thenReturn(o);
        when(orders.getMyOrder(1L,1L)).thenReturn(o);
        when(payments.readStatus(any(),any(),anyLong())).thenReturn(new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentStatusView("1","open","pending",null,null,null,null));
        var admin = as("admin");
        for (String path : List.of("/admin/accounts","/admin/branches","/admin/courts","/admin/prices","/admin/services",
                "/admin/voucher-offers","/admin/refunds","/admin/reconciliation","/ops/dashboard","/admin/reports",
                "/ops/reports","/ops/orders","/ops/orders/1","/ops/orders/1/collections?branchId=1"))
            mvc.perform(get(path).with(admin)).andExpect(status().isOk()).andExpect(content().string(containsString("CourtLine")));
        var customer = as("customer");
        for (String path : List.of("/orders","/orders/1","/orders/1/payment","/orders/1/refunds","/loyalty","/payment/result"))
            mvc.perform(get(path).with(customer)).andExpect(status().isOk());
    }

    @Test void eventsAndCoaching() throws Exception {
        var event = new vn.edu.hsf302.pickleball.dto.tournament.TournamentView("1","1","draft",8,Instant.now(),Instant.now().plusSeconds(3600),"Cup",List.of());
        when(tournaments.listManaged(any(),anyLong(),any())).thenReturn(one(event));
        when(tournaments.listPublished(any(),any())).thenReturn(one(event));
        when(tournaments.readPublished(any(),anyLong())).thenReturn(event);
        when(tournaments.readManaged(any(),anyLong(),anyLong())).thenReturn(event);
        when(matches.read(1L)).thenReturn(List.of(new vn.edu.hsf302.pickleball.dto.tournament.TournamentView.MatchView(1,1,List.of(1,2),null,null,"planned",null,null,null)));
        when(config.courts(anyLong(),any())).thenReturn(new PageView<>(List.of(),0,50,0));
        when(coaches.list(any(),anyLong(),any())).thenReturn(one(new vn.edu.hsf302.pickleball.service.coach.Coaches.CoachView("1","1","An","100000","active",List.of(),null,null,1,null,null,null)));
        when(payroll.roster(any())).thenReturn(List.of());
        when(payroll.statement(anyLong(),any(),any())).thenReturn(Map.of("rate", Map.of("price",100,"pct",60),"sessions",List.of(),"requests",List.of(),"batches",List.of()));
        for (String path : List.of("/tournaments","/tournaments/1","/chat"))
            mvc.perform(get(path)).andExpect(status().isOk());
        var admin = as("admin");
        for (String path : List.of("/admin/tournaments","/ops/tournaments","/ops/tournaments/1",
                "/admin/coaches","/admin/coach-payroll","/admin/coach-payroll?coach=1"))
            mvc.perform(get(path).with(admin)).andExpect(status().isOk());
        mvc.perform(get("/admin/coaches").with(admin)).andExpect(content().string(containsString("name=\"password\"")));
        mvc.perform(post("/admin/coaches/1/invite").with(admin).with(csrf()).param("branchId","1")
                .param("name","An").param("phone","0901234568").param("email","coach@example.org")
                .param("password","TestCoach123")).andExpect(status().isSeeOther());
        verify(accounts).provisionCoach(eq(1L),argThat(request -> request.phone().equals("0901234568")));
        var coach = as("coach");
        when(portal.profile(1L)).thenReturn(Map.of("displayName","An","specialization","Doubles","bio","Test",
            "experienceYears",5,"branchName","A","phone","0901234567","email","a@b.vn"));
        when(portal.next(anyLong())).thenReturn(List.of());
        when(portal.sessions(anyLong(),any(),any(),any(),anyInt(),anyInt())).thenReturn(Map.of("items",List.of(),"page",0,"size",10,"totalItems",0));
        for (String path : List.of("/coach","/coach/profile","/coach/schedule","/coach/history","/coach/availability","/coach/income","/coach/statistics"))
            mvc.perform(get(path).with(coach)).andExpect(status().isOk());
    }

    @Test void guestSelectionSurvivesAuthenticationAndUsesServerValues() throws Exception {
        when(venues.availability(any(),anyLong(),anyLong(),any(),anyInt(),any(),any(),any())).thenReturn(
            new AvailabilityView("1","1",true,3,20,new QuoteView("100000",null,"100000","VND",List.of()),null,Instant.now()));
        var session = new org.springframework.mock.web.MockHttpSession();
        var tomorrow = Pages.today().plusDays(1);
        mvc.perform(post("/availability/select").session(session).with(csrf()).param("branchId","1")
                .param("courtTypeId","1").param("courtCount","1").param("date",tomorrow.toString())
                .param("startTime","09:00").param("endTime","10:00"))
                .andExpect(status().isSeeOther()).andExpect(redirectedUrl("/login"));
        String next = (String)session.getAttribute("nextBooking");
        as("customer");
        mvc.perform(post("/login").session(session).with(csrf()).param("identifier","0901234567").param("password","Demo12345"))
            .andExpect(status().isSeeOther()).andExpect(redirectedUrl(next));
        mvc.perform(get(next).session(session)).andExpect(status().isOk()).andExpect(view().name("booking/review"))
            .andExpect(content().string(containsString("name=\"expectedTotal\"")));
        var result = mock(BookingView.class);
        when(result.bookingId()).thenReturn("48");
        when(bookings.create(any(),any())).thenReturn(result);
        String selection = next.substring(next.indexOf('=')+1);
        mvc.perform(get(next).session(session)).andExpect(content().string(not(containsString("value=\"online\""))));
        mvc.perform(post("/bookings/new").session(session).with(csrf()).param("selectionId",selection)
                .param("expectedTotal","100000").param("collectionMode","online")).andExpect(status().isConflict());
        verify(bookings,never()).create(any(),any());
        mvc.perform(post("/bookings/new").session(session).with(csrf()).param("selectionId",selection)
                .param("courtCount","19").param("branchId","2").param("expectedTotal","100000")
                .param("collectionMode","at_venue")).andExpect(status().isSeeOther()).andExpect(redirectedUrl("/bookings/48"));
        verify(bookings).create(any(),argThat(r -> r.branchId().equals("1") && r.courtCount() == 1
            && r.date().equals(tomorrow) && r.bookingRequestId().equals(selection)));
        mvc.perform(post("/bookings/new").session(session).with(csrf()).param("selectionId","missing")
                .param("expectedTotal","100000").param("collectionMode","at_venue")).andExpect(status().isConflict());
    }

    @Test void typedInputsAndIndexedForms() throws Exception {
        var admin = as("admin");
        mvc.perform(post("/admin/branches").with(admin).with(csrf()).param("name","Chi nhánh")
            .param("operatingStatus","active").param("address","Hà Nội")).andExpect(status().isSeeOther());
        verify(config).saveBranch(null,new BranchRequest("Chi nhánh","active","Hà Nội"));
        mvc.perform(post("/admin/branches/1/hours").with(admin).with(csrf()).param("slots[0].isoWeekday","2")
            .param("slots[0].openTime","08:00").param("slots[0].closeTime","22:00")).andExpect(status().isSeeOther());
        verify(config).saveHours(1L,new HoursRequest(List.of(new Hour(2,"08:00","22:00"))));
        mvc.perform(post("/admin/coach-payroll/1/close").with(admin).with(csrf())
            .param("day",Pages.today().toString()).param("expected","100").param("lines[2]","100"))
            .andExpect(status().isSeeOther());
        verify(payroll).close(1L,1L,Pages.today(),new java.math.BigDecimal("100"),Map.of(2L,new java.math.BigDecimal("100")),List.of());
        var b = mock(BookingView.class);
        when(b.slot()).thenReturn(new Slot(Pages.today(),"08:00","09:00"));
        when(b.branchId()).thenReturn("2");
        when(bookings.collect(any(),eq(2L),eq(1L),any())).thenReturn(b);
        mvc.perform(post("/ops/bookings/1/collect").with(admin).with(csrf()).param("branchId","2").param("channel","cash")
            .param("observedAmount","2000")).andExpect(status().isSeeOther());
        verify(bookings).collect(any(),eq(2L),eq(1L),argThat(r -> "cash".equals(r.channel()) && r.observedAmount().intValue()==2000));
    }

    @Test void recurringPreviewAndConfirmation() throws Exception {
        var customer = as("customer");
        var day = Pages.today().plusDays(1);
        var slot = new Slot(day,"08:00","09:00");
        when(series.preview(any(),any())).thenReturn(new SeriesPreview(List.of(new PreviewOccurrence(
            slot,null,true,"50000",null,null,null)),1,0,"50000","VND"));
        var key = UUID.randomUUID().toString();
        mvc.perform(post("/recurring/new").with(customer).with(csrf()).param("branchId","1").param("courtTypeId","1")
            .param("courtCount","1").param("periodStart",day.toString()).param("periodEnd",day.plusDays(7).toString())
            .param("weeklySlots[0].isoWeekday","2").param("weeklySlots[0].startTime","08:00").param("weeklySlots[0].endTime","09:00")
            .param("bookingRequestId",key)).andExpect(status().isOk()).andExpect(view().name("booking/preview"))
            .andExpect(content().string(containsString("series.weeklySlots[0].startTime")));
        var occurrence = new OccurrenceView("3",slot,"scheduled","42","confirmed",null,"50000","1",false);
        var saved = new SeriesView("5","1","A","1","Sân chuẩn",1,day,day.plusDays(7),"active","1",
                List.of(),List.of(occurrence),"50000","VND");
        when(series.confirm(any(),any())).thenReturn(saved);
        mvc.perform(post("/recurring/confirm").with(customer).with(csrf()).param("series.branchId","1")
            .param("series.courtTypeId","1").param("series.courtCount","1").param("series.periodStart",day.toString())
            .param("series.periodEnd",day.plusDays(7).toString()).param("series.weeklySlots[0].isoWeekday","2")
            .param("series.weeklySlots[0].startTime","08:00").param("series.weeklySlots[0].endTime","09:00")
            .param("series.bookingRequestId",key).param("choices[0].action","keep").param("choices[0].originalDate",day.toString())
            .param("choices[0].originalStartTime","08:00").param("choices[0].originalEndTime","09:00"))
            .andExpect(status().isSeeOther()).andExpect(redirectedUrl("/recurring/5"));
        when(series.get(any(),eq(5L))).thenReturn(saved);
        mvc.perform(get("/recurring/5").with(customer)).andExpect(status().isOk())
                .andExpect(content().string(containsString("/bookings/42")))
                .andExpect(content().string(containsString("/recurring/5/cancel")));
        verify(series).confirm(any(),argThat(r -> r.series().bookingRequestId().equals(key)
            && r.series().weeklySlots().getFirst().isoWeekday()==2 && r.choices().getFirst().originalDate().equals(day)));
    }

    @Test void htmlFormsIncludeCsrfAndUseLocalAssets() throws Exception {
        var result = mvc.perform(get("/")).andExpect(status().isOk()).andReturn();
        org.junit.jupiter.api.Assertions.assertTrue(result.getResponse().getContentAsString().contains("/css/site.css"));
        mvc.perform(get("/css/site.css")).andExpect(status().isOk());
        mvc.perform(get("/js/forms.js")).andExpect(status().isOk());
        mvc.perform(get("/images/logo.png")).andExpect(status().isOk());
        for (String path : List.of("/login","/register","/forgot-password","/register/verify")) {
            String html = mvc.perform(get(path)).andReturn().getResponse().getContentAsString();
            org.junit.jupiter.api.Assertions.assertFalse(html.contains("/api/"));
            org.junit.jupiter.api.Assertions.assertTrue(html.contains("name=\"_csrf\""));
        }
    }

    @Test void restApiIsGoneAndPagesUseMvcRedirects() throws Exception {
        // Khách chưa đăng nhập vào trang cần quyền: chuyển tới trang đăng nhập, không trả JSON 401.
        mvc.perform(get("/ops/orders")).andExpect(status().is3xxRedirection()).andExpect(redirectedUrl("/login"));
        mvc.perform(get("/api/v1/rules")).andExpect(status().is3xxRedirection()).andExpect(redirectedUrl("/login"));
        // Đã đăng nhập: đường dẫn REST cũ không còn handler.
        mvc.perform(get("/api/v1/rules").with(as("admin"))).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/ops/branches/1/courts").with(as("admin"))).andExpect(status().isNotFound());
        mvc.perform(get("/orders").with(as("staff"))).andExpect(status().isForbidden());
    }

    @Test void adminSendsCoachRemindersFromThePage() throws Exception {
        when(reminders.sendTomorrow()).thenReturn(new vn.edu.hsf302.pickleball.service.coach.CoachReminderService.ReminderRun(
                LocalDate.of(2030,1,2),3,1,0));
        mvc.perform(post("/admin/coaches/reminders").with(as("admin")).with(csrf()).param("branchId","1"))
                .andExpect(status().isSeeOther()).andExpect(redirectedUrl("/admin/coaches?branchId=1"))
                .andExpect(flash().attribute("notice",containsString("đã gửi 3")));
        mvc.perform(post("/admin/coaches/reminders").with(as("staff")).with(csrf()).param("branchId","1"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/admin/coaches/reminders").with(as("admin")).param("branchId","1"))
                .andExpect(status().isForbidden());
        verify(reminders,times(1)).sendTomorrow();
    }

    @Test void mediaIsServedFromMediaPaths() throws Exception {
        when(portal.avatarBytes(5L)).thenReturn(Optional.of(new byte[]{1,2,3}));
        mvc.perform(get("/media/coach-avatars/5")).andExpect(status().isOk())
                .andExpect(content().contentType("image/png"));
        mvc.perform(get("/media/coach-avatars/6")).andExpect(status().isNotFound());
    }

    @Test void checkInAndHandOverMustBeSeparate() throws Exception {
        var staff = as("staff");
        var b = mock(BookingView.class);
        when(b.slot()).thenReturn(new Slot(Pages.today(),"08:00","09:00"));
        when(b.branchId()).thenReturn("1");
        when(bookings.checkIn(any(),eq(1L),eq(3L))).thenReturn(b);
        mvc.perform(post("/ops/bookings/3/check-in").with(staff).with(csrf()).param("branchId","1"))
            .andExpect(status().isSeeOther());
        verify(bookings,never()).startCourtUse(any(),anyLong(),anyLong());
        mvc.perform(post("/ops/bookings/3/start-use").with(staff).with(csrf()).param("branchId","2"))
            .andExpect(status().isForbidden());
        verify(bookings,never()).startCourtUse(any(),anyLong(),anyLong());
        mvc.perform(post("/ops/bookings/3/check-out").with(staff).param("branchId","1"))
            .andExpect(status().isForbidden());
        verify(bookings,never()).checkOut(any(),anyLong(),anyLong());
    }


    @Test void providerResultDoesNotUseTheLastOpenTab() throws Exception {
        var customer = as("customer");
        when(online.acceptCallback(eq("vnpay"),any())).thenReturn(
            vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService.CallbackResult.INVALID_SIGNATURE,
            vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService.CallbackResult.APPLIED);
        mvc.perform(get("/payment/result?vnp_TxnRef=HSF41&vnp_SecureHash=bad").with(customer))
            .andExpect(status().isOk()).andExpect(model().attributeDoesNotExist("state"));
        verifyNoInteractions(payments);
        var state = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentStatusView("41","open","collected",null,null,null,null);
        when(payments.returnedStatus(any(),eq("vnpay"),eq("HSF41"))).thenReturn(Optional.of(state));
        mvc.perform(get("/payment/result?vnp_TxnRef=HSF41&vnp_SecureHash=test").sessionAttr("paymentOrder",42L).with(customer))
            .andExpect(status().isOk()).andExpect(model().attribute("paymentOrder","41"));
        mvc.perform(get("/payment/result?apptransid=260101_ZP09&orderId=42").with(customer))
            .andExpect(status().isOk()).andExpect(model().attributeDoesNotExist("state"));
        verify(payments).returnedStatus(any(),eq("zalopay"),eq("260101_ZP09"));
    }

    @Test void tournamentKeepsPrecisionAndShowsTheCustomersOwnCode() throws Exception {
        var customer = as("customer");
        var open = new vn.edu.hsf302.pickleball.dto.tournament.TournamentView("1","1","registration_open",1,null,null,null,List.of());
        when(tournaments.readPublished(any(),anyLong())).thenReturn(open);
        when(registration.readOwnRegistration(any(),anyLong())).thenReturn(Optional.empty());
        mvc.perform(get("/tournaments/1").with(customer)).andExpect(status().isOk())
            .andExpect(content().string(containsString("Mã tài khoản của bạn · 1")))
            .andExpect(content().string(containsString("name=\"partnerPhone\"")));
        mvc.perform(post("/tournaments/1/teams").with(customer).with(csrf()).param("partnerPhone","09012a1234"))
                .andExpect(status().isUnprocessableEntity());
        verify(registration,never()).registerTeam(any(),anyLong(),any());
        mvc.perform(post("/tournaments/1/teams").with(customer).with(csrf()).param("partnerPhone","0901234568"))
                .andExpect(status().isSeeOther());
        verify(registration).registerTeam(any(),eq(1L),argThat(team -> "0901234568".equals(team.partnerPhone())));
        when(registration.readOwnRegistration(any(),anyLong())).thenReturn(Optional.of(
                new vn.edu.hsf302.pickleball.dto.tournament.TeamRegistrationView(2,"confirmed")));
        mvc.perform(get("/tournaments/1").with(customer)).andExpect(status().isOk())
                .andExpect(content().string(containsString("Đội 2")))
                .andExpect(content().string(not(containsString("name=\"partnerPhone\""))));
        var admin = as("admin");
        Instant start = Instant.parse("2026-01-01T01:01:07.123Z");
        var closed = new vn.edu.hsf302.pickleball.dto.tournament.TournamentView("2","1","registration_closed",1,start,start.plusSeconds(3600),null,List.of());
        when(tournaments.listManaged(any(),anyLong(),any())).thenReturn(new PageView<>(List.of(open,closed),0,50,2));
        mvc.perform(get("/admin/tournaments").with(admin)).andExpect(status().isOk())
            .andExpect(content().string(containsString("2026-01-01T08:01:07.123")));
        mvc.perform(post("/admin/tournaments").with(admin).with(csrf()).param("eventId","2").param("branchId","1")
            .param("registrationStart","2026-01-01T08:01:07.123").param("registrationEnd","2026-01-01T09:01:07.123")
            .param("maxTeams","1")).andExpect(status().isSeeOther());
        verify(tournaments).saveTournament(any(),eq(1L),eq(2L),argThat(t -> t.registrationStart().equals(start)));
    }

    @Test void chainReportRequiresExplicitChoice() throws Exception {
        var admin = as("admin");
        var session = new org.springframework.mock.web.MockHttpSession();
        when(config.branches(any())).thenReturn(new PageView<>(List.of(
                new BranchView("1","A","active",List.of(),"TP HCM"),
                new BranchView("2","B","active",List.of(),"Đà Nẵng")),0,50,2));
        when(reports.readReport(any(),any(),any(),any(),any(),any()))
                .thenReturn(new vn.edu.hsf302.pickleball.service.report.Reports.ReportView(List.of(),List.of()));
        mvc.perform(get("/admin/reports?branchId=2").session(session).with(admin)).andExpect(status().isOk());
        mvc.perform(get("/admin/reports").session(session).with(admin)).andExpect(status().isOk())
                .andExpect(model().attribute("branchId",2L));
        mvc.perform(get("/admin/reports").param("branchId","").session(session).with(admin)).andExpect(status().isOk());
        verify(reports,times(2)).readReport(any(),eq(2L),any(),any(),any(),any());
        verify(reports).readReport(any(),isNull(),any(),any(),any(),any());
    }
}
