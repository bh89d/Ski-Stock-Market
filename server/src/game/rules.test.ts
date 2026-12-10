import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decideBot,orderImpact,validateOrder,valuationBias} from './rules';
test('bots retain stable differing valuations and respect allocation budgets',()=>{
 assert.equal(valuationBias('a'),valuationBias('a'));
 assert.notEqual(valuationBias('a'),valuationBias('b'));
 for(let i=0;i<100;i++)assert.ok(valuationBias(String(i))>=.8&&valuationBias(String(i))<=1.2);
 assert.equal(decideBot('News follower',100,100,0,1,100,9,()=>0),null);
 assert.equal(decideBot('Value',80,100,0,0,1000,10,()=>0),null);
 assert.equal(decideBot('Value',80,100,0,0,1000,0,()=>0)?.action,'BUY');
});
test('news bots follow events, contrarians oppose them, cautious orders stay small',()=>{
 assert.equal(decideBot('News follower',100,100,0,1,1000,10,()=>0)?.action,'BUY');
 assert.equal(decideBot('News follower',100,100,0,-1,1000,10,()=>0)?.action,'SELL');
 assert.equal(decideBot('Contrarian',100,100,0,1,1000,10,()=>0)?.action,'SELL');
 assert.equal(decideBot('Cautious',100,100,0,1,1000,10,()=>0)?.quantity,1);
 assert.equal(decideBot('News follower',100,100,0,0,1000,10,()=>0),null);
});
test('bots cannot overspend, short-sell, or create inventory on a round trip',()=>{
 assert.equal(decideBot('News follower',100,100,0,1,99,0,()=>0),null);
 assert.equal(decideBot('News follower',100,100,0,-1,1000,0,()=>0),null);
 const buy=decideBot('News follower',100,100,0,1,1000,0,()=>0)!;
 const sell=decideBot('News follower',100,100,0,-1,buy.cash,buy.shares,()=>0)!;
 assert.equal(sell.cash,1000);assert.equal(sell.shares,0);
});
test('bot pressure is bounded, and invalid player quantities are rejected',()=>{
 assert.equal(orderImpact(100000),.003);assert.equal(orderImpact(-100000),-.003);
 assert.equal(orderImpact(0),0);
 for(const n of [0,-1,1.2,Infinity,NaN,'2',null,1000001])assert.equal(validateOrder(n),false);
 assert.equal(validateOrder(2),true);
});
