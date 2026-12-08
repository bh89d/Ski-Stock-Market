import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionSamples } from '../src/utils/sessionSamples.ts';
test('new game day excludes previous and untagged samples', () => {
  const rows = [{price:100,gameDay:1,gameTick:1},{price:90,gameDay:2,gameTick:0},{price:70}];
  assert.deepEqual(sessionSamples(rows,2).map(r=>r.price),[90]);
  assert.deepEqual(sessionSamples(rows,3),[]);
});
test('live quotes replace duplicate ticks and remain in game-clock order', () => {
  const rows = [{price:102,gameDay:2,gameTick:12},{price:100,gameDay:2,gameTick:0},{price:103,gameDay:2,gameTick:12}];
  const result = sessionSamples(rows,2);
  assert.deepEqual(result.map(r=>r.price),[100,103]);
  assert.equal(result[0].createdAt,'1970-01-01T09:00:00.000Z');
  assert.equal(result[1].createdAt,'1970-01-01T09:12:00.000Z');
});
