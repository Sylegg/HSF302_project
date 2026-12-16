import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

async function load(name) {
  const source = await readFile(new URL(`../src/pages/tv2/${name}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

test('capacity uses the latest backend sample when courts free up or get taken', async () => {
  const { latestCapacity, selectCourtQuantity } = await load('availabilityState');
  const first = { availableCourtCount: 1, maxCourtsPerBooking: 20, checkedAt: '2026-12-12T03:00:00Z' };
  const increased = { ...first, availableCourtCount: 3, checkedAt: '2026-12-12T03:00:02Z' };
  const decreased = { ...first, availableCourtCount: 2, checkedAt: '2026-12-12T03:00:03Z' };
  assert.deepEqual(selectCourtQuantity(latestCapacity(first, increased), '3'), { maxCount: 3, count: 3 });
  assert.deepEqual(selectCourtQuantity(latestCapacity(decreased, increased), '3'), { maxCount: 2, count: 2 });
  assert.deepEqual(selectCourtQuantity({ ...increased, availableCourtCount: 21 }, '21'), { maxCount: 20, count: 20 });
});

test('background refresh keeps a selected drawer and uses fresh allocation data', async () => {
  const { reconcileScheduleSelection } = await load('scheduleState');
  const court = { courtId: '7', courtCode: 'S001' };
  const held = { allocationId: '11', courtId: '7', bookingId: '5', status: 'held' };
  const selected = { court, time: '09:00', allocation: held };
  const confirmed = { ...held, status: 'allocated' };
  const schedule = { courts: [court], allocations: [confirmed] };
  assert.deepEqual(reconcileScheduleSelection(selected, schedule),
    { court, time: '09:00', allocation: confirmed });
  assert.equal(reconcileScheduleSelection(selected, {...schedule, allocations: []}), null);
});

test('a selected empty cell closes when it was taken during refresh', async () => {
  const { reconcileScheduleSelection } = await load('scheduleState');
  const court = { courtId: '7', courtCode: 'S001', courtStatus: 'active' };
  const selected = { court, time: '09:00' };
  const schedule = { courts:[court], operatingStatus:'active', dayStartsAt:'2026-12-11T17:00:00Z',
    hours:[{openTime:'09:00',closeTime:'09:15'},{openTime:'09:15',closeTime:'10:00'}], allocations:[] };
  assert.equal(reconcileScheduleSelection(selected, schedule)?.time, '09:00');
  const taken = {courtId:'7', startsAt:'2026-12-12T02:15:00Z', endsAt:'2026-12-12T03:00:00Z'};
  assert.equal(reconcileScheduleSelection(selected, {...schedule, allocations:[taken]}), null);
});

test('a delayed schedule response does not add another hold interval to the countdown', async () => {
  const { backendTime, holdRefreshRemaining } = await load('scheduleState');
  const sample = { requestedAt: 100, receivedAt: 1600 };
  const checkedAt = '2026-12-12T03:00:00.000Z';
  const origin = Date.parse(checkedAt);
  assert.equal(backendTime(checkedAt, sample, sample.receivedAt), origin + 750);
  assert.equal(holdRefreshRemaining(origin + 4000, checkedAt, sample, sample.receivedAt), 2500);
  assert.ok(holdRefreshRemaining(origin + 500, checkedAt, sample, sample.receivedAt) < 0);
});

test('a selected offer lowers the quoted total only when the order still qualifies', async () => {
  const { quoteWithDiscount } = await load('priceGroups');
  assert.deepEqual(quoteWithDiscount('150000.0000', '20000.0000', '100000.0000'), {
    payable: '130000.0000', applied: true, reason: null,
  });
  assert.equal(quoteWithDiscount('90000.0000', '20000.0000', '100000.0000').applied, false);
  assert.equal(quoteWithDiscount('150000.0000', '150000.0000', '0').applied, false);
  assert.equal(quoteWithDiscount('150000', '20000', '0').payable, '130000.0000');
});

test('one hour at the same price is one line without mutating the quote', async () => {
  const { groupCourtPrices } = await load('priceGroups');
  const blocks = [
    {startTime:'12:30', endTime:'13:00', courtCount:1, unitPrice:'45000', amount:'45000'},
    {startTime:'13:00', endTime:'13:30', courtCount:1, unitPrice:'45000.0000', amount:'45000'},
  ];
  assert.deepEqual(groupCourtPrices(blocks), [{...blocks[0], endTime:'13:30', amount:'90000.0000'}]);
  assert.equal(blocks[0].endTime, '13:00');
});

test('peak pricing, gaps and changes in court count keep separate lines', async () => {
  const { groupCourtPrices } = await load('priceGroups');
  const blocks = [
    {startTime:'16:30', endTime:'17:00', courtCount:1, unitPrice:'45000', amount:'45000'},
    {startTime:'17:00', endTime:'17:30', courtCount:1, unitPrice:'70000', amount:'70000'},
    {startTime:'17:30', endTime:'18:00', courtCount:2, unitPrice:'70000', amount:'140000'},
    {startTime:'18:00', endTime:'18:30', courtCount:2, unitPrice:'70000', amount:'140000'},
    {startTime:'19:00', endTime:'19:30', courtCount:2, unitPrice:'70000', amount:'140000'},
  ];
  assert.deepEqual(groupCourtPrices(blocks).map(r => [r.endTime, r.amount]),
    [['17:00','45000'], ['17:30','70000'], ['18:30','280000.0000'], ['19:30','140000']]);
});
