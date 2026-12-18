import { adminDestination } from './utils/adminNavigation';
import { AdminPayroll } from './pages/CoachIncome';
import { CoachPortalPage } from './pages/CoachPortalPage';
import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { BranchScope } from './context/BranchScope';
import { FoundationSession } from './context/FoundationSession';
import { tv2DemoLoginPath, useAccountSession } from './context/foundationSessionContext';
import { AppShell } from './components/layout/AppShell';
import { ErrorStateScreen, SkeletonPageBlock } from './components/ui/Overlays';
import type { UserRole } from './types/domain';
import { isBookingEntry } from './utils/bookingSelection';

const StyleGuidePage = lazy(() =>
    import('./pages/StyleGuidePage').then((m) => ({ default: m.StyleGuidePage }))
);
const HomePage = lazy(() =>
    import('./pages/PublicPages').then((m) => ({ default: m.HomePage }))
);
const DemoAvailabilityPage = lazy(() =>
    import('./pages/PublicPages').then((m) => ({ default: m.AvailabilityPage }))
);
const AvailabilityPage = lazy(() =>
    import('./pages/tv2/Operations').then((m) => ({ default: m.AvailabilityPage }))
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
const NewBookingWizardPage = lazy(() =>
  import('./pages/tv3/Bookings').then((m) => ({ default: m.NewBookingPage }))
);
const CustomerBookingsPage = lazy(() =>
  import('./pages/tv3/Bookings').then((m) => ({ default: m.CustomerBookingsPage }))
);
const RecurringBookingNewPage = lazy(() =>
  import('./pages/tv3/Recurring').then((m) => ({ default: m.RecurringBookingNewPage }))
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
    import('./pages/tv2/Schedule').then((m) => ({ default: m.OpsSchedulePage }))
);
const OpsMaintenancePage = lazy(() =>
    import('./pages/tv2/Operations').then((m) => ({ default: m.OpsMaintenancePage }))
);
const OnlinePaymentPage = lazy(() =>
    import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.OnlinePaymentPage }))
);
const PaymentResultPage = lazy(() =>
    import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.PaymentResultPage }))
);
const OnsiteCollectionPage = lazy(() =>
    import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.OnsiteCollectionPage }))
);
const AdminRefundsPage = lazy(() =>
    import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.AdminRefundsPage }))
);
const StaffRefundsPage = lazy(() =>
    import('./pages/FinanceAndLoyaltyPages').then((m) => ({ default: m.StaffRefundsPage }))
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
const ManageTournamentLifecyclePage = lazy(() =>
    import('./pages/TournamentLifecyclePages').then((m) => ({ default: m.ManageTournamentLifecyclePage }))
);
const TournamentsListPage = lazy(() =>
    import('./pages/TournamentCoachReportPages').then((m) => ({ default: m.TournamentsListPage }))
);
const ManageTournamentsPage = lazy(() =>
    import('./pages/TournamentCoachReportPages').then((m) => ({ default: m.ManageTournamentsPage }))
);
const AdminCoachesPage = lazy(() =>
    import('./pages/LiveCoachesPage').then((m) => ({ default: m.LiveCoachesPage }))
);
const OpsDashboardPage = lazy(() =>
    import('./pages/OpsDashboardPage').then((m) => ({ default: m.OpsDashboardPage }))
);
const ReportsPage = lazy(() =>
    import('./pages/LiveReportsPage').then((m) => ({ default: m.ReportsPage }))
);

function BranchPage({ children }: { children: React.ReactElement }) {
  const session = useAccountSession();
  const { pathname, search } = useLocation();
  if (session?.account?.role === 'admin') {
    return <Navigate replace to={pathname.replace('/ops/', '/admin/') + search} />;
  }
  return children;
}

const RequireRole: React.FC<{ allow: UserRole[]; children: React.ReactElement }> = ({ allow, children }) => {
  const { pathname, search } = useLocation();
  const accountSession = useAccountSession();
  const account = accountSession?.account;
  const role: UserRole = account?.role === 'admin' ? 'Admin'
    : account?.role === 'staff' ? 'Staff'
    : account?.role === 'coach' ? 'Coach' : account?.role === 'customer' ? 'Customer' : 'Guest';

  if (accountSession?.loading) {
    return (
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8">
          <SkeletonPageBlock />
        </div>
    );
  }
  if (role === 'Guest') {
    return <Navigate to="/login" replace
      state={isBookingEntry(pathname) ? { bookingReturnTo: pathname + search } : undefined} />;
  }
  if (!allow.includes(role)) {
    return (
        <ErrorStateScreen
            code="403"
            onRetryOrBack={() =>
                window.location.assign(role === 'Coach' ? '/coach' : role === 'Admin' || role === 'Staff' ? '/ops/dashboard' : '/')
            }
        />
    );
  }
  return children;
};

function Workspace({ children }: { children: React.ReactNode }) {
  const session = useAccountSession();
  const { pathname, search } = useLocation();
  if (session?.loading) return <SkeletonPageBlock />;
  const destination = adminDestination(session?.account?.role, pathname, search);
  if (destination) return <Navigate to={destination} replace />;
  return <AppShell>{children}</AppShell>;
}

export const App: React.FC = () => {
  return (
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <FoundationSession>
          <AppProvider>
            <BranchScope>
            <Workspace>
              <Suspense
                  fallback={
                    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8">
                      <SkeletonPageBlock />
                    </div>
                  }
              >
                <Routes>
                  <Route path="/coach/*" element={<RequireRole allow={['Coach']}><CoachPortalPage /></RequireRole>} />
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
                  <Route path="/admin/profile" element={<RequireRole allow={['Admin']}><ProfilePage /></RequireRole>} />
                  <Route path="/ops/bookings/recurring-preview" element={<RequireRole allow={['Admin', 'Staff']}><RecurringBookingNewPage /></RequireRole>} />
                  <Route path="/profile" element={<RequireRole allow={['Customer', 'Staff']}><ProfilePage /></RequireRole>} />

                  {/* TV1 Accounts & Orders (Mượn / Trả vợt & Dịch vụ) */}
                  <Route
                      path="/admin/accounts"
                      element={<RequireRole allow={['Admin']}><AdminAccountsPage /></RequireRole>}
                  />
                  <Route
                      path="/orders"
                      element={<RequireRole allow={['Customer', 'Staff']}><OrderListPage opsMode={false} /></RequireRole>}
                  >
                    <Route path=":id" element={null} />
                  </Route>
                  <Route
                      path="/ops/orders"
                      element={<RequireRole allow={['Staff', 'Admin']}><OrderListPage opsMode /></RequireRole>}
                  >
                    <Route path=":id" element={null} />
                  </Route>

                  {/* TV3 Bookings & Recurring (Chi tiết mở dạng Popup trên danh sách) */}
                  <Route
                      path="/bookings/new"
                      element={<RequireRole allow={['Customer', 'Staff']}><NewBookingWizardPage /></RequireRole>}
                  />
                  <Route
                      path="/bookings"
                      element={<RequireRole allow={['Customer', 'Staff']}><CustomerBookingsPage mode="bookings" /></RequireRole>}
                  >
                    <Route path=":id" element={null} />
                  </Route>
                  <Route
                      path="/recurring/new"
                      element={<RequireRole allow={['Customer', 'Staff']}><RecurringBookingNewPage /></RequireRole>}
                  />
                  <Route
                      path="/recurring/:id"
                      element={<RequireRole allow={['Customer', 'Staff']}><CustomerBookingsPage mode="recurring" /></RequireRole>}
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
                      element={<RequireRole allow={['Staff', 'Admin']}><AdminServicesPage /></RequireRole>}
                  />
                  <Route
                      path="/ops/schedule"
                      element={<RequireRole allow={['Staff', 'Admin']}><OpsSchedulePage /></RequireRole>}
                  />
                  <Route
                      path="/ops/maintenance"
                      element={<RequireRole allow={['Staff', 'Admin']}><OpsMaintenancePage /></RequireRole>}
                  />
                  <Route path="/ops/service-offerings" element={<Navigate to="/ops/orders" replace />} />

                  {/* TV4 Payments, Collections, Refunds, Loyalty & Vouchers */}
                  <Route path="/payment/result" element={<PaymentResultPage />} />
                  <Route
                      path="/orders/:id/payment"
                      element={<RequireRole allow={['Customer']}><OnlinePaymentPage /></RequireRole>}
                  />
                  <Route
                      path="/ops/orders/:id/collections"
                      element={<RequireRole allow={['Staff', 'Admin']}><OnsiteCollectionPage /></RequireRole>}
                  />
                  <Route
                      path="/admin/refunds"
                      element={<RequireRole allow={['Admin']}><AdminRefundsPage /></RequireRole>}
                  />
                  <Route
                      path="/ops/refunds"
                      element={<RequireRole allow={['Staff']}><StaffRefundsPage /></RequireRole>}
                  />
                  <Route
                      path="/loyalty"
                      element={<RequireRole allow={['Customer']}><CustomerLoyaltyPage /></RequireRole>}
                  />
                  <Route
                      path="/admin/voucher-offers"
                      element={<RequireRole allow={['Admin']}><AdminVoucherOffersPage /></RequireRole>}
                  />

                  {/* TV5 Tournaments, Coaches, Dashboard & Reports */}
                  <Route path="/tournaments" element={<PublishedTournamentListPage />}>
                    <Route path=":id" element={null} />
                  </Route>
                  <Route
                      path="/admin/tournaments"
                      element={<RequireRole allow={['Admin']}><ManageTournamentLifecyclePage adminMode /></RequireRole>}
                  />
                  <Route
                      path="/ops/tournaments"
                      element={<RequireRole allow={['Staff', 'Admin']}><BranchPage><ManageTournamentLifecyclePage /></BranchPage></RequireRole>}
                  />
                  {import.meta.env.DEV && (
                      <>
                        <Route path="/demo/tournaments" element={<TournamentsListPage />}>
                          <Route path=":id" element={null} />
                        </Route>
                        <Route path="/demo/admin/tournaments" element={<ManageTournamentsPage adminMode />} />
                        <Route path="/demo/ops/tournaments" element={<ManageTournamentsPage />} />
                      </>
                  )}
                  <Route
                      path="/admin/coach-payroll" element={<RequireRole allow={['Admin']}><AdminPayroll /></RequireRole>} />
                    <Route path="/admin/coaches"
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
                      element={<RequireRole allow={['Staff', 'Admin']}><BranchPage><ReportsPage /></BranchPage></RequireRole>}
                  />

                  {/* 404 Catch-all */}
                  <Route
                      path="*"
                      element={<ErrorStateScreen code="404" onRetryOrBack={() => window.location.assign('/')} />}
                  />
                </Routes>
              </Suspense>
            </Workspace>
            </BranchScope>
          </AppProvider>
        </FoundationSession>
      </BrowserRouter>
  );
};

export default App;
