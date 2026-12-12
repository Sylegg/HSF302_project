import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const origin = process.env.TV2_TEST_ORIGIN ?? 'http://localhost:5173';
const driver = process.env.TV2_PLAYWRIGHT_MODULE;
const executablePath = process.env.TV2_CHROMIUM_PATH;
const skip = !driver || !executablePath ? 'Set TV2_PLAYWRIGHT_MODULE and TV2_CHROMIUM_PATH to existing installations' : false;
const dateFormat = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Ho_Chi_Minh'});
const nextDate = (days) => dateFormat.format(Date.now() + days * 86_400_000);
const json = (route, payload) => route.fulfill({json: payload});
const list = (...items) => ({items, totalItems:items.length});

async function withApp(role, api, run) {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname));
  const { chromium } = require(driver);
  const browser = await chromium.launch({executablePath});
  try {
    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.setDefaultTimeout(9000);
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() !== 'GET' || url.origin !== origin) return route.abort();
      if (url.pathname === '/api/v1/auth/me') {
        return json(route, {accountId:'1', displayName:'TV2 Browser Regression', role, staffBranchId:'1'});
      }
      return url.pathname.startsWith('/api/v1/') ? api(route, url) : route.continue();
    });
    try {
      await run(page);
    } catch (error) {
      if (pageErrors.length) error.message += `\nBrowser errors: ${pageErrors.join('\n')}`;
      throw error;
    }
  } finally {
    await browser.close();
  }
}

test('Availability updates choices from quote and refresh and blocks unsupported Booking handoff', {skip}, async () => {
  let nextCapacity = 1;
  let nextQuoteCount = 3;
  let calls = 0;
  await withApp('customer', (route, url) => {
    if (url.pathname === '/api/v1/branches') return json(route, list({branchId:'1', name:'TV2 test branch'}));
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:'2', name:'TV2 court type'}));
    if (!url.pathname.endsWith('/availability')) return route.fulfill({status:404});
    const capacityOnly = url.searchParams.get('capacityOnly') === 'true';
    const count = Number(url.searchParams.get('courtCount'));
    const free = capacityOnly ? nextCapacity : nextQuoteCount;
    const available = free >= count;
    const quote = capacityOnly || !available ? null : {courtFee:'50000', total:'50000', currency:'VND', blocks:[]};
    return json(route, {available, availableCourtCount:free, maxCourtsPerBooking:20,
      checkedAt:new Date(Date.now() + calls++ * 100).toISOString(), quote});
  }, async page => {
    const params = new URLSearchParams({branch:'1',courtTypeId:'2',date:nextDate(1),startTime:'08:00',endTime:'09:00'});
    await page.goto(`${origin}/availability?${params}`);
    const quantity = page.getByLabel('Số sân', {exact:true});
    const quoteButton = page.getByRole('button', {name:'Tra cứu sân trống',exact:true});
    const openBooking = page.getByRole('button', {name:'Đặt sân khung giờ này',exact:true});
    const refresh = page.getByRole('button', {name:'Kiểm tra lại số sân',exact:true});
    await quantity.locator('option[value="1"]').waitFor({state:'attached'});
    assert.deepEqual(await quantity.locator('option').allTextContents(), ['1']);
    await quoteButton.click();
    await quantity.locator('option[value="3"]').waitFor({state:'attached'});
    await quantity.selectOption('3');
    nextQuoteCount = 2;
    await quoteButton.click();
    await page.getByText('Không đủ sân trống', {exact:true}).waitFor();
    assert.deepEqual(await quantity.locator('option').allTextContents(), ['1','2']);
    assert.equal(await openBooking.count(), 0);
    nextCapacity = 3;
    await refresh.click();
    await quantity.locator('option[value="3"]').waitFor({state:'attached'});
    await page.getByLabel(/Kết thúc/).selectOption('11:30');
    await quoteButton.click();
    await page.getByText(/thời lượng 60, 90, 120, 150, 180 hoặc 240 phút/).waitFor();
    assert.equal(await openBooking.count(), 0);
    const date = page.getByLabel(/Ngày chơi/);
    await date.fill(nextDate(31).split('-').reverse().join('/'));
    await date.blur();
    await page.getByText(/Chọn ngày đến hết/).waitFor();
    assert.equal(await quoteButton.isDisabled(), true);
    const before = calls;
    params.set('date', '2026-12-32');
    await page.goto(`${origin}/availability?${params}`);
    await page.getByText(/Nhập ngày chơi hợp lệ/).waitFor();
    assert.equal(calls, before);
  });
});

test('hold expiry refresh retries after an error and keeps the Booking drawer and context', {skip}, async () => {
  let watchRefresh = false;
  let failFirstRefresh = true;
  let retryRequests = 0;
  let release;
  const allowResponse = new Promise(resolve => { release = resolve; });
  let detailStatus = 'confirmed';
  await withApp('staff', async (route, url) => {
    if (url.pathname.endsWith('/bookings/5')) return json(route, {status:detailStatus, total:'50000'});
    if (!url.pathname.endsWith('/court-schedule')) return route.fulfill({status:404});
    const day = url.searchParams.get('date');
    const dayStartsAt = new Date(`${day}T00:00:00+07:00`).toISOString();
    const common = {startsAt:new Date(`${day}T09:00:00+07:00`).toISOString(),
      endsAt:new Date(`${day}T10:00:00+07:00`).toISOString()};
    const first = !watchRefresh;
    const now = Date.now();
    const booking = {allocationId:'11', courtId:'7', bookingId:'5', status:first ? 'allocated' : 'in_use', ...common};
    const hold = {allocationId:'12', courtId:'8', bookingId:'6', status:'held', ...common,
      holdExpiresAt:new Date(now + 1700).toISOString()};
    if (!first) {
      if (failFirstRefresh) {
        failFirstRefresh = false;
        return route.fulfill({status:503});
      }
      retryRequests++;
      await allowResponse;
      detailStatus = 'checked_in';
    }
    return json(route, {branchName:'TV2 test branch', operatingStatus:'active', dayStartsAt,
      checkedAt:new Date(now).toISOString(), hours:[{openTime:'08:00',closeTime:'11:00'}],
      courts:['7','8'].map((courtId,index) => ({courtId,courtCode:`S00${index+1}`,courtTypeName:'TV2',courtStatus:'active'})),
      allocations:first ? [booking, hold] : [booking]});
  }, async page => {
    try {
      await page.goto(`${origin}/ops/schedule`);
      await page.getByRole('button', {name:/Booking #5/}).first().click();
      const drawer = page.getByRole('dialog', {name:'Booking #5'});
      await drawer.waitFor();
      watchRefresh = true;
      await page.getByText('Đang hiển thị lịch từ lần kiểm tra gần nhất.', {exact:true}).waitFor();
      assert.equal(await drawer.isVisible(), true);
      await page.getByText('Đang cập nhật lịch sân…', {exact:true}).waitFor();
      assert.equal(await drawer.isVisible(), true);
      await new Promise(resolve => setTimeout(resolve, 1400));
      assert.equal(retryRequests, 1, 'A pending retry must not be interrupted by another expiry request');
      release();
      await drawer.getByText('Đang trên sân', {exact:true}).waitFor();
      assert.equal(await drawer.isVisible(), true);
      assert.equal(await page.getByRole('button', {name:/Booking #6/}).count(), 0);
      const contextDate = new URL(page.url()).searchParams.get('date') ?? nextDate(0);
      await drawer.getByRole('button', {name:'Xử lý Check-in / Check-out'}).click();
      await page.waitForURL('**/ops/bookings?**');
      assert.deepEqual(Object.fromEntries(new URL(page.url()).searchParams),
        {branchId:'1',date:contextDate,courtId:'7',startTime:'09:00',endTime:'10:00',bookingId:'5'});
    } finally {
      release();
    }
  });
});
