import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameTime, liveClock} from '../src/utils/liveClock.ts';
const clock={currentMarketTick:500,currentPhase:'CLOSED',currentTime:'2026-12-08T00:00:00Z',serverTime:'2026-12-08T00:00:00Z',tickMs:5000};
test('clock continues overnight and returns to 9am at next opening',()=>{
 assert.equal(gameTime(0),'09:00 AM'); assert.equal(gameTime(420),'04:00 PM');
 assert.notEqual(gameTime(500),gameTime(510)); assert.equal(gameTime(600),'09:00 AM');
});
test('countdown advances each second without changing authoritative phase',()=>{
 assert.equal(liveClock(clock,0).countdown,'8m 25s');
 assert.equal(liveClock(clock,1000).countdown,'8m 24s');
 assert.equal(liveClock({...clock,currentMarketTick:600},5000).waiting,true);
 assert.equal(liveClock({...clock,currentMarketTick:600},5000).closed,true);
});
test('stalled engine is flagged even with successful polling',()=>{
 assert.equal(liveClock({...clock,serverTime:'2026-12-08T00:01:00Z'},0).stale,true);
 assert.equal(liveClock(clock,25000).stale,true);
 assert.equal(liveClock({...clock,tickMs:10000},1000).countdown,'16m 49s');
});
