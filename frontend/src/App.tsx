import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { FoundationSession } from './context/FoundationSession';
import { tv2DemoLoginPath, useAccountSession } from './context/foundationSessionContext';
import { AppShell } from './components/layout/AppShell';
import { ErrorStateScreen, SkeletonPageBlock } from './components/ui/Overlays';
import type { UserRole } from './types/domain';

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
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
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
  import('./pages/tv3/Bookings').then((m) => ({ default: m.NewBookingPage }))
);
const CustomerBookingsPage = lazy(() =>
  import('./pages/tv3/Bookings').then((m) => ({ default: m.CustomerBookingsPage }))
);
const BookingDetailPage = lazy(() =>
  import('./pages/tv3/Bookings').then((m) => ({ default: m.BookingDetailPage }))
);
const RecurringBookingNewPage = lazy(() =>
  import('./pages/tv3/Recurring').then((m) => ({ default: m.RecurringBookingNewPage }))
);
const RecurringSeriesDetailPage = lazy(() =>
  import('./pages/tv3/Recurring').then((m) => ({ default: m.RecurringSeriesDetailPage }))
);
const OpsBookingsPage = lazy(() =>
  import('./pages/tv3/OpsBookings').then((m) => ({ default: m.OpsBookingsPage }))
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
    import('./pages/TournamentLifecyclePages').then((m) => ({ default: m.PublishedTournamentListPage }))
);
const PublishedTournamentDetailPage = lazy(() =>
    import('./pages/TournamentLifecyclePages').then((m) => ({ default: m.PublishedTournamentDetailPage }))
);
const ManageTournamentLifecyclePage = lazy(() =>
    import('./pages/TournamentLifecyclePages').then((m) => ({ default: m.ManageTournamentLifecyclePage }))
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

const RequireRole: React.FC<{ allow: UserRole[]; children: React.ReactElement }> = ({ allow, children }) => {
  const accountSession = useAccountSession();
  const account = accountSession?.account;
  const role: UserRole = account?.role === 'admin' ? 'Admin'
    : account?.role === 'staff' ? 'Staff'
    : account?.role === 'customer' ? 'Customer' : 'Guest';

  if (accountSession?.loading) {
    return (
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8">
          <SkeletonPageBlock />
        </div>
    );
  }
  if (role === 'Guest') {
    return <Navigate to="/login" replace />;
  }
  if (!allow.includes(role)) {
    return (
        <ErrorStateScreen
            code="403"
            onRetryOrBack={() =>
                window.location.assign(role === 'Admin' || role === 'Staff' ? '/ops/dashboard' : '/')
            }
        />
    );
  }
  return children;
};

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
                  <Route path="/profile" element={<RequireRole allow={['Customer', 'Staff', 'Admin']}><ProfilePage /></RequireRole>} />

                  {/* TV1 Accounts & Orders (Mượn / Trả vợt & Dịch vụ) */}
                  <Route
                      path="/admin/accounts"
                      element={<RequireRole allow={['Admin']}><AdminAccountsPage /></RequireRole>}
                  />
                  <Route
                      path="/orders"
                      element={<RequireRole allow={['Customer', 'Staff', 'Admin']}><OrderListPage opsMode={false} /></RequireRole>}
                  />
                  <Route
                      path="/ops/orders"
                      element={<RequireRole allow={['Staff', 'Admin']}><OrderListPage opsMode /></RequireRole>}
                  />
                  <Route
                      path="/orders/:id"
                      element={<RequireRole allow={['Customer', 'Staff', 'Admin']}><OrderDetailPage /></RequireRole>}
                  />
                  <Route
                      path="/ops/orders/:id"
                      element={<RequireRole allow={['Staff', 'Admin']}><OrderDetailPage /></RequireRole>}
                  />

                  {/* TV3 Bookings & Recurring */}
                  <Route
                      path="/bookings/new"
                      element={<RequireRole allow={['Customer', 'Staff', 'Admin']}><NewBookingWizardPage /></RequireRole>}
                  />
                  <Route
                      path="/bookings"
                      element={<RequireRole allow={['Customer', 'Staff', 'Admin']}><CustomerBookingsPage /></RequireRole>}
                  />
                  <Route
                      path="/bookings/:id"
                      element={<RequireRole allow={['Customer', 'Staff', 'Admin']}><BookingDetailPage /></RequireRole>}
                  />
                  <Route
                      path="/recurring/new"
                      element={<RequireRole allow={['Customer', 'Staff', 'Admin']}><RecurringBookingNewPage /></RequireRole>}
                  />
                  <Route
                      path="/recurring/:id"
                      element={<RequireRole allow={['Customer', 'Staff', 'Admin']}><RecurringSeriesDetailPage /></RequireRole>}
                  />
                  <Route
                      path="/ops/bookings"
                      element={<RequireRole allow={['Staff', 'Admin']}><OpsBookingsPage /></RequireRole>}
                  />

                  {/* TV2 Admin Config & Ops Schedule / Maintenance */}
                  <Route
                      path="/admin/branches"
                      element={<RequireRole allow={['Admin']}><AdminBranchesPage /></RequireRole>}
                  />
                  <Route
                      path="/admin/courts"
                      element={<RequireRole allow={['Admin']}><AdminCourtsPage /></RequireRole>}
                  />
                  <Route path="/admin/court-types" element={<Navigate to="/admin/courts" replace />} />
                  <Route
                      path="/admin/prices"
                      element={<RequireRole allow={['Admin']}><AdminPricesPage /></RequireRole>}
                  />
                  <Route
                      path="/admin/services"
                      element={<RequireRole allow={['Admin']}><AdminServicesPage /></RequireRole>}
                  />
                  <Route
                      path="/ops/schedule"
                      element={<RequireRole allow={['Staff', 'Admin']}><OpsSchedulePage /></RequireRole>}
                  />
                  <Route
                      path="/ops/maintenance"
                      element={<RequireRole allow={['Staff', 'Admin']}><OpsMaintenancePage /></RequireRole>}
                  />
                  <Route
                      path="/ops/service-offerings"
                      element={<RequireRole allow={['Staff', 'Admin']}><OpsOfferingsPage /></RequireRole>}
                  />

                  {/* TV4 Payments, Collections, Reconciliation, Refunds, Loyalty & Vouchers */}
                  <Route
                      path="/orders/:id/payment"
                      element={<RequireRole allow={['Customer', 'Staff', 'Admin']}><OnlinePaymentPage /></RequireRole>}
                  />
                  <Route
                      path="/ops/orders/:id/collections"
                      element={<RequireRole allow={['Staff', 'Admin']}><OnsiteCollectionPage /></RequireRole>}
                  />
                  <Route
                      path="/admin/reconciliation"
                      element={<RequireRole allow={['Admin']}><AdminReconciliationPage /></RequireRole>}
                  />
                  <Route
                      path="/admin/refunds"
                      element={<RequireRole allow={['Admin']}><AdminRefundsPage /></RequireRole>}
                  />
                  <Route
                      path="/loyalty"
                      element={<RequireRole allow={['Customer', 'Staff', 'Admin']}><CustomerLoyaltyPage /></RequireRole>}
                  />
                  <Route
                      path="/admin/voucher-offers"
                      element={<RequireRole allow={['Admin']}><AdminVoucherOffersPage /></RequireRole>}
                  />

                  {/* TV5 Tournaments, Coaches, Dashboard & Reports */}
                  <Route path="/tournaments" element={<PublishedTournamentListPage />} />
                  <Route path="/tournaments/:id" element={<PublishedTournamentDetailPage />} />
                  <Route
                      path="/admin/tournaments"
                      element={<RequireRole allow={['Admin']}><ManageTournamentLifecyclePage adminMode /></RequireRole>}
                  />
                  <Route
                      path="/ops/tournaments"
                      element={<RequireRole allow={['Staff', 'Admin']}><ManageTournamentLifecyclePage /></RequireRole>}
                  />
                  {import.meta.env.DEV && (
                      <>
                        <Route path="/demo/tournaments" element={<TournamentsListPage />} />
                        <Route path="/demo/tournaments/:id" element={<TournamentDetailPage />} />
                        <Route path="/demo/admin/tournaments" element={<ManageTournamentsPage adminMode />} />
                        <Route path="/demo/ops/tournaments" element={<ManageTournamentsPage />} />
                      </>
                  )}
                  <Route
                      path="/admin/coaches"
                      element={<RequireRole allow={['Admin']}><AdminCoachesPage /></RequireRole>}
                  />
                  <Route
                      path="/ops/coaches"
                      element={<RequireRole allow={['Staff', 'Admin']}><AdminCoachesPage /></RequireRole>}
                  />
                  <Route
                      path="/ops/dashboard"
                      element={<RequireRole allow={['Staff', 'Admin']}><OpsDashboardPage /></RequireRole>}
                  />
                  <Route
                      path="/admin/reports"
                      element={<RequireRole allow={['Admin']}><ReportsPage /></RequireRole>}
                  />
                  <Route
                      path="/ops/reports"
                      element={<RequireRole allow={['Staff', 'Admin']}><ReportsPage /></RequireRole>}
                  />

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