import type { UserRole } from '../types/domain';

/**
 * The three seeded dev accounts. Their password is CourtLine@2026.
 * `mockUserId` points at the matching record in mockData (profile, points, ...);
 * `backendIdentifier` uses the phone identifiers seeded by the Spring dev profile.
 */
export interface LoginAccount {
  email: string;
  password: string;
  role: Exclude<UserRole, 'Guest'>;
  label: string;
  description: string;
  mockUserId: string;
  backendIdentifier: string;
}

export const LOGIN_ACCOUNTS: LoginAccount[] = [
  {
    email: 'admin@courtline.vn',
    password: 'CourtLine@2026',
    role: 'Admin',
    label: 'Admin',
    description: 'Quản trị toàn hệ thống',
    mockUserId: 'u-admin',
    backendIdentifier: '0900000001',
  },
  {
    email: 'staff@courtline.vn',
    password: 'CourtLine@2026',
    role: 'Staff',
    label: 'Staff',
    description: 'Nhân viên chi nhánh',
    mockUserId: 'u-staff-q1',
    backendIdentifier: '0900000002',
  },
  {
    email: 'khach@courtline.vn',
    password: 'CourtLine@2026',
    role: 'Customer',
    label: 'Customer',
    description: 'Khách hàng đặt sân',
    mockUserId: 'u-cust-1',
    backendIdentifier: '0900000003',
  },
];

export const findLoginAccount = (email: string, password: string) =>
  LOGIN_ACCOUNTS.find((a) => a.email === email.trim().toLowerCase() && a.password === password);
