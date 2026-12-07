import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCandles } from '../src/utils/candles.ts';
import { movementClass, signed } from '../src/utils/priceDisplay.ts';

const sample = (minute, price) => ({ createdAt: `2026-12-07T10:${String(minute).padStart(2, '0')}:00Z`, price });
test('OHLC uses chronological recorded samples, not input order', () => {
  const candles = toCandles([sample(4, 102), sample(0, 100), sample(2, 95), sample(1, 110)], 300000);
  assert.deepEqual(candles[0], { time: Date.parse(sample(0, 0).createdAt), open: 100, high: 110, low: 95, close: 102, samples: 4 });
});
test('empty intervals are not filled and boundaries begin new candles', () => {
  const candles = toCandles([sample(0, 100), sample(5, 105), sample(20, 90)], 300000);
  assert.equal(candles.length, 3);
  assert.equal(candles[2].time - candles[1].time, 15 * 60000);
  assert.equal(candles[2].open, candles[2].close);
});
test('invalid samples are ignored; invalid intervals rejected', () => {
  assert.deepEqual(toCandles([sample(0, NaN), sample(1, -1), { createdAt: 'bad', price: 100 }], 300000), []);
  assert.throws(() => toCandles([], 0));
});
test('gains, losses, and unchanged values have distinct semantics', () => {
  assert.equal(movementClass(1), 'gain');
  assert.equal(movementClass(-1), 'loss');
  assert.equal(movementClass(0), 'neutral');
  assert.equal(signed(1), '+1.00');
  assert.equal(signed(-1), '-1.00');
});
