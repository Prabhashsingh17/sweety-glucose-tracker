import test from 'node:test';
import assert from 'node:assert/strict';
import {readingError,validDate,reportRange} from '../server/domain.js';
const today='2026-12-23';
const good={date:today,slot:'lunch',value:100};
test('ISO date validation rejects nonexistent dates',()=>{
 assert.equal(validDate('2026-02-29'),false);assert.equal(validDate('2024-02-29'),true);assert.equal(validDate('2026-13-01'),false);
});
test('valid reading and inclusive bounds',()=>{for(const value of [40,100,600])assert.equal(readingError({...good,value},today),null)});
test('rejects missing, fractional and out-of-range values',()=>{for(const value of [null,undefined,'',39,601,100.5,'100'])assert.ok(readingError({...good,value},today))});
test('rejects invalid slot and future date',()=>{assert.ok(readingError({...good,slot:'midnight'},today));assert.ok(readingError({...good,date:'2026-12-24'},today));});
test('daily and MTD include selected date only',()=>{assert.deepEqual(reportRange('daily','2026-10-15'),['2026-10-15','2026-10-15']);assert.deepEqual(reportRange('month-to-date','2026-10-15'),['2026-10-01','2026-10-15']);});
test('previous month handles year rollover and leap day',()=>{assert.deepEqual(reportRange('previous-month','2026-01-10'),['2025-12-01','2025-12-31']);assert.deepEqual(reportRange('previous-month','2024-03-17'),['2024-02-01','2024-02-29']);});
