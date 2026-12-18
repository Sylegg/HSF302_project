import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/pages/coachEarnings.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {dailyClose,earnings,status,estimate,inHistory}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
const upcoming={sessionState:'confirmed',collected:1,forecast:700000,earned:null,fee:1000000,paid:0,locked:0,done:0};
const invalid={...upcoming,sessionState:'completed',done:1,minutes:0,timeIssue:'invalid'};
const taught={...invalid,minutes:60,earned:700000,timeIssue:null};

test('daily close includes eligible changes once and excludes locked or unrelated sessions',()=>{
  const day='2026-12-18';
  const row={...taught,id:'1',starts:day+'T10:00'};
  const rows=[row,{...row,id:'2',starts:'2026-12-19T10:00'},{...row,id:'3',locked:700000},
    {...row,id:'4',earned:null},{...row,id:'5',paid:700000},{...row,id:'6',pending:1}];
  assert.deepEqual(dailyClose(rows,day,{}).payload.lines,{'1':700000});
  const draft={'4':{amount:'750000',reason:'ok'}};
  const {payload}=dailyClose(rows,day,draft);
  assert.equal(payload.expected,1450000);
  assert.equal(payload.reviews.length,1);
  assert.equal(dailyClose([{...row,locked:700000},...rows.slice(1)],day,draft).payload.expected,750000);
  assert.equal(dailyClose(rows,day,{'1':{amount:'750000',reason:''}}).invalid,true);
});

test('invalid times and overdue legacy sessions require review without credit',()=>{
  const old={...upcoming,overdue:1,forecast:null};
  assert.equal(inHistory(old),true);
  assert.equal(inHistory(upcoming),false);
  assert.equal(status(old),'Quá giờ');
  assert.equal(status(invalid),'Cần đối soát');
  assert.deepEqual(earnings([old,old,invalid]),{completed:1,minutes:0,paid:0,earned:0,gross:1000000,
    outstanding:0,review:700000,missing:2,reviewCount:3,forecast:0});
});

test('early finish is provisional until approval, payment is counted once',()=>{
  const early={...invalid,minutes:30,timeIssue:'early',suggested:350000};
  assert.equal(earnings([early]).review,350000);
  assert.equal(earnings([early]).outstanding,0);
  const approved={...early,earned:350000,locked:350000};
  assert.equal(status(approved),'Đã chốt');
  const result=earnings([upcoming,approved,{...taught,paid:700000}]);
  assert.equal(result.earned,1050000);
  assert.equal(result.paid,700000);
  assert.equal(result.outstanding,350000);
  assert.equal(result.forecast,700000);
});

test('locked dispute keeps adjusted amount without reopening payment',()=>{
  const held={...invalid,disputed:1,locked:750000,starts:'2026-12-18T09:00',id:'6'};
  assert.equal(earnings([held]).missing,0);
  assert.equal(status(held),'Tạm giữ');
  assert.equal(estimate(held),null);
  assert.equal(earnings([held]).earned,750000);
  assert.equal(earnings([held]).outstanding,750000);
  assert.equal(dailyClose([held],'2026-12-18',{}).payload.expected,0);
});

test('early finish reports elapsed minutes before checkout and stays in history',()=>{
  const early={...invalid,done:0,minutes:30,timeIssue:null,suggested:350000};
  assert.equal(status(early),'Chờ trả sân');
  assert.equal(estimate(early),350000);
  assert.equal(inHistory(early),true);
  assert.equal(earnings([early]).minutes,30);
  assert.equal(earnings([early]).earned,0);
});

test('refunds, cancellation and disputes cannot create a second payment',()=>{
  assert.equal(estimate({...invalid,refunds:1}),null);
  assert.equal(estimate({...invalid,pending:1}),null);
  assert.equal(status({...invalid,disputed:1}),'Đang kiểm tra');
  assert.equal(earnings([{...invalid,paid:700000,refunds:1}]).outstanding,0);
  assert.equal(earnings([{...taught,earned:400000,paid:700000}]).outstanding,-300000);
  assert.equal(status({...upcoming,sessionState:'cancelled',earned:0}),'Không tính');
});