export function orderTriggered(kind:string,action:string,price:number,trigger:number){
 if(!Number.isFinite(price)||price<=0||!Number.isFinite(trigger)||trigger<=0)return false;
 return kind==='STOP'&&action==='SELL'?price<=trigger:kind==='LIMIT'?(action==='BUY'?price<=trigger:action==='SELL'?price>=trigger:false):false;
}
