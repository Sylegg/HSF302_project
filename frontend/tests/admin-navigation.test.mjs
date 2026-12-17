import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/utils/adminNavigation.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { adminDestination } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));

test('admin returns to dashboard instead of entering customer pages', () => {
  for (const path of ['/', '/availability', '/rules', '/tournaments/42', '/loyalty', '/bookings/new',
    '/orders', '/orders/3/payment', '/payment/result', '/recurring/new', '/login', '/register', '/demo/tournaments']) {
    assert.equal(adminDestination('admin', path, '?x=1'), '/ops/dashboard', path);
  }
});
test('admin retains the correct management screen and detail identifiers', () => {
  for (const path of ['/admin/profile','/admin/coaches','/ops/dashboard','/ops/orders/3','/ops/bookings/recurring-preview']) {
    assert.equal(adminDestination('admin', path, ''), null);
  }
  assert.equal(adminDestination('admin','/profile',''), '/admin/profile');
  assert.equal(adminDestination('admin','/bookings/97',''), '/ops/bookings?detailBookingId=97');
  assert.equal(adminDestination('admin','/orders/98','?branchId=2&secret=ignored'), '/ops/orders/98?branchId=2');
  assert.equal(adminDestination('admin','/recurring/33',''), '/ops/bookings?detailSeriesId=33');
});
test('other roles keep their current routes', () => {
  for (const role of [undefined,'staff','customer','coach']) {
    for (const path of ['/','/login','/bookings/new','/orders/1','/coach','/payment/result']) {
      assert.equal(adminDestination(role,path,''), null);
    }
  }
});
