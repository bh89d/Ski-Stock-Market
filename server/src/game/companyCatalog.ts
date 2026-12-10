import type {Prisma,industryType} from '@prisma/client';
// Fictional businesses. Reference prices and fundamentals apply only at listing.
const rows:[string,string,industryType,string,number,number,number,number,string][]=[
 ['AlpineEdge Equipment','ALB','EQUIPMENT','Precision skis and bindings for competitive athletes.',120,.004,250,80,'2005-03-15'],
 ['FrostWear Apparel','FRW','APPAREL','Technical winter layers sold through specialist retailers.',95,.004,180,65,'2010-09-22'],
 ['SummitPeak Resorts','SMP','RESORT','Established mountain resorts with hotels and lift passes.',300,.0025,500,150,'1998-01-12'],
 ['SkyLift Infrastructure','SKL','INFRASTRUCTURE','Cable cars, lift upgrades and mountain construction.',180,.0035,250,80,'2002-06-30'],
 ['SnowLogic Technologies','SNT','TECHNOLOGY','Connected slope sensors and digital resort operations.',150,.007,220,75,'2015-11-05'],
 ['TrailForge Rentals','TFR','EQUIPMENT','Affordable equipment rentals, repairs and refurbished gear.',35,.003,48,22,'2012-05-10'],
 ['LoopThread Collective','LTC','APPAREL','Recycled outdoor clothing with a direct-to-customer model.',48,.006,65,28,'2019-08-04'],
 ['WildNest Escapes','WNE','RESORT','Small eco-lodges offering hiking, wellness and all-season stays.',72,.005,95,32,'2016-04-12'],
 ['StoneBridge Waterworks','SBW','INFRASTRUCTURE','Water treatment and utility maintenance for growing towns.',110,.002,310,92,'1994-07-21'],
 ['Aurora Robotics','ARB','TECHNOLOGY','Early-stage inspection drones and warehouse automation.',62,.009,145,18,'2022-03-08'],
 ['Sunfield Renewables','SFR','ENERGY','Solar farms and long-term clean-power contracts.',85,.004,420,105,'2011-06-14'],
 ['VoltNest Storage','VNS','ENERGY','Grid-scale batteries competing for utility contracts.',44,.008,190,37,'2020-09-16'],
 ['ValleyLink Rail','VLR','TRANSPORT','Regional passenger rail and dependable commuter routes.',125,.0025,760,210,'1988-02-01'],
 ['SwiftCrate Logistics','SCL','TRANSPORT','Time-sensitive deliveries and refrigerated freight.',56,.0055,160,88,'2014-10-19'],
 ['HarvestTable Foods','HTF','FOOD','Everyday packaged foods supplied to supermarkets.',28,.002,115,96,'1999-01-18'],
 ['MycoBite Labs','MBL','FOOD','A young producer of mushroom-based meat alternatives.',22,.009,42,9,'2023-05-06'],
 ['ClearPath Clinics','CPC','HEALTHCARE','Community clinics and routine diagnostic services.',98,.0025,340,132,'2004-11-09'],
 ['HelixTrail Biotech','HTB','HEALTHCARE','Experimental diagnostics with milestone-driven research.',38,.01,130,12,'2021-04-22'],
 ['Campfire Studios','CFS','MEDIA','Independent games and animation driven by hit releases.',67,.0075,175,54,'2013-07-07'],
 ['LocalWave Network','LWN','MEDIA','Local radio, community news and subscription publishing.',19,.003,35,24,'1996-12-03'],
];
export const companyCatalog=rows.map(([companyName,tickerSymbol,industry,description,basePrice,volatility,worth,revenue,establishedAt])=>({companyName,tickerSymbol,industry,description,basePrice,volatility,netWorth:worth*1e6,annualRevenue:revenue*1e6,establishedAt,riskProfile:volatility<=.0035?'Steady':volatility<=.006?'Balanced':'Adventurous'}));
export async function ensureCompanies(tx:Prisma.TransactionClient){
 for(const item of companyCatalog){
  const {tickerSymbol,basePrice,volatility,...profile}=item;
  const company=await tx.company.upsert({where:{companyName:item.companyName},update:{},create:{...profile,establishedAt:new Date(item.establishedAt)}});
  if(!company.description)await tx.company.update({where:{companyId:company.companyId},data:{description:item.description}});
  const stock=await tx.stock.upsert({where:{companyId:company.companyId},update:{},create:{companyId:company.companyId,tickerSymbol,basePrice,currentPrice:basePrice,previousClose:basePrice,dayHigh:basePrice,dayLow:basePrice,allTimeHigh:basePrice,allTimeLow:basePrice}});
  const active=await tx.activeStock.upsert({where:{stockId:stock.stockId},update:{},create:{stockId:stock.stockId,volatility,liquidityFactor:1,regime:'SIDE',regimeTicksLeft:60,drift:0,volatilityMultiplier:1,lastShockAt:new Date(0),momentumCounter:0,lastReturn:0}});
  const riskProfile=active.volatility<=.0035?'Steady':active.volatility<=.006?'Balanced':'Adventurous';
  if(company.riskProfile!==riskProfile)await tx.company.update({where:{companyId:company.companyId},data:{riskProfile}});
 }
}
