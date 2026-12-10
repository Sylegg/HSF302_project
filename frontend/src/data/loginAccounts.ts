import type { UserRole } from '../types/domain';

/**
 * The three accounts that can sign in. Password for all of them is 123123.
 * `mockUserId` points at the matching record in mockData (profile, points, ...);
 * `backendIdentifier` is the Gmail address used by the Spring backend (dev profile)
 * so the live API pages share the same session.
 */
export interface LoginAccount {
  email: 'admin@gmail.com' | 'staff@gmail.com' | 'customer@gmail.com';
  password: string;
  role: Exclude<UserRole, 'Guest'>;
  label: string;
  description: string;
  mockUserId: string;
  backendIdentifier: string;
}

export const LOGIN_ACCOUNTS: LoginAccount[] = [
  {
    email: 'admin@gmail.com',
    password: '123123',
    role: 'Admin',
    label: 'Admin',
    description: 'Quản trị toàn hệ thống',
    mockUserId: 'u-admin',
    backendIdentifier: 'admin@gmail.com',
  },
  {
    email: 'staff@gmail.com',
    password: '123123',
    role: 'Staff',
    label: 'Staff',
    description: 'Nhân viên chi nhánh',
    mockUserId: 'u-staff-q1',
    backendIdentifier: 'staff@gmail.com',
  },
  {
    email: 'customer@gmail.com',
    password: '123123',
    role: 'Customer',
    label: 'Customer',
    description: 'Khách hàng đặt sân',
    mockUserId: 'u-cust-1',
    backendIdentifier: 'customer@gmail.com',
  },
];

export const findLoginAccount = (email: string, password: string) =>
  LOGIN_ACCOUNTS.find((a) => a.email === email.trim().toLowerCase() && a.password === password);
