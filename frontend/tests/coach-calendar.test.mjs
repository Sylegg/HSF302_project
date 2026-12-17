import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';

const source=await readFile(new URL('../src/pages/coachCalendar.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {period,timeline,layout,finish}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
const row=(a,b)=>({starts:'2026-12-18T'+a,ends:'2026-12-18T'+b});

test('Monday weeks cross year boundaries and February supports leap days',()=>{
  assert.deepEqual(period('week','2027-01-03'),['2026-12-28','2027-01-03']);
  assert.deepEqual(period('month','2028-02-14'),['2028-02-01','2028-02-29']);
  assert.deepEqual(period('day','2026-12-18'),['2026-12-18','2026-12-18']);
});
test('half hours remain continuous within a lesson, long gaps fold, midnight ends the day',()=>{
  const rows=[row('09:00','10:30'),row('17:00','18:00')];
  const ticks=timeline(rows,795,false);
  assert.deepEqual(ticks.filter(t=>t>=540&&t<630),[540,570,600]);
  assert.ok(ticks.includes(780)&&!ticks.includes(690));
  assert.equal(timeline([],null,true).length,48);
  assert.equal(finish({starts:rows[0].starts,ends:'2026-12-19T00:00'}),1440);
});
test('overlap shares lanes while back-to-back lessons regain full width',()=>{
  const blocks=layout([row('10:30','11:30'),row('09:30','10:30'),row('09:00','10:00')]);
  assert.deepEqual(blocks.map(b=>[b.lane,b.count]),[[0,2],[1,2],[0,1]]);
});
