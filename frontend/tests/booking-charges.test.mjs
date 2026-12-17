import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/pages/bookingCharges.ts', import.meta.url), 'utf8');
const {outputText} = ts.transpileModule(source, {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {bookingCharges} = await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
const main = {id:'98',type:'main',bookingId:'97',branchId:'1',totalDue:1180000,paidAmount:1180000,refundedAmount:0};
const extra = {...main,id:'99',type:'supplementary',totalDue:80000,paidAmount:0};

test('includes the active order once and excludes unrelated or cancelled orders',()=>{
  const summary=bookingCharges(main,[main,extra,{...extra,id:'100',bookingId:'98'},
    {...extra,id:'101',branchId:'2'},{...extra,id:'102',orderStatus:'cancelled'}]);
  assert.deepEqual(summary,{rows:[main,extra],total:1260000,paid:1180000,refunded:0,unpaid:80000,pending:false});
});

test('refunds do not reopen debt and unverified collections are flagged',()=>{
  const summary=bookingCharges(extra,[{...main,refundedAmount:90000},extra]);
  assert.equal(summary.unpaid,80000);
  assert.equal(summary.refunded,90000);
  assert.equal(summary.rows[0].id,'98');
  assert.equal(bookingCharges(main,[{...extra,collectionUnverified:true}]).pending,true);
  assert.equal(bookingCharges(main,[main]),null);
});
