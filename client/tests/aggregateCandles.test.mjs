import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aggregateCandles} from '../src/utils/candles.ts';
test('higher intervals preserve real extrema and add execution volumes',()=>{
 const rows=[{time:0,open:100,high:120,low:95,close:110,samples:5,volume:40,trades:10},{time:300000,open:110,high:115,low:90,close:93,samples:5,volume:30,trades:8},{time:900000,open:93,high:94,low:92,close:94,samples:1,volume:0,trades:0}];
 const result=aggregateCandles(rows,900000);
 assert.deepEqual(result[0],{time:0,open:100,high:120,low:90,close:93,samples:10,volume:70,trades:18});
 assert.equal(result[1].volume,0);
 assert.equal(result.length,2);
});
test('rebucketing does not fabricate missing candles or mutate the input',()=>{
 const rows=[{time:0,open:100,high:100,low:100,close:100,samples:1,volume:0,trades:0},{time:3600000,open:101,high:102,low:101,close:102,samples:1,volume:5,trades:1}];
 const before=JSON.stringify(rows);
 assert.equal(aggregateCandles(rows,300000).length,2);
 assert.equal(JSON.stringify(rows),before);
 assert.throws(()=>aggregateCandles(rows,60000));
});
