import type {NewsEvent} from './events';
type SectorStory={industry:string;headline:string;reason:string;direction:number};
export function sectorStory(event:SectorStory|undefined,industry:string):NewsEvent|undefined{
 if(!event||event.industry!=='ALL'&&event.industry!==industry)return;
 let direction=event.direction,strength=1.2,reason=event.reason;
 if(event.industry==='ALL'){
  strength=['FOOD','HEALTHCARE'].includes(industry)?.6:['TECHNOLOGY','MEDIA','RESORT'].includes(industry)?1.4:1;
  reason+=strength<1?' Essential-service demand may cushion this sector.':strength>1?' This sector is particularly sensitive to discretionary spending and investment.':'';
  if(event.headline==='Fuel prices surge'){
   direction=industry==='ENERGY'?1:-1;strength=industry==='ENERGY'||industry==='TRANSPORT'?1.4:.6;
   reason=industry==='ENERGY'?'Higher power prices may improve producer revenues, although storage and equipment costs remain a risk.':industry==='TRANSPORT'?'Carriers face higher fuel bills and may struggle to pass all costs to customers.':'Higher delivery and energy bills put pressure on operating margins.';
  }
 }
 return {headline:event.headline,reason,direction,strength,durationTicks:strength>1?40:20,scope:event.industry==='ALL'?'MARKET':'SECTOR'};
}
export function followUp(previous:{id:string;headline:string;direction:number;scope:string;gameDay:number|null}|undefined,companyName:string,day:number,cooldown:number,random=Math.random):NewsEvent|undefined{
 if(!previous||previous.scope==='FOLLOW_UP'||previous.gameDay!==day||cooldown!==1||random()>.6)return;
 const confirmed=random()<.55;
 const direction=confirmed?previous.direction:-previous.direction;
 const outcome=confirmed?(direction>0?'Early progress holds up':'The setback lasts longer than expected'):(direction>0?'A recovery plan gains traction':'Early optimism meets execution problems');
 return {headline:`${companyName}: ${outcome.toLowerCase()}`,reason:`Following "${previous.headline}", ${outcome.toLowerCase()}. The latest update changes the outlook, but does not guarantee a price move.`,direction,strength:.8,durationTicks:20,scope:'FOLLOW_UP',parentEventId:previous.id};
}
