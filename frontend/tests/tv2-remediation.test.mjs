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
