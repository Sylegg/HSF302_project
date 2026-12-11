import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAccountSession } from './foundationSessionContext';
import { repairTwoTeamBracket } from '../utils/tournamentBracket';
import {
  Booking,
  Branch,
  Coach,
  Court,
  CourtType,
  CustomerVoucher,
  LoyaltyTransaction,
  MaintenanceBlock,
  Order,
  PriceRule,
  ReconciliationRecord,
  RecurringSeries,
  RefundRequest,
  ServiceCatalogItem,
  SimPageState,
  Tournament,
  UserAccount,
  UserRole,
  VoucherOffer,
} from '../types/domain';
import {
  DailyReportRow,
  INITIAL_ACCOUNTS,
  INITIAL_BOOKINGS,
  INITIAL_BRANCHES,
  INITIAL_COACHES,
  INITIAL_COURTS,
  INITIAL_COURT_TYPES,
  INITIAL_CUSTOMER_VOUCHERS,
  INITIAL_DAILY_REPORTS,
  INITIAL_LOYALTY_HISTORY,
  INITIAL_MAINTENANCE,
  INITIAL_ORDERS,
  INITIAL_PRICE_RULES,
  INITIAL_RECONCILIATIONS,
  INITIAL_RECURRING_SERIES,
  INITIAL_REFUNDS,
  INITIAL_SERVICES,
  INITIAL_TOURNAMENTS,
  INITIAL_VOUCHER_OFFERS,
} from '../data/mockData';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

interface AppContextValue {
  role: UserRole;
  setRole: (r: UserRole) => void;
  logout: () => void;
  currentUser: (UserAccount & { source: 'backend' | 'mock' }) | null;
  staffAssignedBranchId: string;
  adminBranchFilter: string; // 'all' or branchId
  setAdminBranchFilter: (b: string) => void;
  effectiveBranchId: string; // concrete branchId for branch-scoped ops views
  simState: SimPageState;
  setSimState: (s: SimPageState) => void;

  branches: Branch[];
  setBranches: React.Dispatch<React.SetStateAction<Branch[]>>;
  courtTypes: CourtType[];
  setCourtTypes: React.Dispatch<React.SetStateAction<CourtType[]>>;
  courts: Court[];
  setCourts: React.Dispatch<React.SetStateAction<Court[]>>;
  priceRules: PriceRule[];
  setPriceRules: React.Dispatch<React.SetStateAction<PriceRule[]>>;
  services: ServiceCatalogItem[];
  setServices: React.Dispatch<React.SetStateAction<ServiceCatalogItem[]>>;
  coaches: Coach[];
  setCoaches: React.Dispatch<React.SetStateAction<Coach[]>>;
  accounts: UserAccount[];
  setAccounts: React.Dispatch<React.SetStateAction<UserAccount[]>>;
  bookings: Booking[];
  setBookings: React.Dispatch<React.SetStateAction<Booking[]>>;
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  maintenanceBlocks: MaintenanceBlock[];
  setMaintenanceBlocks: React.Dispatch<React.SetStateAction<MaintenanceBlock[]>>;
  recurringSeries: RecurringSeries[];
  setRecurringSeries: React.Dispatch<React.SetStateAction<RecurringSeries[]>>;
  reconciliations: ReconciliationRecord[];
  setReconciliations: React.Dispatch<React.SetStateAction<ReconciliationRecord[]>>;
  refunds: RefundRequest[];
  setRefunds: React.Dispatch<React.SetStateAction<RefundRequest[]>>;
  voucherOffers: VoucherOffer[];
  setVoucherOffers: React.Dispatch<React.SetStateAction<VoucherOffer[]>>;
  customerVouchers: CustomerVoucher[];
  setCustomerVouchers: React.Dispatch<React.SetStateAction<CustomerVoucher[]>>;
  loyaltyHistory: LoyaltyTransaction[];
  setLoyaltyHistory: React.Dispatch<React.SetStateAction<LoyaltyTransaction[]>>;
  tournaments: Tournament[];
  setTournaments: React.Dispatch<React.SetStateAction<Tournament[]>>;
  dailyReports: DailyReportRow[];

  toasts: ToastMessage[];
  addToast: (title: string, type?: ToastMessage['type'], description?: string) => void;
  removeToast: (id: string) => void;

  applyVoucherToOrder: (orderId: string, voucherCode: string | null) => void;
  redeemVoucherOffer: (offerId: string) => boolean;
}

const roleStorageKey = 'pickleball:signed-in-role:v1';
const tournamentCatalogKey ='pickleball:demo-tournament-catalog:v1';
type TournamentCatalogEntry = Omit<Tournament, 'teams' | 'matches'> & Partial<Pick<Tournament, 'teams' | 'matches'>>;

// Share demo tournament data between tabs.
function restoreTournamentCatalog(raw: string | null, current: Tournament[]): Tournament[] {
  if (!raw) return current;
  try {
    const catalog: TournamentCatalogEntry[] = JSON.parse(raw);
    if (!Array.isArray(catalog) || catalog.some(entry => !entry || typeof entry.id !== 'string')) {
      return current;
    }
    return catalog.map(entry => {
      const existing = current.find(tournament => tournament.id === entry.id);
      return repairTwoTeamBracket({
        ...entry,
        teams: entry.teams ?? existing?.teams ?? [],
        matches: entry.matches ?? existing?.matches ?? [],
      });
    });
  } catch {
    return current;
  }
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const accountSession = useAccountSession();
  const [role, setRoleState] = useState<UserRole>(() => {
    try {
      const stored = window.localStorage.getItem(roleStorageKey);
      if (stored === 'Customer' || stored === 'Staff' || stored === 'Admin') return stored;
    } catch {
      // Storage unavailable: start as guest.
    }
    return 'Guest';
  });

  useEffect(() => {
    if (!accountSession || accountSession.loading) return;
    const acct = accountSession.account;
    if (acct) {
      setRoleState(acct.role === 'admin' ? 'Admin' : acct.role === 'staff' ? 'Staff' : 'Customer');
    } else {
      setRoleState('Guest');
    }
  }, [accountSession?.account, accountSession?.loading]);

  const backendRole = accountSession?.account?.role;
  useEffect(() => {
    if (!backendRole) return;
    const next: UserRole = backendRole === 'admin' ? 'Admin' : backendRole === 'staff' ? 'Staff' : 'Customer';
    setRoleState(next);
  }, [backendRole]);

  useEffect(() => {
    try {
      if (role === 'Guest') window.localStorage.removeItem(roleStorageKey);
      else window.localStorage.setItem(roleStorageKey, role);
    } catch {
      // Keep the current tab usable when storage is unavailable.
    }
  }, [role]);
  const [adminBranchFilter, setAdminBranchFilter] = useState<string>('b-q1');
  const [simState, setSimState] = useState<SimPageState>('normal');

  const [branches, setBranches] = useState<Branch[]>(INITIAL_BRANCHES);
  const [courtTypes, setCourtTypes] = useState<CourtType[]>(INITIAL_COURT_TYPES);
  const [courts, setCourts] = useState<Court[]>(INITIAL_COURTS);
  const [priceRules, setPriceRules] = useState<PriceRule[]>(INITIAL_PRICE_RULES);
  const [services, setServices] = useState<ServiceCatalogItem[]>(INITIAL_SERVICES);
  const [coaches, setCoaches] = useState<Coach[]>(INITIAL_COACHES);
  const [accounts, setAccounts] = useState<UserAccount[]>(INITIAL_ACCOUNTS);
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [maintenanceBlocks, setMaintenanceBlocks] = useState<MaintenanceBlock[]>(INITIAL_MAINTENANCE);
  const [recurringSeries, setRecurringSeries] = useState<RecurringSeries[]>(INITIAL_RECURRING_SERIES);
  const [reconciliations, setReconciliations] = useState<ReconciliationRecord[]>(INITIAL_RECONCILIATIONS);
  const [refunds, setRefunds] = useState<RefundRequest[]>(INITIAL_REFUNDS);
  const [voucherOffers, setVoucherOffers] = useState<VoucherOffer[]>(INITIAL_VOUCHER_OFFERS);
  const [customerVouchers, setCustomerVouchers] = useState<CustomerVoucher[]>(INITIAL_CUSTOMER_VOUCHERS);
  const [loyaltyHistory, setLoyaltyHistory] = useState<LoyaltyTransaction[]>(INITIAL_LOYALTY_HISTORY);
  const [tournaments, setTournaments] = useState<Tournament[]>(() => {
    try {
      return restoreTournamentCatalog(window.localStorage.getItem(tournamentCatalogKey), INITIAL_TOURNAMENTS);
    } catch {
      return INITIAL_TOURNAMENTS;
    }
  });

  useEffect(() => {
    try {
      const serialized = JSON.stringify(tournaments);
      if (window.localStorage.getItem(tournamentCatalogKey) !== serialized) {
        window.localStorage.setItem(tournamentCatalogKey, serialized);
      }
    } catch {
      // Keep the current tab usable when storage is unavailable.
    }
  }, [tournaments]);

  useEffect(() => {
    const syncCatalog = (event: StorageEvent) => {
      if (event.key === tournamentCatalogKey && event.newValue) {
        setTournaments(current => restoreTournamentCatalog(event.newValue, current));
      }
    };
    window.addEventListener('storage', syncCatalog);
    return () => window.removeEventListener('storage', syncCatalog);
  }, []);
  const [dailyReports] = useState<DailyReportRow[]>(INITIAL_DAILY_REPORTS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const staffAssignedBranchId = 'b-q1'; // Phan Thanh Tùng — Quận 1

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (title: string, type: ToastMessage['type'] = 'success', description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, type, description }]);
      window.setTimeout(() => {
        removeToast(id);
      }, 4200);
    },
    [removeToast]
  );

  const setRole = useCallback((nextRole: UserRole) => {
    setRoleState(nextRole);
    setSimState('normal');
  }, []);

  const logout = useCallback(() => {
    setRoleState('Guest');
    setSimState('normal');
  }, []);

  const currentUser = useMemo(() => {
    if (accountSession?.loading) return null;
    const account = accountSession?.account;
    if (account) {
      const backendRole: Exclude<UserRole, 'Guest'> = account.role === 'admin' ? 'Admin'
        : account.role === 'staff' ? 'Staff' : 'Customer';
      const name = account.displayName?.trim() || account.email?.trim() || account.phone?.trim() || '';
      return {
        id: account.accountId,
        name,
        phone: account.phone,
        email: account.email,
        role: backendRole,
        branchId: account.branchId ?? account.staffBranchId,
        status: 'active' as const,
        createdAt: '',
        loyaltyPoints: 0,
        totalBookings: 0,
        recentLogins: [],
        source: 'backend' as const,
      };
    }
    if (role === 'Guest') return null;
    const mockUser = role === 'Customer'
      ? accounts.find((a) => a.id === 'u-cust-1')
      : role === 'Staff'
        ? accounts.find((a) => a.id === 'u-staff-q1')
        : accounts.find((a) => a.id === 'u-admin');
    return mockUser ? { ...mockUser, source: 'mock' as const } : null;
  }, [accountSession?.account, accountSession?.loading, role, accounts]);

  const effectiveBranchId = useMemo(() => {
    if (role === 'Staff') return staffAssignedBranchId;
    if (adminBranchFilter === 'all') return 'b-q1';
    return adminBranchFilter;
  }, [role, adminBranchFilter]);

  const applyVoucherToOrder = useCallback(
    (orderId: string, voucherCode: string | null) => {
      const targetOrder = orders.find((o) => o.id === orderId);
      if (!targetOrder) return;

      if (!voucherCode) {
        // Remove voucher
        const prevCode = targetOrder.voucherCode;
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? { ...o, voucherCode: undefined, voucherDiscount: 0, totalDue: o.subtotal }
              : o
          )
        );
        if (prevCode) {
          setCustomerVouchers((prev) =>
            prev.map((v) =>
              v.code === prevCode ? { ...v, status: 'available', heldOrderCode: undefined } : v
            )
          );
        }
        addToast('Đã gỡ voucher khỏi Order', 'info');
        return;
      }

      const voucher = customerVouchers.find((v) => v.code === voucherCode);
      if (!voucher) return;

      const prevCode = targetOrder.voucherCode;
      const discount = Math.min(voucher.discountAmount, targetOrder.subtotal);
      const nextDue = Math.max(0, targetOrder.subtotal - discount);

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                voucherCode: voucher.code,
                voucherDiscount: discount,
                totalDue: nextDue,
              }
            : o
        )
      );

      setCustomerVouchers((prev) =>
        prev.map((v) => {
          if (prevCode && v.code === prevCode && v.code !== voucher.code) {
            return { ...v, status: 'available', heldOrderCode: undefined };
          }
          if (v.code === voucher.code) {
            return {
              ...v,
              status: targetOrder.paymentStatus === 'paid' ? 'used' : 'held_for_order',
              heldOrderCode: targetOrder.code,
            };
          }
          return v;
        })
      );

      addToast(
        `Đã áp dụng voucher ${voucher.code}`,
        'success',
        `Giảm ${discount.toLocaleString('vi-VN')} đ cho ${targetOrder.code}`
      );
    },
    [orders, customerVouchers, addToast]
  );

  const redeemVoucherOffer = useCallback(
    (offerId: string): boolean => {
      const offer = voucherOffers.find((o) => o.id === offerId);
      const cust = accounts.find((a) => a.id === 'u-cust-1');
      if (!offer || !cust || cust.loyaltyPoints < offer.pointsRequired) return false;

      const newBalance = cust.loyaltyPoints - offer.pointsRequired;
      const newCode = `${offer.codePrefix}-${Math.floor(1000 + Math.random() * 8999)}`;

      setAccounts((prev) =>
        prev.map((a) => (a.id === cust.id ? { ...a, loyaltyPoints: newBalance } : a))
      );

      setCustomerVouchers((prev) => [
        {
          id: `cv-${Date.now()}`,
          code: newCode,
          offerId: offer.id,
          customerId: cust.id,
          name: offer.name,
          discountAmount: offer.discountAmount,
          minOrderAmount: offer.minOrderAmount,
          validUntil: offer.validUntil,
          status: 'available',
        },
        ...prev,
      ]);

      setLoyaltyHistory((prev) => [
        {
          id: `lt-${Date.now()}`,
          customerId: cust.id,
          time: '07/12/2026 15:35',
          type: 'redeem',
          pointsDelta: -offer.pointsRequired,
          balanceAfter: newBalance,
          sourceCode: newCode,
          description: `Đổi ${offer.pointsRequired} điểm lấy voucher "${offer.name}"`,
        },
        ...prev,
      ]);

      addToast('Đổi điểm nhận voucher thành công', 'success', `Mã của bạn: ${newCode}`);
      return true;
    },
    [voucherOffers, accounts, addToast]
  );

  const value: AppContextValue = {
    role,
    setRole,
    logout,
    currentUser,
    staffAssignedBranchId,
    adminBranchFilter,
    setAdminBranchFilter,
    effectiveBranchId,
    simState,
    setSimState,
    branches,
    setBranches,
    courtTypes,
    setCourtTypes,
    courts,
    setCourts,
    priceRules,
    setPriceRules,
    services,
    setServices,
    coaches,
    setCoaches,
    accounts,
    setAccounts,
    bookings,
    setBookings,
    orders,
    setOrders,
    maintenanceBlocks,
    setMaintenanceBlocks,
    recurringSeries,
    setRecurringSeries,
    reconciliations,
    setReconciliations,
    refunds,
    setRefunds,
    voucherOffers,
    setVoucherOffers,
    customerVouchers,
    setCustomerVouchers,
    loyaltyHistory,
    setLoyaltyHistory,
    tournaments,
    setTournaments,
    dailyReports,
    toasts,
    addToast,
    removeToast,
    applyVoucherToOrder,
    redeemVoucherOffer,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
