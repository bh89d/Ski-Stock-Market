import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nextTickTime} from './timing';
test('multiple workers cannot advance a tick before its persisted deadline',()=>{
  assert.equal(nextTickTime(new Date(10000),new Date(14999),5000),null);
  assert.equal(nextTickTime(new Date(10000),new Date(15000),5000)?.getTime(),15000);
});
test('restart resumes saved game time without simulated offline trades',()=>{
  assert.equal(nextTickTime(new Date(10000),new Date(900000),5000)?.getTime(),900000);
  assert.equal(nextTickTime(new Date(10000),new Date(16000),5000)?.getTime(),15000);
});
