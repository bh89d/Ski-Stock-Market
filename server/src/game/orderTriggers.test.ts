import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderTriggered} from './orderTriggers';
test('limits respect their price and stops trigger through a gap',()=>{
 assert.equal(orderTriggered('LIMIT','BUY',101,100),false);
 assert.equal(orderTriggered('LIMIT','BUY',99,100),true);
 assert.equal(orderTriggered('LIMIT','SELL',99,100),false);
 assert.equal(orderTriggered('LIMIT','SELL',100,100),true);
 assert.equal(orderTriggered('STOP','SELL',90,100),true);
 assert.equal(orderTriggered('STOP','SELL',101,100),false);
 assert.equal(orderTriggered('STOP','BUY',90,100),false);
 assert.equal(orderTriggered('LIMIT','BUY',NaN,100),false);
});
