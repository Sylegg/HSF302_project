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
const emptyDay = () => ({hours:[],starts:[],checkedAt:new Date().toISOString()});

async function withApp(role, api, run) {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname));
  const { chromium } = require(driver);
  const browser = await chromium.launch({executablePath});
  try {
    const page = await browser.newPage();
    const pageErrors = [];
    let signedInRole = role === 'guest' ? null : role;
    const account = () => ({accountId:'1', displayName:'TV2 Browser Regression', role:signedInRole,
      ...(signedInRole === 'staff' ? {staffBranchId:'1'} : {})});
    page.on('pageerror', error => pageErrors.push(error.message));
    page.setDefaultTimeout(9000);
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/api/v1/auth/me') {
        return signedInRole ? json(route, account()) : route.fulfill({status:401});
      }
      if (url.pathname === '/api/v1/auth/csrf') return json(route, {headerName:'X-CSRF-TOKEN',token:'fixture'});
      if (url.pathname === '/api/v1/auth/login' && request.method() === 'POST' && role === 'guest') {
        signedInRole = 'customer';
        return json(route, account());
      }
      if (url.pathname.startsWith('/api/v1/')) return api(route, url);
      return request.method() === 'GET' ? route.continue() : route.abort();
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

test('Availability updates choices as capacity changes and hands valid slots off to Booking', {skip}, async () => {
  let nextCapacity = 1;
  let nextQuoteCount = 3;
  let calls = 0;
  await withApp('customer', (route, url) => {
    if (url.pathname === '/api/v1/branches') return json(route, list({branchId:'1', name:'TV2 test branch'}));
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:'2', name:'TV2 court type'}));
    if (!url.pathname.endsWith('/availability')) return route.fulfill({status:404});
    if (url.searchParams.get('view') === 'day') return json(route, emptyDay());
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
    await openBooking.waitFor();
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

test('Customer sees day slots and selecting an available start quotes the full interval', {skip}, async () => {
  let totalQuote;
  await withApp('guest', (route, url) => {
    if (url.pathname === '/api/v1/branches') return json(route, list({branchId:'2',name:'Chi nhánh Thủ Đức'}));
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:'7',name:'Sân tiêu chuẩn'}));
    if (!url.pathname.endsWith('/availability')) return route.fulfill({status:404});
    if (url.searchParams.get('view') === 'day') {
      assert.equal(url.searchParams.get('durationMinutes'), '60');
      return json(route, {hours:[{openTime:'08:00',closeTime:'12:00'}], checkedAt:new Date().toISOString(), starts:[
        {startTime:'08:00',endTime:'09:00',status:'busy',availableCourtCount:0,pricePerCourt:null},
        {startTime:'09:00',endTime:'10:00',status:'available',availableCourtCount:2,pricePerCourt:'90000'},
      ]});
    }
    const capacity = url.searchParams.get('capacityOnly') === 'true';
    if (!capacity) totalQuote = Object.fromEntries(url.searchParams);
    return json(route, {available:true,availableCourtCount:2,maxCourtsPerBooking:20,checkedAt:new Date().toISOString(),
      quote:capacity ? null : {courtFee:'90000',total:'90000',currency:'VND',blocks:[]}});
  }, async page => {
    const date = nextDate(2);
    await page.goto(origin + '/availability?branch=2&date=' + date);
    const grid = page.getByRole('region',{name:'Khung giờ sân trong ngày'});
    assert.equal(await grid.getByRole('button',{name:/08:00–09:00/}).isDisabled(), true);
    await grid.getByRole('button',{name:/09:00–10:00.*Còn 2 sân/}).click();
    await page.getByRole('button',{name:'Đặt sân khung giờ này',exact:true}).waitFor();
    assert.deepEqual(totalQuote,{courtTypeId:'7',date,startTime:'09:00',endTime:'10:00',courtCount:'1'});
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
      await page.getByRole('button', {name:/Booking BK-000005/}).first().click();
      const drawer = page.getByRole('dialog', {name:'Booking BK-000005'});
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
      assert.equal(await page.getByRole('button', {name:/Booking BK-000006/}).count(), 0);
      const contextDate = new URL(page.url()).searchParams.get('date') ?? nextDate(0);
      await drawer.getByRole('button', {name:'Xử lý Check-in / Check-out'}).click();
      await page.waitForURL('**/ops/bookings?**');
      assert.deepEqual(Object.fromEntries(new URL(page.url()).searchParams),
        {branchId:'1',date:contextDate,courtId:'7',startTime:'09:00',endTime:'10:00',detailBookingId:'5'});
    } finally {
      release();
    }
  });
});

const twoBranches = [
  {branchId:'1',name:'Chi nhánh A',operatingStatus:'active',slots:[]},
  {branchId:'2',name:'Chi nhánh B',operatingStatus:'active',slots:[]},
];

test('TV3 check-in and handover are separate actions in the branch booking list', {skip}, async () => {
  const path = '/api/v1/ops/branches/1/bookings';
  let status = 'confirmed';
  let allocationStatus = 'allocated';
  const booking = () => ({bookingId:'17',branchId:'1',branchName:'Chi nhánh A',courtTypeId:'20',courtTypeName:'Sân chuẩn',
    slot:{date:nextDate(0),startTime:'09:00',endTime:'10:00'},startsAt:new Date(Date.now()-120_000).toISOString(),
    endsAt:new Date(Date.now()+3_480_000).toISOString(),courtCount:1,status,paid:true,collectionMode:'at_venue',
    total:'100000',courtCodes:['S001'],courts:[{courtId:'7',courtCode:'S001',allocationStatus}]});
  await withApp('staff', (route, url) => {
    if (url.pathname === path) return json(route, list(booking()));
    if (route.request().method() === 'POST') {
      if (url.pathname === path + '/17/check-in') status = 'checked_in';
      else if (url.pathname === path + '/17/start-use') allocationStatus = 'in_use';
      else return route.fulfill({status:404});
      return json(route, booking());
    }
    return json(route, list(twoBranches[0]));
  }, async page => {
    await page.goto(origin + '/ops/bookings');
    await page.getByRole('button',{name:'Check-in',exact:true}).click();
    await page.getByRole('dialog',{name:'Check-in'}).getByRole('button',{name:'Check-in',exact:true}).click();
    const row = page.getByRole('row').filter({hasText:'BK-000017'});
    await row.getByText('Đã check-in',{exact:true}).waitFor();
    await row.getByRole('button',{name:'Bàn giao sân',exact:true}).click();
    await page.getByRole('dialog',{name:'Bàn giao sân'}).getByRole('button',{name:'Bàn giao sân',exact:true}).click();
    await row.getByText('Đang trên sân',{exact:true}).waitFor();
  });
});

test('TV3 customer can select a priced recurring suggestion before confirming', {skip}, async () => {
  const date = nextDate(2);
  const originalSlot = {date,startTime:'22:30',endTime:'23:30'};
  const proposedSlot = {date,startTime:'21:00',endTime:'22:00'};
  let submitted;
  await withApp('customer', (route, url) => {
    if (url.pathname === '/api/v1/branches') return json(route, list(twoBranches[0]));
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:'20',name:'Sân chuẩn'}));
    if (url.pathname === '/api/v1/recurring-series/preview') return json(route, {
      occurrences:[{originalSlot,proposedSlot,available:false,conflictCode:'OUT_OF_HOURS',proposedQuote:'100000'}],
      availableCount:0,conflictCount:1,availableTotal:'0',currency:'VND',
    });
    if (url.pathname === '/api/v1/recurring-series' && route.request().method() === 'POST') {
      submitted = route.request().postDataJSON();
      return json(route, {seriesId:'88'});
    }
    if (url.pathname.endsWith('/88')) return route.fulfill({status:404});
    return json(route, list());
  }, async page => {
    const params = new URLSearchParams({branch:'1',courtTypeId:'20',...originalSlot});
    await page.goto(`${origin}/recurring/new?${params}`);
    await page.getByRole('button',{name:'Kiểm tra lịch',exact:false}).click();
    await page.getByRole('button',{name:/Dùng giờ gợi ý 21:00–22:00/}).click();
    const result = page.waitForURL('**/recurring/88');
    await page.getByRole('button',{name:'Xác nhận 1 buổi',exact:true}).click();
    await result;
    assert.deepEqual(submitted.choices, [{originalDate:date,originalStartTime:'22:30',originalEndTime:'23:30',
      action:'replace',replacement:proposedSlot}]);
  });
});

test('Changing branch retains the current edited date and times and reloads the branch options', {skip}, async () => {
  const calls = [];
  await withApp('guest', (route, url) => {
    if (url.pathname === '/api/v1/branches') return json(route, list(...twoBranches));
    const branch = url.pathname.split('/')[4];
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:branch + '0',name:'Sân ' + branch}));
    if (!url.pathname.endsWith('/availability')) return route.fulfill({status:404});
    if (url.searchParams.get('view') === 'day') return json(route, emptyDay());
    calls.push(url);
    return json(route, {available:true, availableCourtCount:3, maxCourtsPerBooking:20,
      checkedAt:new Date().toISOString(), quote:null});
  }, async page => {
    const params = new URLSearchParams({branch:'1',date:nextDate(1),startTime:'09:00',endTime:'10:00',courtTypeId:'10',courtCount:'2'});
    await page.goto(`${origin}/availability?${params}`);
    const date = nextDate(2);
    await page.getByLabel(/Ngày chơi/).fill(date.split('-').reverse().join('/'));
    await page.getByLabel(/Ngày chơi/).blur();
    await page.getByLabel(/Kết thúc/).selectOption('12:00');
    await page.getByLabel(/Bắt đầu/).selectOption('11:00');
    await page.getByLabel('Chi nhánh', {exact:true}).selectOption('2');
    await page.getByLabel('Loại sân', {exact:true}).locator('option[value="20"]').waitFor({state:'attached'});
    assert.equal(await page.getByLabel(/Ngày chơi/).inputValue(), date.split('-').reverse().join('/'));
    assert.equal(await page.getByLabel(/Bắt đầu/).inputValue(), '11:00');
    assert.equal(await page.getByLabel(/Kết thúc/).inputValue(), '12:00');
    await page.getByLabel('Số sân', {exact:true}).locator('option[value="1"]').waitFor({state:'attached'});
    assert.equal(await page.getByLabel('Số sân', {exact:true}).inputValue(), '1');
    const latest = calls.at(-1);
    assert.equal(latest.pathname, '/api/v1/branches/2/availability');
    assert.deepEqual(Object.fromEntries(latest.searchParams),
      {courtTypeId:'20',date,startTime:'11:00',endTime:'12:00',courtCount:'1',capacityOnly:'true'});
  });
});

test('Schedule only offers walk-in when the selected court has a full hour free', {skip}, async () => {
  await withApp('staff', (route, url) => {
    if (!url.pathname.endsWith('/court-schedule')) return json(route, list());
    const date = url.searchParams.get('date');
    return json(route, {
      branchName:'Chi nhánh A',operatingStatus:'active',dayStartsAt:new Date(`${date}T00:00:00+07:00`).toISOString(),
      checkedAt:new Date().toISOString(),hours:[{openTime:'08:00',closeTime:'22:00'}],
      courts:[{courtId:'7',courtCode:'S001',courtTypeName:'Sân chuẩn',courtStatus:'active'}],
      allocations:[{allocationId:'9',courtId:'7',bookingId:'8',status:'allocated',
        startsAt:new Date(`${date}T09:30:00+07:00`).toISOString(),endsAt:new Date(`${date}T10:00:00+07:00`).toISOString()}],
    });
  }, async page => {
    await page.goto(`${origin}/ops/schedule`);
    await page.getByRole('button', {name:'Ngày kế tiếp'}).click();
    for (const time of ['21:30', '09:00']) {
      await page.getByRole('button', {name:new RegExp(`S001.*${time}.*Còn trống`)}).click();
      const dialog = page.getByRole('dialog');
      assert.equal(await dialog.getByRole('button', {name:'Đặt khách Walk-in'}).isDisabled(), true);
      assert.equal(await dialog.getByRole('button', {name:'Lập lịch bảo trì'}).isEnabled(), true);
      await page.keyboard.press('Escape');
    }
    await page.getByRole('button', {name:/S001.*08:30.*Còn trống/}).click();
    assert.equal(await page.getByRole('dialog').getByRole('button', {name:'Đặt khách Walk-in'}).isEnabled(), true);
  });
});

test('Home search preserves branch, court, time and quantity through login and both booking forms', {skip}, async () => {
  const requestedQuotes = [];
  await withApp('guest', (route, url) => {
    if (url.pathname === '/api/v1/branches') return json(route, list(...twoBranches));
    if (url.pathname === '/api/v1/tournaments') return json(route, list());
    const branch = url.pathname.split('/')[4];
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:branch + '0',name:'Sân ' + branch}));
    if (url.pathname.endsWith('/bookable-coaches')) return json(route, []);
    if (!url.pathname.endsWith('/availability')) return route.fulfill({status:404});
    if (url.searchParams.get('view') === 'day') return json(route, emptyDay());
    requestedQuotes.push(url);
    const capacityOnly = url.searchParams.get('capacityOnly') === 'true';
    return json(route, {available:true, availableCourtCount:branch === '2' ? 4 : 1, maxCourtsPerBooking:20,
      checkedAt:new Date().toISOString(), quote:capacityOnly ? null : {courtFee:'92000',total:'92000',currency:'VND',blocks:[]}});
  }, async page => {
    const date = nextDate(2);
    await page.goto(origin);
    await page.getByLabel('Chi nhánh', {exact:true}).selectOption('2');
    await page.locator('#hero-date').fill(date.split('-').reverse().join('/'));
    await page.locator('#hero-date').blur();
    await page.getByRole('button', {name:'Xem khung sân trống & báo giá'}).click();
    await page.waitForURL('**/availability?**');
    const quantity = page.getByLabel('Số sân', {exact:true});
    await quantity.selectOption('2');
    await page.getByRole('button', {name:'Tra cứu sân trống',exact:true}).click();
    await page.getByRole('button', {name:'Đặt sân khung giờ này'}).click();
    await page.waitForURL('**/login');
    await page.getByLabel('Số điện thoại hoặc Email').fill('browser@example.test');
    await page.locator('input[name="password"]').fill('BrowserFixture123');
    await page.getByRole('button', {name:'Đăng nhập',exact:true}).click();
    await page.waitForURL('**/bookings/new?**');
    assert.deepEqual(Object.fromEntries(new URL(page.url()).searchParams),
      {branch:'2',courtTypeId:'20',date,startTime:'17:00',endTime:'18:30',courtCount:'2'});
    await page.getByLabel('Loại sân', {exact:true}).locator('option[value="20"]').waitFor({state:'attached'});
    assert.equal(await page.getByLabel('Chi nhánh', {exact:true}).inputValue(), '2');
    assert.equal(await page.getByLabel(/Số sân/).inputValue(), '2');
    await page.getByRole('link', {name:'Đặt lặp theo tuần'}).click();
    await page.waitForURL('**/recurring/new?**');
    await page.getByLabel('Loại sân', {exact:true}).locator('option[value="20"]:checked').waitFor({state:'attached'});
    assert.equal(await page.getByLabel('Chi nhánh', {exact:true}).inputValue(), '2');
    assert.equal(await page.getByLabel('Loại sân', {exact:true}).inputValue(), '20');
    assert.equal(await page.getByLabel(/^Từ ngày/).inputValue(), date);
    assert.equal(await page.getByLabel('Bắt đầu', {exact:true}).inputValue(), '17:00');
    assert.equal(await page.getByLabel('Kết thúc', {exact:true}).inputValue(), '18:30');
    assert.equal(await page.getByLabel('Số sân mỗi buổi').inputValue(), '2');
    assert.ok(requestedQuotes.length >= 2);
    assert.ok(requestedQuotes.every(url => url.pathname === '/api/v1/branches/2/availability'));

    await page.goto(origin + '/availability?branch=999');
    await page.getByText('Chi nhánh đã chọn không khả dụng').waitFor();
    await page.goto(origin + '/bookings/new?branch=2&courtTypeId=10');
    await page.getByText('Loại sân không khả dụng', {exact:true}).waitFor();
    assert.equal(await page.getByRole('button', {name:'Xác nhận đặt sân'}).isDisabled(), true);
  });
});

test('Admin selection follows navigation and the chain report requires explicit selection', {skip}, async () => {
  await withApp('admin', (route, url) => {
    if (url.pathname === '/api/v1/admin/branches') return json(route, list(...twoBranches));
    if (url.pathname === '/api/v1/admin/services') return json(route, list({
      serviceId:'10', name:'Fixture service', kind:'sale', unitLabel:'lượt'}));
    if (url.pathname === '/api/v1/admin/reports') return json(route, {periods:[],courtSchedule:[]});
    if (url.pathname.endsWith('/court-schedule')) {
      const branch = url.pathname.split('/')[5];
      return json(route, {branchName:twoBranches.find(row => row.branchId === branch).name,operatingStatus:'active',
        dayStartsAt:new Date().toISOString(),checkedAt:new Date().toISOString(),hours:[],courts:[],allocations:[]});
    }
    if (url.pathname.endsWith('/orders')) return json(route, []);
    return json(route, list());
  }, async page => {
    await page.goto(origin + '/ops/schedule');
    await page.getByLabel('Chi nhánh', {exact:true}).selectOption('2');
    await page.getByRole('heading', {name:'Lịch sân 30 phút — Chi nhánh B'}).waitFor();
    for (const {link, tab} of [
      {link:'Quản lý đặt sân'},
      {link:'Đơn hàng và dịch vụ'},
      {link:'Danh mục dịch vụ', tab:'Cấu hình giá theo chi nhánh'},
      {link:'Huấn luyện viên'},
      {link:'Quản lý giải đấu'},
    ]) {
      await page.getByRole('link', {name:link,exact:true}).click();
      if (tab) await page.getByRole('tab', {name:tab,exact:true}).click();
      const picker = page.getByLabel('Chi nhánh', {exact:true});
      await picker.locator('option[value="2"]').waitFor({state:'attached'});
      assert.equal(await picker.inputValue(), '2', link);
    }
    const branchReport = page.waitForRequest(request => new URL(request.url()).searchParams.get('branchId') === '2'
      && request.url().includes('/api/v1/admin/reports'));
    await page.getByRole('link', {name:'Báo cáo doanh thu',exact:true}).click();
    await branchReport;
    const chainReport = page.waitForRequest(request => !new URL(request.url()).searchParams.has('branchId')
      && request.url().includes('/api/v1/admin/reports'));
    await page.getByLabel('Chi nhánh', {exact:true}).selectOption('all');
    await chainReport;
    await page.getByRole('link', {name:'Lịch sân',exact:true}).click();
    await page.getByRole('heading', {name:'Lịch sân 30 phút — Chi nhánh B'}).waitFor();
    await page.reload();
    await page.getByRole('heading', {name:'Lịch sân 30 phút — Chi nhánh B'}).waitFor();
  });
});

test('Staff stays in the assigned branch even when the URL requests another branch', {skip}, async () => {
  const seen = [];
  await withApp('staff', (route, url) => {
    if (url.pathname === '/api/v1/branches') return json(route, list(twoBranches[0]));
    seen.push(url.pathname);
    return json(route, list());
  }, async page => {
    await page.goto(origin + '/ops/bookings?branchId=2&detailBookingId=500');
    await page.getByRole('heading', {name:'Booking tại chi nhánh'}).waitFor();
    await page.getByText('Chi nhánh A', {exact:true}).first().waitFor();
    await page.getByText('Chưa có dữ liệu.', {exact:true}).waitFor();
    assert.equal(await page.getByLabel('Chi nhánh', {exact:true}).count(), 0);
    assert.ok(seen.includes('/api/v1/ops/branches/1/bookings'));
    assert.ok(seen.every(path => path.startsWith('/api/v1/ops/branches/1/')));
  });
});

test('Booking falls back to at-venue payment when VNPay is disabled', {skip}, async () => {
  let submitted;
  await withApp('customer', (route, url) => {
    const path = url.pathname;
    if (path.endsWith('/branches')) return json(route, list(...twoBranches));
    if (path.endsWith('/court-types')) return json(route, list({courtTypeId:'20',name:'Sân 2'}));
    if (path.endsWith('/bookable-coaches')) return json(route, []);
    if (path.endsWith('/booking-offers')) return json(route, list({voucherOfferId:'4',minOrderAmount:'100000'}));
    if (path.endsWith('/loyalty')) return json(route, {vouchers:[
      {voucherId:'5',voucherOfferId:'4',status:'available',discountAmount:'20000'}]});
    if (path.endsWith('/vnpay/config')) return json(route,{enabled:false});
    if (path.endsWith('/availability')) {
      if (url.searchParams.get('view') === 'day') return json(route, emptyDay());
      return json(route,{available:true,availableCourtCount:2,
        quote:{courtFee:'150000',total:'150000',currency:'VND',blocks:[]}});
    }
    if (path.endsWith('/bookings') && route.request().method()==='POST') {
      submitted = route.request().postDataJSON();
      return route.fulfill({status:409,contentType:'application/problem+json',
        body:JSON.stringify({code:'SCHEDULE_CONFLICT'})});
    }
    return route.fulfill({status:404});
  }, async page => {
    const query = new URLSearchParams({branch:'2',courtTypeId:'20',date:nextDate(2),startTime:'08:00',
      endTime:'10:00',courtCount:'1',offer:'4'});
    await page.goto(origin+'/bookings/new?'+query);
    await page.getByLabel('Voucher trong ví').locator('option[value="5"]:checked').waitFor({state:'attached'});
    await page.getByRole('button',{name:'Xác nhận đặt sân'}).click();
    const online = page.getByRole('radio',{name:/VNPay/});
    assert.equal(await online.isDisabled(), true);
    assert.equal(await page.getByRole('radio',{name:/Trả tại sân/}).isChecked(), true);
    await page.getByRole('button',{name:'Hoàn tất đặt sân'}).click();
    await page.getByText('Khung giờ này vừa có người đặt. Vui lòng chọn giờ khác.', {exact:true}).waitFor();
    assert.equal(submitted.collectionMode,'at_venue');
    assert.equal(submitted.voucherId,'5');
    assert.equal(submitted.expectedTotal,'150000');
  });
});

test('Booking rechecks coach and voucher after a concurrent court reservation', {skip}, async () => {
  const attempts = [];
  await withApp('customer', (route, url) => {
    const path = url.pathname;
    if (path.endsWith('/branches')) return json(route, list(...twoBranches));
    if (path.endsWith('/court-types')) return json(route, list({courtTypeId:'20',name:'Sân 2'}));
    if (path.endsWith('/bookable-coaches')) return json(route, [{
      coachId:'3', name:'An', bio:'Coach fixture', specialization:'Singles',
      experienceYears:5, hourlyPrice:'50000.0000'}]);
    if (path.endsWith('/booking-offers')) return json(route, list({voucherOfferId:'4',minOrderAmount:'100000'}));
    if (path.endsWith('/loyalty')) return json(route, {vouchers:[
      {voucherId:'5',voucherOfferId:'4',status:'available',discountAmount:'20000'}]});
    if (path.endsWith('/vnpay/config')) return json(route,{enabled:true});
    if (path.endsWith('/availability')) {
      if (url.searchParams.get('view') === 'day') return json(route,{...emptyDay(),starts:[
        {startTime:'09:00',endTime:'11:00',availableCourtCount:2,pricePerCourt:'100000',status:'available'}]});
      return json(route,{available:true,availableCourtCount:2,coachAvailable:true,
        quote:{courtFee:'100000',coachFee:'50000',total:'150000',currency:'VND',blocks:[]}});
    }
    if (path.endsWith('/bookings') && route.request().method()==='POST') {
      attempts.push(route.request().postDataJSON());
      const problem = attempts.length === 1 ? {code:'SCHEDULE_CONFLICT'} :
        {code:'STATE_CONFLICT',detail:'HLV không khả dụng trong khoảng giờ đã chọn.'};
      return route.fulfill({status:409,contentType:'application/problem+json',body:JSON.stringify(problem)});
    }
    return route.fulfill({status:404});
  }, async page => {
    const query = new URLSearchParams({branch:'2',courtTypeId:'20',date:nextDate(2),startTime:'08:00',
      endTime:'10:00',courtCount:'1',coachId:'3',coachStartTime:'08:30',coachEndTime:'09:30',offer:'4'});
    await page.goto(origin+'/bookings/new?'+query);
    for (const start of ['08:30','09:30']) {
      await page.getByLabel('Voucher trong ví').locator('option[value="5"]:checked').waitFor({state:'attached'});
      await page.getByRole('button',{name:'Xác nhận đặt sân'}).click();
      const online = page.getByRole('radio',{name:/VNPay/});
      assert.equal(await online.isDisabled(), false);
      await online.check();
      assert.equal(await online.isChecked(), true);
      await page.getByRole('button',{name:'Giữ sân & thanh toán'}).click();
      await page.getByRole('button',{name:'Xác nhận đặt sân'}).waitFor();
      const body = attempts.at(-1);
      const reason = attempts.length === 1 ? 'Khung giờ này vừa có người đặt. Vui lòng chọn giờ khác.'
        : 'HLV không khả dụng trong khoảng giờ đã chọn.';
      await page.getByText(reason, {exact:true}).waitFor();
      assert.doesNotMatch(await page.locator('body').innerText(), /HTTP\s*\d{3}|\b409\b/);
      assert.equal(body.voucherId,'5');
      assert.equal(body.expectedTotal,'130000');
      assert.equal(body.collectionMode,'online');
      assert.equal(body.coachSlot.startTime,start);
      if (attempts.length===1) await page.getByRole('button',{name:/09:00–11:00/}).click();
    }
    assert.notEqual(attempts[0].bookingRequestId,attempts[1].bookingRequestId);
  });
});
