import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const origin = process.env.TV2_TEST_ORIGIN ?? 'http://localhost:5173';
const driver = process.env.TV2_PLAYWRIGHT_MODULE;
const executablePath = process.env.TV2_CHROMIUM_PATH;
const skip = !driver || !executablePath ? 'Set TV2_PLAYWRIGHT_MODULE and TV2_CHROMIUM_PATH to existing installations' : false;
const dateFormat = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Ho_Chi_Minh'});
const nextDate = (days) => dateFormat.format(Date.now() + days * 86_400_000);
const json = (route, payload) => route.fulfill({json: payload});
const list = (...items) => ({items, totalItems:items.length});
const vnDate = date => date.split('-').reverse().join('/');
const openDay = (openTime = '07:00', closeTime = '22:00') => ({
  hours:[{openTime,closeTime}],starts:[],checkedAt:new Date().toISOString(),
});
const courtQuote = total => ({courtFee:String(total),total:String(total),currency:'VND',blocks:[]});
function availability(url, free, total = 90000) {
  return {branchId:url.pathname.split('/')[4],courtTypeId:url.searchParams.get('courtTypeId'),
    available:free > 0,availableCourtCount:free,maxCourtsPerBooking:20,
    checkedAt:new Date().toISOString(),quote:free ? courtQuote(total) : null};
}

// The dev app deliberately enables simulated checkout even with VNPay disabled.
// Use the real production build in memory for this case, without changing the running dev server.
async function productionAssets() {
  const { build } = await import('vite');
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    const { output } = await build({root:fileURLToPath(new URL('../', import.meta.url)),
      mode:'production', logLevel:'warn', build:{write:false}});
    return new Map(output.map(file => ['/' + file.fileName, {
      body:file.type === 'chunk' ? file.code : file.source,
      contentType:file.type === 'chunk' ? 'text/javascript' : file.fileName.endsWith('.css') ? 'text/css' : 'text/html',
    }]));
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
}

async function withApp(role, api, run, {production = false} = {}) {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname));
  const assets = production ? await productionAssets() : null;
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
      if (request.method() !== 'GET') return route.abort();
      const asset = assets?.get(request.isNavigationRequest() ? '/index.html' : url.pathname);
      return asset ? route.fulfill(asset) : route.continue();
    });
    try {
      await run(page);
      assert.deepEqual(pageErrors, [], 'Unexpected browser errors');
    } catch (error) {
      if (pageErrors.length) error.message += `\nBrowser errors: ${pageErrors.join('\n')}`;
      throw error;
    }
  } finally {
    await browser.close();
  }
}

test('Phone inputs keep the leading zero and reject letters, symbols and malformed pastes', {skip}, async () => {
  await withApp('guest', route => json(route, list()), async page => {
    await page.goto(origin + '/register');
    const phone = page.locator('input[name="phone"]');
    await phone.pressSequentially('0a9 +1-2.3e4');
    assert.equal(await phone.inputValue(), '091234');
    const accepted = await phone.evaluate(field => {
      const data = new DataTransfer();
      data.setData('text/plain', '5678x');
      return field.dispatchEvent(new ClipboardEvent('paste', {bubbles:true, cancelable:true, clipboardData:data}));
    });
    assert.equal(accepted, false);
    await phone.pressSequentially('567899');
    assert.equal(await phone.inputValue(), '0912345678');
    assert.equal(await phone.evaluate(field => field.validity.valid), true);
    await phone.fill('1912345678');
    assert.equal(await phone.evaluate(field => field.validity.valid), false);
  });
});

test('Vietnam midnight updates the calendar and invalidates yesterday without reloading', {skip}, async () => {
  await withApp('guest', (route, url) => {
    if (url.pathname.endsWith('/branches')) return json(route, list({branchId:'1',name:'Test'}));
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:'1',name:'Test'}));
    return json(route, list());
  }, async page => {
    await page.clock.install({time:new Date('2026-12-31T16:59:10Z')});
    await page.goto(origin + '/');
    const picker = page.locator('input[type="date"]').first();
    assert.equal(await picker.getAttribute('min'), '2026-12-31');
    await page.clock.fastForward(60000);
    await page.locator('input[type="date"][min="2027-01-01"]').first().waitFor({state:'attached'});
    const typed = page.locator('#hero-date');
    await typed.fill('31/12/2026');
    await typed.blur();
    assert.equal(await typed.evaluate(field => field.validity.valid), false);
    await typed.fill('02/01/2027');
    await typed.blur();
    assert.equal(await typed.evaluate(field => field.validity.valid), true);
    assert.equal(await picker.inputValue(), '2027-01-02');
  });
});

test('Maintenance blocks backdating, reversed hours and whitespace-only reasons', {skip}, async () => {
  await withApp('staff', (route, url) => url.pathname.endsWith('/courts')
    ? json(route, list({courtId:'1', courtCode:'S001'})) : json(route, list()), async page => {
    await page.clock.install({time:new Date('2026-12-31T01:30:00Z')});
    await page.goto(origin + '/ops/maintenance');
    await page.getByRole('checkbox', {name:'S001'}).check();
    const save = page.getByRole('button', {name:'Lập lịch bảo trì', exact:true});
    const date = page.getByLabel(/^Ngày bảo trì/);
    await page.getByLabel('Lý do bảo trì').fill('Sửa lưới');
    assert.equal(await save.isDisabled(), true);
    await date.fill('30/12/2026');
    assert.equal(await save.isDisabled(), true);
    await date.fill('01/01/2027');
    assert.equal(await save.isEnabled(), true);
    await page.getByLabel(/^Kết thúc/).fill('07:00');
    assert.equal(await save.isDisabled(), true);
    await page.getByLabel(/^Kết thúc/).fill('09:00');
    await page.getByLabel('Lý do bảo trì').fill('  ');
    assert.equal(await save.isDisabled(), true);
  });
});

test('Tournament edits preserve milliseconds of unchanged historical dates', {skip}, async () => {
  const event = {tournamentId:'6',branchId:'1',status:'registration_closed',maxTeams:8,matches:[],
    registrationStart:'2020-01-01T01:00:00.123Z',registrationEnd:'2020-01-02T01:00:00.567Z'};
  await withApp('admin', (route, url) => {
    if (url.pathname.endsWith('/branches')) return json(route, list(twoBranches[0]));
    if (url.pathname.endsWith('/tournaments')) return json(route, list(event));
    if (url.pathname.endsWith('/tournaments/6')) return json(route, event);
    return json(route, list());
  }, async page => {
    await page.goto(origin + '/admin/tournaments?branchId=1');
    await page.getByRole('button',{name:'Chỉnh sửa', exact:true}).click();
    await page.locator('textarea').fill('Cúp');
    const sent = page.waitForRequest(r => r.method() === 'PUT' && r.url().endsWith('/tournaments/6'));
    await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    const payload = (await sent).postDataJSON();
    assert.equal(payload.registrationStart, event.registrationStart);
    assert.equal(payload.registrationEnd, event.registrationEnd);
  });
});

test('Recurring preview expires when an omitted session starts', {skip}, async () => {
  const originalSlot = {date:'2027-01-01',startTime:'09:00',endTime:'10:00'};
  await withApp('customer', (route, url) => {
    if (url.pathname.endsWith('/branches')) return json(route, list(twoBranches[0]));
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:'20',name:'Sân chuẩn'}));
    if (url.pathname.endsWith('/preview')) return json(route, {
      occurrences:[{originalSlot,available:false,conflictCode:'COURT_UNAVAILABLE'},
        {originalSlot:{...originalSlot,date:'2027-01-08'},available:true,quote:'50000'}],
      availableCount:1,conflictCount:1,availableTotal:'50000',currency:'VND',
    });
    return json(route, list());
  }, async page => {
    await page.clock.install({time:new Date('2027-01-01T01:59:10Z')});
    const params = new URLSearchParams({branch:'1',courtTypeId:'20',...originalSlot});
    await page.goto(origin + '/recurring/new?' + params);
    await page.getByRole('button',{name:'Kiểm tra lịch'}).click();
    const confirm = page.getByRole('button',{name:'Xác nhận 1 buổi',exact:true});
    assert.equal(await confirm.isEnabled(), true);
    await page.clock.fastForward(60000);
    await page.getByText(/Có buổi đã bắt đầu/).waitFor();
    assert.equal(await confirm.isDisabled(), true);
  });
});

test('Operating hours reject reversed and overlapping slots but allow adjacent slots', {skip}, async () => {
  await withApp('admin', (route, url) => url.pathname.endsWith('/branches')
    ? json(route, list(twoBranches[0])) : json(route, list()), async page => {
    await page.goto(origin + '/admin/branches');
    await page.getByRole('row').filter({hasText:'Chi nhánh A'}).getByText('Giờ hoạt động').click();
    const add = page.getByRole('button', {name:'Thêm khung giờ'}).first();
    const save = page.getByRole('button', {name:'Lưu giờ hoạt động'});
    await add.click();
    await add.click();
    assert.equal(await save.isDisabled(), true);
    const firstClose = page.getByLabel(/^Đóng cửa/).first();
    await firstClose.selectOption('06:00');
    assert.equal(await save.isDisabled(), true);
    await firstClose.selectOption('10:00');
    await page.getByLabel(/^Mở cửa/).last().selectOption('10:00');
    assert.equal(await save.isEnabled(), true);
  });
});

test('Admin price preview refreshes capacity and limits quantity to the latest sample', {skip}, async () => {
  let capacity = 1;
  let freeOnQuote = 3;
  let calls = 0;
  const quantities = [];
  await withApp('admin', (route, url) => {
    if (url.pathname.endsWith('/branches')) return json(route, list(twoBranches[0]));
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:'2', name:'TV2 court type'}));
    if (url.pathname.endsWith('/pricing-readiness')) return json(route, {operatingStatus:'active',courtTypes:[]});
    if (!url.pathname.endsWith('/availability')) return json(route, list());
    const checking = url.searchParams.get('capacityOnly') === 'true';
    const count = Number(url.searchParams.get('courtCount'));
    if (!checking) quantities.push(count);
    const free = checking ? capacity : freeOnQuote;
    return json(route, {...availability(url, free), available:free >= count,
      checkedAt:new Date(Date.now() + ++calls * 100).toISOString(),
      quote:checking || free < count ? null : courtQuote(50000 * count)});
  }, async page => {
    await page.goto(origin + '/admin/prices');
    await page.getByRole('button',{name:'Thử biểu giá',exact:true}).click();
    const preview = page.getByRole('dialog',{name:'Thử biểu giá'});
    const date = preview.getByLabel(/^Ngày chơi/);
    await date.fill(vnDate(nextDate(1)));
    const quantity = preview.getByLabel('Số sân', {exact:true});
    const quoteButton = preview.getByRole('button',{name:'Thử giá',exact:true});
    await quantity.locator('option[value="1"]').waitFor({state:'attached'});
    assert.deepEqual(await quantity.locator('option').allTextContents(), ['1']);
    await quoteButton.click();
    await quantity.locator('option[value="3"]').waitFor({state:'attached'});
    await quantity.selectOption('3');
    freeOnQuote = 2;
    await quoteButton.click();
    await preview.getByText('Không đủ sân trống',{exact:true}).waitFor();
    assert.deepEqual(quantities, [1,3]);
    assert.deepEqual(await quantity.locator('option').allTextContents(), ['1','2']);
    capacity = 3;
    await preview.getByRole('button',{name:'Kiểm tra lại số sân'}).click();
    await quantity.locator('option[value="3"]').waitFor({state:'attached'});
    await preview.getByLabel(/^Kết thúc/).selectOption('11:30');
    await quoteButton.click();
    await preview.getByText('Có sân theo yêu cầu',{exact:true}).waitFor();
    assert.equal(quantities.at(-1), 1);
    const before = calls;
    for (const invalid of [vnDate(nextDate(31)), '32/12/2026', vnDate(nextDate(-1))]) {
      await date.fill(invalid);
      await date.blur();
      assert.equal(await date.evaluate(input => input.validity.valid), false);
      assert.equal(await quoteButton.isDisabled(), true);
    }
    assert.equal(calls, before);
  });
});

test('Customer selects a full open interval and cannot book a sold-out quote', {skip}, async () => {
  const queries = [];
  await withApp('guest', (route, url) => {
    if (url.pathname.endsWith('/branches')) return json(route, list(twoBranches[1]));
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:'7',name:'Sân tiêu chuẩn'}));
    if (!url.pathname.endsWith('/availability')) return route.fulfill({status:404});
    if (url.searchParams.get('view') === 'day') {
      assert.equal(url.searchParams.get('durationMinutes'), '60');
      return json(route, openDay('08:00','12:00'));
    }
    queries.push(Object.fromEntries(url.searchParams));
    return json(route, availability(url, url.searchParams.get('startTime') === '08:00' ? 0 : 2));
  }, async page => {
    const date = nextDate(2);
    await page.goto(origin + '/availability?branch=2&date=' + date);
    const start = page.getByLabel(/^Giờ bắt đầu/);
    const end = page.getByLabel(/^Giờ kết thúc/);
    const search = page.getByRole('button',{name:'Tra cứu sân trống',exact:true});
    const book = page.locator('section').getByRole('button',{name:'Đặt sân',exact:true});
    await start.selectOption('08:00');
    assert.equal(await end.locator('option[value="08:30"]').count(), 0);
    assert.equal(await start.locator('option[value="11:30"]').count(), 0);
    await end.selectOption('09:00');
    await search.click();
    await page.getByText('Hết sân',{exact:true}).waitFor();
    assert.equal(await book.count(), 0);
    await start.selectOption('09:00');
    assert.equal(await search.isDisabled(), true);
    await end.selectOption('10:00');
    await search.click();
    await book.waitFor();
    await page.getByText('Còn 2 sân',{exact:true}).waitFor();
    assert.deepEqual(queries, ['08:00','09:00'].map((startTime,i) => ({
      courtTypeId:'7',date,startTime,endTime:['09:00','10:00'][i],courtCount:'1',
    })));
  });
});

test('hold expiry refresh retries after an error and keeps the Booking drawer and context', {skip}, async () => {
  let watchRefresh = false;
  let failFirstRefresh = true;
  let retryRequests = 0;
  let release;
  const allowResponse = new Promise(resolve => { release = resolve; });
  let contextDate;
  let detailStatus = 'confirmed';
  await withApp('staff', async (route, url) => {
    if (url.pathname.endsWith('/bookings/5')) return json(route, {status:detailStatus, total:'50000'});
    if (!url.pathname.endsWith('/court-schedule')) return route.fulfill({status:404});
    const day = url.searchParams.get('date');
    contextDate ??= day;
    assert.equal(day, contextDate);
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
      await drawer.getByText('Đã check-in', {exact:true}).waitFor();
      // The booking stays checked_in. The allocation switches to in_use in the grid.
      assert.equal(await page.locator('button[title*="Booking BK-000005"]').first().innerText(), 'Chơi');
      assert.equal(await drawer.isVisible(), true);
      assert.equal(await page.getByRole('button', {name:/Booking BK-000006/}).count(), 0);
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
    slot:{date:'2027-01-08',startTime:'09:00',endTime:'10:00'},
    startsAt:'2027-01-08T02:00:00Z',endsAt:'2027-01-08T03:00:00Z',courtCount:1,status,paid:true,collectionMode:'at_venue',
    total:'100000',courtCodes:['S001'],courts:[{courtId:'7',courtCode:'S001',allocationStatus}]});
  await withApp('staff', (route, url) => {
    if (url.pathname === path) {
      assert.equal(url.searchParams.get('date'), booking().slot.date);
      return json(route, list(booking()));
    }
    if (route.request().method() === 'POST') {
      if (url.pathname === path + '/17/check-in') status = 'checked_in';
      else if (url.pathname === path + '/17/start-use') allocationStatus = 'in_use';
      else return route.fulfill({status:404});
      return json(route, booking());
    }
    return json(route, list(twoBranches[0]));
  }, async page => {
    await page.clock.install({time:new Date('2027-01-08T02:02:00Z')});
    await page.goto(origin + '/ops/bookings');
    await page.getByRole('button',{name:'Check-in',exact:true}).click();
    await page.getByRole('dialog',{name:'Check-in'}).getByRole('button',{name:'Check-in',exact:true}).click();
    const row = page.getByRole('row').filter({hasText:'BK-000017'});
    await row.getByText('Đã check-in',{exact:true}).waitFor();
    await row.getByRole('button',{name:'Bàn giao sân',exact:true}).click();
    await page.getByRole('dialog',{name:'Bàn giao sân'}).getByRole('button',{name:'Bàn giao sân',exact:true}).click();
    await row.getByRole('button',{name:'Trả sân sớm',exact:true}).waitFor();
    assert.equal(await row.getByRole('button',{name:'Bàn giao sân'}).count(), 0);
    assert.equal(await row.getByText('Đã check-in',{exact:true}).isVisible(), true);
    assert.equal(allocationStatus, 'in_use');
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

test('Changing branch retains the edited date and interval and reloads court types', {skip}, async () => {
  const calls = [];
  await withApp('guest', (route, url) => {
    if (url.pathname.endsWith('/branches')) return json(route, list(...twoBranches));
    const branch = url.pathname.split('/')[4];
    if (url.pathname.endsWith('/court-types')) return json(route, list({courtTypeId:branch + '0',name:'Sân ' + branch}));
    if (!url.pathname.endsWith('/availability')) return route.fulfill({status:404});
    if (url.searchParams.get('view') === 'day') return json(route, openDay());
    calls.push(url);
    return json(route, availability(url, 3));
  }, async page => {
    const params = new URLSearchParams({branch:'1',date:nextDate(1),startTime:'09:00',endTime:'10:00',courtTypeId:'10',courtCount:'2'});
    await page.goto(origin + '/availability?' + params);
    const date = nextDate(2);
    const day = page.getByLabel(/^Ngày chơi/);
    const start = page.getByLabel(/^Giờ bắt đầu/);
    const end = page.getByLabel(/^Giờ kết thúc/);
    await day.fill(vnDate(date));
    await start.selectOption('11:00');
    await end.selectOption('12:00');
    await page.getByLabel('Chi nhánh', {exact:true}).selectOption('2');
    const type = page.getByLabel('Loại sân', {exact:true});
    await type.locator('option[value="20"]').waitFor({state:'attached'});
    assert.equal(await type.inputValue(), '');
    assert.equal(await type.locator('option[value="10"]').count(), 0);
    assert.equal(await day.inputValue(), vnDate(date));
    await start.locator('option[value="11:00"]:checked').waitFor({state:'attached'});
    assert.equal(await end.inputValue(), '12:00');
    assert.equal(new URL(page.url()).searchParams.has('courtCount'), false);
    await page.getByRole('button',{name:'Tra cứu sân trống',exact:true}).click();
    await page.getByText('Còn 3 sân',{exact:true}).waitFor();
    assert.equal(calls.at(-1).pathname, '/api/v1/branches/2/availability');
    assert.deepEqual(Object.fromEntries(calls.at(-1).searchParams),
      {courtTypeId:'20',date,startTime:'11:00',endTime:'12:00',courtCount:'1'});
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

const selectionId = '8dd4bc77-bd51-420f-b03d-b91457c3fa37';
const secondSelectionId = 'ca2e109c-57fe-454b-abfe-72b46c272512';

test('Home search preserves the selection through login and weekly booking', {skip}, async () => {
  const date = nextDate(2);
  const schedule = {branchId:'2',courtTypeId:'20',date,startTime:'17:00',endTime:'18:30',courtCount:1};
  const quotes = [];
  let saved;
  await withApp('guest', (route, url) => {
    const path = url.pathname;
    if (path.endsWith('/branches')) return json(route, list(...twoBranches));
    if (path.endsWith('/tournaments')) return json(route, list());
    const branch = path.split('/')[4];
    if (path.endsWith('/court-types')) return json(route, list({courtTypeId:branch + '0',name:'Sân ' + branch}));
    if (path.endsWith('/bookings/selections') && route.request().method() === 'POST') {
      saved = route.request().postDataJSON();
      return json(route, {selectionId});
    }
    if (path.endsWith('/bookings/selections/' + selectionId)) return json(route, saved);
    if (path.endsWith('/bookings/selections/' + secondSelectionId)) return json(route, {...schedule,courtTypeId:'10'});
    if (path.endsWith('/bookable-coaches')) return json(route, []);
    if (path.endsWith('/booking-offers')) return json(route, list());
    if (path.endsWith('/loyalty')) return json(route, {vouchers:[]});
    if (path.endsWith('/vnpay/config')) return json(route,{enabled:true});
    if (!path.endsWith('/availability')) return route.fulfill({status:404});
    if (url.searchParams.get('view') === 'day') return json(route, openDay());
    quotes.push(url);
    return json(route, availability(url, 4, 92000));
  }, async page => {
    await page.goto(origin);
    await page.getByLabel('Chi nhánh', {exact:true}).selectOption('2');
    await page.locator('#hero-date').fill(vnDate(date));
    await page.getByRole('button', {name:'Xem khung sân trống & báo giá'}).click();
    await page.waitForURL('**/availability?**');
    await page.getByRole('button', {name:'Tra cứu sân trống',exact:true}).click();
    await page.locator('section').getByRole('button',{name:'Đặt sân',exact:true}).click();
    await page.waitForURL('**/login');
    assert.deepEqual(saved, schedule);
    await page.locator('input[name="identifier"]').fill('browser@example.test');
    await page.locator('input[name="password"]').fill('BrowserFixture123');
    await page.getByRole('button', {name:'Đăng nhập',exact:true}).click();
    await page.waitForURL(origin + '/bookings/new?selection=' + selectionId);
    await page.getByText('Có sân trống',{exact:true}).waitFor();
    const details = page.locator('form dl');
    for (const expected of ['Chi nhánh B', 'Sân 2', vnDate(date), '17:00 – 18:30']) {
      assert.ok((await details.innerText()).includes(expected), expected);
    }
    assert.ok(quotes.length >= 2);
    for (const url of quotes) {
      assert.equal(url.pathname, '/api/v1/branches/2/availability');
      assert.deepEqual(Object.fromEntries(url.searchParams),
        {courtTypeId:'20',date,startTime:'17:00',endTime:'18:30',courtCount:'1'});
    }

    // Recurring booking starts at the search result, not the confirmation screen.
    await page.getByRole('link',{name:'Thay đổi lịch sân'}).click();
    await page.getByRole('button',{name:'Tra cứu sân trống',exact:true}).click();
    await page.getByRole('button',{name:'Đặt lặp theo tuần'}).click();
    await page.waitForURL('**/recurring/new?**');
    await page.getByLabel('Loại sân', {exact:true}).locator('option[value="20"]:checked').waitFor({state:'attached'});
    assert.equal(await page.getByLabel('Chi nhánh', {exact:true}).inputValue(), '2');
    assert.equal(await page.getByLabel(/^Từ ngày/).inputValue(), date);
    assert.equal(await page.getByLabel('Bắt đầu', {exact:true}).inputValue(), '17:00');
    assert.equal(await page.getByLabel('Kết thúc', {exact:true}).inputValue(), '18:30');
    assert.equal(await page.getByLabel('Số sân mỗi buổi').inputValue(), '1');

    await page.goto(origin + '/availability?branch=999');
    await page.getByText('Chi nhánh đã chọn không khả dụng').waitFor();
    const before = quotes.length;
    await page.goto(origin + '/bookings/new?selection=' + secondSelectionId);
    await page.getByText('Lịch đã chọn không còn khả dụng',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Chọn cách thanh toán'}).isDisabled(), true);
    assert.equal(quotes.length, before);
    await page.goto(origin + '/bookings/new?branch=2&courtTypeId=10');
    await page.waitForURL(origin + '/availability');
    assert.equal(await page.getByRole('button',{name:'Tra cứu sân trống',exact:true}).isDisabled(), true);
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
      {link:'Dịch vụ chi nhánh', tab:'Cấu hình giá theo chi nhánh'},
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

function bookingFixture(gatewayEnabled) {
  const first = {branchId:'2',courtTypeId:'20',date:nextDate(2),startTime:'08:00',endTime:'10:00',courtCount:1};
  const selections = new Map([[selectionId, first]]);
  const attempts = [];
  const quotes = [];
  let walletReads = 0;
  function api(route, url) {
    const path = url.pathname;
    const post = route.request().method() === 'POST';
    if (path.endsWith('/branches')) return json(route, list(...twoBranches));
    if (path.endsWith('/court-types')) return json(route, list({courtTypeId:'20',name:'Sân 2'}));
    if (path.endsWith('/bookings/selections') && post) {
      selections.set(secondSelectionId, route.request().postDataJSON());
      return json(route, {selectionId:secondSelectionId});
    }
    if (path.includes('/bookings/selections/')) {
      const saved = selections.get(path.split('/').at(-1));
      return saved ? json(route, saved) : route.fulfill({status:404});
    }
    if (path.endsWith('/bookable-coaches')) return json(route, [{
      coachId:'3',name:'An',bio:'Coach fixture',specialization:'Singles',experienceYears:5,hourlyPrice:'50000.0000',
    }]);
    if (path.endsWith('/booking-offers')) return json(route, list({voucherOfferId:'4',minOrderAmount:'100000'}));
    if (path.endsWith('/loyalty')) {
      walletReads++;
      return json(route, {vouchers:[{voucherId:'5',voucherOfferId:'4',status:'available',discountAmount:'20000'}]});
    }
    if (path.endsWith('/vnpay/config')) return json(route,{enabled:gatewayEnabled});
    if (path.endsWith('/availability')) {
      if (url.searchParams.get('view') === 'day') return json(route, openDay());
      quotes.push(Object.fromEntries(url.searchParams));
      const result = availability(url, 2, 150000);
      if (url.searchParams.has('coachId')) {
        result.coachAvailable = true;
        result.quote = {...courtQuote(150000),courtFee:'100000',coachFee:'50000'};
      }
      return json(route, result);
    }
    if (path.endsWith('/bookings') && post) {
      attempts.push(route.request().postDataJSON());
      const problem = attempts.length === 1 ? {code:'SCHEDULE_CONFLICT'} :
        {code:'STATE_CONFLICT',detail:'HLV không khả dụng trong khoảng giờ đã chọn.'};
      return route.fulfill({status:409,contentType:'application/problem+json',body:JSON.stringify(problem)});
    }
    return route.fulfill({status:404});
  }
  return {api, first, attempts, quotes, get walletReads() { return walletReads; }};
}

test('Booking falls back to at-venue payment when VNPay is disabled', {skip}, async () => {
  const fixture = bookingFixture(false);
  await withApp('customer', fixture.api, async page => {
    await page.goto(origin + '/bookings/new?selection=' + selectionId);
    await page.getByLabel('Voucher trong ví').selectOption('5');
    await page.getByRole('button',{name:'Chọn cách thanh toán'}).click();
    const online = page.getByRole('radio',{name:/Thanh toán online/});
    assert.equal(await online.isDisabled(), true);
    assert.equal(await page.getByRole('radio',{name:/Trả tại sân/}).isChecked(), true);
    await page.getByText('Voucher chỉ áp dụng khi thanh toán online.').waitFor();
    await page.getByRole('button',{name:'Hoàn tất đặt sân'}).click();
    await page.getByText('Khung giờ này vừa có người đặt. Vui lòng chọn giờ khác.', {exact:true}).waitFor();
    assert.deepEqual(fixture.attempts, [{...fixture.first,bookingRequestId:selectionId,
      collectionMode:'at_venue',voucherId:'5',expectedTotal:'150000'}]);
  }, {production:true});
});

test('Booking rechecks coach and voucher after a concurrent court reservation', {skip}, async () => {
  const fixture = bookingFixture(true);
  await withApp('customer', fixture.api, async page => {
    await page.goto(origin + '/bookings/new?selection=' + selectionId);
    for (const [id, start, end] of [[selectionId,'08:30','09:30'],[secondSelectionId,'09:30','10:30']]) {
      await page.getByLabel('Huấn luyện viên',{exact:true}).selectOption('3');
      await page.getByLabel('HLV từ').selectOption(start);
      await page.getByLabel('HLV đến').selectOption(end);
      await page.getByLabel('Voucher trong ví').selectOption('5');
      await page.getByRole('button',{name:'Chọn cách thanh toán'}).click();
      const online = page.getByRole('radio',{name:/Thanh toán online/});
      assert.equal(await online.isEnabled(), true);
      await online.check();
      assert.equal(await online.isChecked(), true);
      const walletBefore = fixture.walletReads;
      const quotesBefore = fixture.quotes.length;
      const reason = id === selectionId ? 'Khung giờ này vừa có người đặt. Vui lòng chọn giờ khác.'
        : 'HLV không khả dụng trong khoảng giờ đã chọn.';
      await page.getByRole('button',{name:'Giữ sân & thanh toán'}).click();
      await page.getByText(reason, {exact:true}).waitFor();
      await page.getByLabel('Voucher trong ví').locator('option[value="5"]:checked').waitFor({state:'attached'});
      assert.ok(fixture.walletReads > walletBefore);
      assert.ok(fixture.quotes.length > quotesBefore);
      assert.deepEqual(fixture.quotes.at(-1), {courtTypeId:'20',date:fixture.first.date,courtCount:'1',
        startTime:id === selectionId ? '08:00' : '09:00',endTime:id === selectionId ? '10:00' : '11:00',
        coachId:'3',coachStartTime:start,coachEndTime:end});
      assert.doesNotMatch(await page.locator('body').innerText(), /HTTP\s*\d{3}|\b409\b/);
      const body = fixture.attempts.at(-1);
      assert.equal(body.bookingRequestId, id);
      assert.equal(body.voucherId,'5');
      assert.equal(body.expectedTotal,'130000.0000');
      assert.equal(body.collectionMode,'online');
      assert.deepEqual(body.coachSlot,{coachId:'3',startTime:start,endTime:end});
      if (id === selectionId) {
        await page.getByRole('link',{name:'Thay đổi lịch sân'}).click();
        await page.getByLabel(/^Giờ bắt đầu/).selectOption('09:00');
        await page.getByLabel(/^Giờ kết thúc/).selectOption('11:00');
        await page.getByRole('button',{name:'Tra cứu sân trống',exact:true}).click();
        await page.locator('section').getByRole('button',{name:'Đặt sân',exact:true}).click();
        await page.waitForURL(origin + '/bookings/new?selection=' + secondSelectionId);
      }
    }
    assert.equal(fixture.attempts.length, 2);
    assert.notEqual(fixture.attempts[0].bookingRequestId,fixture.attempts[1].bookingRequestId);
  });
});
