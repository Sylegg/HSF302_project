import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { FoundationSession } from './context/FoundationSession';
import { tv2DemoLoginPath } from './context/foundationSessionContext';
import { AppShell } from './components/layout/AppShell';
import { ErrorStateScreen, SkeletonPageBlock } from './components/ui/Overlays';

const StyleGuidePage = lazy(() =>
  import('./pages/StyleGuidePage').then((m) => ({ default: m.StyleGuidePage }))
);
const HomePage = lazy(() =>
  import('./pages/PublicPages').then((m) => ({ default: m.HomePage }))
);
const AvailabilityPage = lazy(() =>
  import('./pages/tv2/Operations').then((m) => ({ default: m.AvailabilityPage }))
);
const DemoAvailabilityPage = lazy(() =>
  import('./pages/PublicPages').then((m) => ({ default: m.AvailabilityPage }))
);
const RulesPage = lazy(() =>
  import('./pages/PublicPages').then((m) => ({ default: m.RulesPage }))
);
const LoginPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.LoginPage }))
);
const Tv2DemoLoginPage = import.meta.env.DEV
  ? lazy(() => import('./pages/tv2/DemoLoginPage'))
  : null;
const RegisterPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage }))
);
const VerifyOtpPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.VerifyOtpPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage }))
);
const AdminAccountsPage = lazy(() =>
  import('./pages/AccountAndOrderPages').then((m) => ({ default: m.AdminAccountsPage }))
);
const OrderListPage = lazy(() =>
  import('./pages/AccountAndOrderPages').then((m) => ({ default: m.OrderListPage }))
);
const OrderDetailPage = lazy(() =>
  import('./pages/AccountAndOrderPages').then((m) => ({ default: m.OrderDetailPage }))
);
const NewBookingWizardPage = lazy(() =>
  import('./pages/BookingPages').then((m) => ({ default: m.NewBookingWizardPage }))
);
const CustomerBookingsPage = lazy(() =>
  import('./pages/BookingPages').then((m) => ({ default: m.CustomerBookingsPage }))
);
const BookingDetailPage = lazy(() =>
  import('./pages/BookingPages').then((m) => ({ default: m.BookingDetailPage }))
);
const RecurringBookingNewPage = lazy(() =>
  import('./pages/BookingPages').then((m) => ({ default: m.RecurringBookingNewPage }))
);
const RecurringSeriesDetailPage = lazy(() =>
  import('./pages/BookingPages').then((m) => ({ default: m.RecurringSeriesDetailPage }))
);
const OpsBookingsPage = lazy(() =>
  import('./pages/BookingPages').then((m) => ({ default: m.OpsBookingsPage }))
);
const AdminBranchesPage = lazy(() =>
  import('./pages/tv2/Admin').then((m) => ({ default: m.AdminBranchesPage }))
);
const AdminCourtsPage = lazy(() =>
  import('./pages/tv2/Admin').then((m) => ({ default: m.AdminCourtsPage }))
);
const AdminPricesPage = lazy(() =>
  import('./pages/tv2/Admin').then((m) => ({ default: m.AdminPricesPage }))
);
const AdminServicesPage = lazy(() =>
  import('./pages/tv2/Admin').then((m) => ({ default: m.AdminServicesPage }))
);
const OpsSchedulePage = lazy(() =>
  import('./pages/AdminConfigAndSchedulePages').then((m) => ({ default: m.OpsSchedulePage }))
);
const OpsMaintenancePage = lazy(() =>
  import('./pages/tv2/Operations').then((m) => ({ default: m.OpsMaintenancePage }))
);
const OpsOfferingsPage = lazy(() =>
  import('./pages/tv2/Operations').then((m) => ({ default: m.OpsOfferingsPage }))
);
const OnlinePaymentPage = lazy(() =>
  import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.OnlinePaymentPage }))
);
const OnsiteCollectionPage = lazy(() =>
  import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.OnsiteCollectionPage }))
);
const AdminReconciliationPage = lazy(() =>
  import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.AdminReconciliationPage }))
);
const AdminRefundsPage = lazy(() =>
  import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.AdminRefundsPage }))
);
const CustomerLoyaltyPage = lazy(() =>
  import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.CustomerLoyaltyPage }))
);
const AdminVoucherOffersPage = lazy(() =>
  import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.AdminVoucherOffersPage }))
);
const PublishedTournamentListPage = lazy(() =>
  import('./pages/TournamentLifecyclePages').then(m => ({ default: m.PublishedTournamentListPage }))
);
const PublishedTournamentDetailPage = lazy(() =>
  import('./pages/TournamentLifecyclePages').then(m => ({ default: m.PublishedTournamentDetailPage }))
);
const ManageTournamentLifecyclePage = lazy(() =>
  import('./pages/TournamentLifecyclePages').then(m => ({ default: m.ManageTournamentLifecyclePage }))
);
const TournamentsListPage = lazy(() =>
  import('./pages/TournamentCoachReportPages').then((m) => ({ default: m.TournamentsListPage }))
);
const TournamentDetailPage = lazy(() =>
  import('./pages/TournamentCoachReportPages').then((m) => ({ default: m.TournamentDetailPage }))
);
const ManageTournamentsPage = lazy(() =>
  import('./pages/TournamentCoachReportPages').then((m) => ({ default: m.ManageTournamentsPage }))
);
const AdminCoachesPage = lazy(() =>
  import('./pages/TournamentCoachReportPages').then((m) => ({ default: m.AdminCoachesPage }))
);
const OpsDashboardPage = lazy(() =>
  import('./pages/TournamentCoachReportPages').then((m) => ({ default: m.OpsDashboardPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/TournamentCoachReportPages').then((m) => ({ default: m.ReportsPage }))
);

export const App: React.FC = () => {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <FoundationSession>
      <AppProvider>
        <AppShell>
          <Suspense
            fallback={
              <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8">
                <SkeletonPageBlock />
              </div>
            }
          >
            <Routes>
              {/* Prompt 0: Design System & Style Guide */}
              <Route path="/style-guide" element={<StyleGuidePage />} />

              {/* TV2 Public: Home, Availability & Quote, Rules */}
              <Route path="/" element={<HomePage />} />
              <Route path="/demo/availability" element={<DemoAvailabilityPage />} />
              <Route path="/availability" element={<AvailabilityPage />} />
              <Route path="/rules" element={<RulesPage />} />
              {Tv2DemoLoginPage && <Route path={tv2DemoLoginPath} element={<Tv2DemoLoginPage />} />}

              {/* TV1 Auth */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/register/verify" element={<VerifyOtpPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* TV1 Accounts & Orders */}
              <Route path="/admin/accounts" element={<AdminAccountsPage />} />
              <Route path="/orders" element={<OrderListPage opsMode={false} />} />
              <Route path="/ops/orders" element={<OrderListPage opsMode />} />
              <Route path="/orders/:id" element={<OrderDetailPage />} />

              {/* TV3 Bookings & Recurring */}
              <Route path="/bookings/new" element={<NewBookingWizardPage />} />
              <Route path="/bookings" element={<CustomerBookingsPage />} />
              <Route path="/bookings/:id" element={<BookingDetailPage />} />
              <Route path="/recurring/new" element={<RecurringBookingNewPage />} />
              <Route path="/recurring/:id" element={<RecurringSeriesDetailPage />} />
              <Route path="/ops/bookings" element={<OpsBookingsPage />} />

              {/* TV2 Admin Config & Ops Schedule / Maintenance */}
              <Route path="/admin/branches" element={<AdminBranchesPage />} />
              <Route path="/admin/courts" element={<AdminCourtsPage />} />
              <Route path="/admin/court-types" element={<Navigate to="/admin/courts" replace />} />
              <Route path="/admin/prices" element={<AdminPricesPage />} />
              <Route path="/admin/services" element={<AdminServicesPage />} />
              <Route path="/ops/schedule" element={<OpsSchedulePage />} />
              <Route path="/ops/maintenance" element={<OpsMaintenancePage />} />
              <Route path="/ops/service-offerings" element={<OpsOfferingsPage />} />

              {/* TV4 Payments, Collections, Reconciliation, Refunds, Loyalty & Vouchers */}
              <Route path="/orders/:id/payment" element={<OnlinePaymentPage />} />
              <Route path="/ops/orders/:id/collections" element={<OnsiteCollectionPage />} />
              <Route path="/admin/reconciliation" element={<AdminReconciliationPage />} />
              <Route path="/admin/refunds" element={<AdminRefundsPage />} />
              <Route path="/loyalty" element={<CustomerLoyaltyPage />} />
              <Route path="/admin/voucher-offers" element={<AdminVoucherOffersPage />} />

              {/* TV5 Tournaments, Coaches, Dashboard & Reports */}
              <Route path="/tournaments" element={<PublishedTournamentListPage />} />
              <Route path="/tournaments/:id" element={<PublishedTournamentDetailPage />} />
              <Route path="/admin/tournaments" element={<ManageTournamentLifecyclePage adminMode />} />
              <Route path="/ops/tournaments" element={<ManageTournamentLifecyclePage />} />
              {import.meta.env.DEV && <>
                <Route path="/demo/tournaments" element={<TournamentsListPage />} />
                <Route path="/demo/tournaments/:id" element={<TournamentDetailPage />} />
                <Route path="/demo/admin/tournaments" element={<ManageTournamentsPage adminMode />} />
                <Route path="/demo/ops/tournaments" element={<ManageTournamentsPage />} />
              </>}
              <Route path="/admin/coaches" element={<AdminCoachesPage />} />
              <Route path="/ops/dashboard" element={<OpsDashboardPage />} />
              <Route path="/admin/reports" element={<ReportsPage />} />
              <Route path="/ops/reports" element={<Navigate to="/admin/reports" replace />} />

              {/* 404 Catch-all */}
              <Route
                path="*"
                element={<ErrorStateScreen code="404" onRetryOrBack={() => window.location.assign('/')} />}
              />
            </Routes>
          </Suspense>
        </AppShell>
      </AppProvider>
      </FoundationSession>
    </BrowserRouter>
  );
};

export default App;
