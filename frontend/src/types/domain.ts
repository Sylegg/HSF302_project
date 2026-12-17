export type UserRole = 'Guest' | 'Customer' | 'Staff' | 'Admin' | 'Coach';

export type SimPageState = 'normal' | 'loading' | 'empty' | '403' | '404' | '409';

export type BookingStatus =
  | 'held'
  | 'confirmed'
  | 'checked-in'
  | 'completed'
  | 'cancelled'
  | 'no-show'
  | 'expired';

export type OrderType = 'main' | 'supplementary' | 'standalone';

export type OrderPaymentStatus =
  | 'unpaid'
  | 'paid'
  | 'partially_refunded'
  | 'refunded'
  | 'cancelled';

export type ServiceFulfillmentStatus =
  | 'included'
  | 'pending_confirm'
  | 'confirmed_available'
  | 'delivered'
  | 'partially_returned'
  | 'returned'
  | 'cancelled';

export interface TimeRange {
  open: string;
  close: string;
}

export interface BranchDayHours {
  dayIndex: number; // 1 = T2 ... 7 = CN
  label: string;
  isOpen: boolean;
  ranges: TimeRange[];
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  district: string;
  address: string;
  phone: string;
  isActive: boolean;
  openTime: string;
  closeTime: string;
  minPricePerHour: number;
  description: string;
  weeklyHours: BranchDayHours[];
}

export interface CourtType {
  id: string;
  name: string;
  surfaceSpec: string;
  isCovered: boolean;
  description: string;
}

export type CourtStatus = 'ready' | 'maintenance' | 'inactive';

export interface Court {
  id: string;
  code: string; // e.g., Q1-01, TD-03
  branchId: string;
  courtTypeId: string;
  status: CourtStatus;
  note?: string;
}

export type DayGroup = 'weekday' | 'weekend';

export interface PriceRule {
  id: string;
  branchId: string;
  courtTypeId: string;
  dayGroup: DayGroup;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  pricePerHour: number;
  effectiveFrom: string; // YYYY-MM-DD
}

export interface ServiceCatalogItem {
  id: string;
  name: string;
  category: 'rent' | 'sale';
  imageUrl?: string;
  unit: string;
  defaultPrice: number;
  description: string;
  branchConfigs: Record<
    string,
    {
      enabled: boolean;
      price: number;
    }
  >;
}

export interface Coach {
  id: string;
  branchId: string;
  name: string;
  phone: string;
  specialty: string;
  certification: string;
  pricePerHour: number;
  isActive: boolean;
  avatarInitials: string;
  // Key format: `${dayIndex}-${HH:mm}`, e.g. "1-17:00"
  availableSlots: string[];
  bookedSlots: Record<string, string>; // key -> bookingCode
}

export interface UserAccount {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: 'Customer' | 'Staff' | 'Admin' | 'Coach';
  branchId?: string; // Mandatory for Staff
  status: 'active' | 'pending_verify' | 'locked';
  emailVerifiedAt?: string | null;
  createdAt: string;
  loyaltyPoints: number;
  totalBookings: number;
  recentLogins: {
    time: string;
    device: string;
    ip: string;
  }[];
}

export interface BookingTimelineEvent {
  time: string;
  label: string;
  actor: string;
  detail?: string;
}

export interface Booking {
  id: string;
  code: string;
  branchId: string;
  courtTypeId: string;
  courtId: string; // Auto-assigned on confirm/hold
  customerId?: string; // omitted for walk-in
  customerName: string;
  customerPhone: string;
  isWalkIn?: boolean;
  recurringId?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  durationMinutes: number;
  courtCount: number;
  coachId?: string;
  coachStartTime?: string;
  coachDurationMinutes?: number;
  status: BookingStatus;
  paymentMethod: 'online' | 'at_court';
  holdExpiresAt?: number; // epoch ms for 15-min hold
  orderId: string;
  courtFee: number;
  totalEstimate: number;
  timeline: BookingTimelineEvent[];
}

export interface OrderLineItem {
  coachReservationId?: string;
  id: string;
  name: string;
  type: 'court' | 'coach' | 'rent' | 'sale';
  serviceId?: string;
  quantity: number;
  returnedQuantity?: number;
  unit: string;
  unitPrice: number;
  subtotal: number;
  fulfillmentStatus: ServiceFulfillmentStatus;
  imageUrl?: string;
}

export interface OrderFinancialEvent {
  id: string;
  time: string;
  kind: 'collection' | 'refund' | 'online_payment' | 'voucher';
  method: string;
  amount: number;
  referenceCode: string;
  actor: string;
  status: 'succeeded' | 'failed' | 'pending';
  note?: string;
}

export interface Order {
  id: string;
  code: string;
  branchId: string;
  type: OrderType;
  bookingId?: string;
  bookingCode?: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  createdAt: string;
  items: OrderLineItem[];
  subtotal: number;
  voucherCode?: string;
  voucherDiscount: number;
  totalDue: number;
  paidAmount: number;
  refundedAmount: number;
  paymentStatus: OrderPaymentStatus;
  events: OrderFinancialEvent[];
}

export interface MaintenanceBlock {
  id: string;
  branchId: string;
  courtIds: string[];
  date: string;
  startTime: string;
  endTime: string;
  reason: string;
  createdBy: string;
}

export interface RecurringSessionItem {
  id: string;
  date: string;
  dayLabel: string;
  originalStartTime: string;
  originalEndTime: string;
  suggestedStartTime?: string;
  suggestedEndTime?: string;
  price: number;
  status: 'valid' | 'conflict' | 'skipped' | 'booked' | 'cancelled';
  conflictReason?: string;
  resolution?: 'use_suggested' | 'custom_time' | 'skip';
  bookingCode?: string;
  orderCode?: string;
}

export interface RecurringSeries {
  id: string;
  code: string;
  customerId: string;
  customerName: string;
  branchId: string;
  courtTypeId: string;
  courtCount: number;
  daysOfWeek: number[]; // 1..7
  timeRangesText: string;
  startDate: string;
  endDate: string;
  status: 'active' | 'cancelled' | 'completed';
  sessions: RecurringSessionItem[];
}

export type ReconciliationStatus =
  | 'matched'
  | 'pending'
  | 'late_arrival'
  | 'overpaid'
  | 'mismatch';

export interface ReconciliationRecord {
  id: string;
  transactionCode: string;
  orderId: string;
  orderCode: string;
  branchId: string;
  provider: string;
  systemAmount: number;
  providerAmount: number;
  status: ReconciliationStatus;
  timestamp: string;
  evidenceNote: string;
  timeline: { time: string; text: string }[];
}

export type RefundStatus = 'pending_approval' | 'processing' | 'completed' | 'rejected';

export interface RefundRequest {
  id: string;
  code: string;
  orderId: string;
  orderCode: string;
  branchId: string;
  customerName: string;
  requestedAmount: number;
  refundedAmount: number;
  maxRefundableCeiling: number;
  reason: string;
  pointsDeducted: number;
  status: RefundStatus;
  step: 1 | 2 | 3 | 4; // 1: Yêu cầu, 2: Duyệt, 3: Gửi lệnh hoàn, 4: Ghi nhận kết quả
  providerRefundTx?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VoucherOffer {
  id: string;
  codePrefix: string;
  name: string;
  discountAmount: number;
  pointsRequired: number;
  minOrderAmount: number;
  expiryDays: number;
  validUntil: string;
  isActive: boolean;
  description: string;
}

export interface CustomerVoucher {
  id: string;
  code: string;
  offerId: string;
  customerId: string;
  name: string;
  discountAmount: number;
  minOrderAmount: number;
  validUntil: string;
  status: 'available' | 'held_for_order' | 'used' | 'expired';
  heldOrderCode?: string;
}

export interface LoyaltyTransaction {
  id: string;
  customerId: string;
  time: string;
  type: 'earn' | 'redeem' | 'refund_deduct';
  pointsDelta: number;
  balanceAfter: number;
  sourceCode: string;
  description: string;
}

export type TournamentStatus =
  | 'draft'
  | 'upcoming'
  | 'open'
  | 'closed'
  | 'ongoing'
  | 'finished';

export interface TournamentTeam {
  id: string;
  name: string;
  member1Name: string;
  member1Phone: string;
  member2Name: string;
  member2Phone: string;
  registeredAt: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectReason?: string;
  isCurrentUserTeam?: boolean;
  registeredByAccountId?: string;
}

export interface MatchRevision {
  time: string;
  actor: string;
  previousScore: string;
  newScore: string;
  note: string;
}

export interface TournamentMatch {
  id: string;
  round: number;
  roundLabel: string;
  matchOrder: number;
  nextMatchId?: string;
  nextSlot?: 'A' | 'B';
  teamAName: string;
  teamBName: string; // Can be 'BYE' or 'Chờ xác định'
  isBye?: boolean;
  scoreA?: string; // e.g., "11, 11" or total sets
  setScores?: string; // e.g., "11-7, 11-8"
  winner?: 'A' | 'B';
  courtCode?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  revisions: MatchRevision[];
}

export interface Tournament {
  id: string;
  code: string;
  name: string;
  branchId: string;
  status: TournamentStatus;
  tournamentDate: string;
  registrationOpen: string;
  registrationDeadline: string;
  maxTeams: number;
  formatDescription: string;
  prizes: {
    first: string;
    second: string;
    third: string;
  };
  teams: TournamentTeam[];
  matches: TournamentMatch[];
}
