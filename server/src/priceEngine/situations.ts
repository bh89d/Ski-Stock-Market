type Headline={headline:string;reason:string};
const pairs:Record<string,[string,string,string,string]>={
 EQUIPMENT:['New gear wins a design award','Repair subscriptions gain customers','A binding batch is recalled','Factory tooling breaks down'],
 APPAREL:['A recycled fabric line sells out','A major retailer stocks the new collection','A fabric shipment fails quality checks','Unsold seasonal stock needs discounting'],
 RESORT:['A festival fills rooms midweek','An all-season trail opens early','A local access road closes temporarily','A booking-system outage causes cancellations'],
 INFRASTRUCTURE:['A multi-year maintenance contract is signed','A delayed permit receives approval','A construction site needs extra safety work','A project runs over its materials budget'],
 TECHNOLOGY:['A pilot customer signs a full contract','An automation tool passes field trials','A software rollout needs an urgent patch','A key customer postpones renewal'],
 ENERGY:['A utility signs a long-term power agreement','A storage installation beats efficiency targets','A grid connection misses its deadline','A component inspection delays commissioning'],
 TRANSPORT:['A new route attracts repeat customers','Better routing cuts empty journeys','Fuel costs squeeze route margins','A maintenance backlog reduces capacity'],
 FOOD:['A supermarket expands shelf space','A new recipe gains repeat buyers','An ingredient shipment is rejected','A packaging issue prompts a product withdrawal'],
 HEALTHCARE:['A diagnostic service wins a provider contract','A research milestone clears independent review','A study needs more participants','A device submission needs additional evidence'],
 MEDIA:['A new release becomes a surprise hit','Subscription renewals beat expectations','A flagship release slips to next quarter','An advertising client cuts its campaign'],
};
const reasons:Record<string,string[]>={
  "EQUIPMENT": [
    "Award publicity draws dealers, but scaling production will cost money.",
    "Recurring repair fees improve visibility beyond seasonal gear sales.",
    "Refunds and replacement bindings add costs and damage customer trust.",
    "Idle tooling slows deliveries while repair bills increase."
  ],
  "APPAREL": [
    "Sell-through reduces markdown risk, though fabric supply limits restocking.",
    "Shelf access expands sales reach but the retailer takes a margin.",
    "Rejected fabric delays production and requires replacement sourcing.",
    "Discounts clear inventory at the expense of gross margins."
  ],
  "RESORT": [
    "Midweek bookings improve occupancy during normally quiet periods.",
    "Earlier trail access adds visitor days beyond the snow season.",
    "Access disruption reduces arrivals even where resort facilities stay open.",
    "Failed reservations trigger refunds and lost repeat bookings."
  ],
  "INFRASTRUCTURE": [
    "Recurring maintenance payments improve visibility without a new megaproject.",
    "Approval releases a stalled construction schedule and delayed payments.",
    "Safety remediation adds costs before work can resume.",
    "Higher materials bills erode the margin on fixed-price work."
  ],
  "TECHNOLOGY": [
    "A pilot converts into contracted revenue, although integration costs remain.",
    "Field results reduce adoption risk and support customer demonstrations.",
    "Emergency fixes divert engineering capacity and may delay new sales.",
    "A delayed renewal weakens near-term recurring revenue visibility."
  ],
  "ENERGY": [
    "Contracted power sales reduce exposure to volatile spot demand.",
    "Higher storage efficiency improves the economics of future deployments.",
    "Without a grid connection, completed capacity cannot start earning revenue.",
    "Extra inspections postpone operation and tie up construction funding."
  ],
  "TRANSPORT": [
    "Repeat demand improves route utilization, though expansion adds costs.",
    "Fewer empty trips improve revenue per vehicle and reduce fuel waste.",
    "Fuel expenses rise faster than fares and freight rates can adjust.",
    "Unavailable vehicles restrict bookings while repair costs accumulate."
  ],
  "FOOD": [
    "More shelf space increases visibility but requires reliable deliveries.",
    "Repeat purchases suggest demand extends beyond initial promotional offers.",
    "Rejected ingredients force replacement purchases and interrupt production.",
    "Withdrawals create refunds, replacement costs and retailer uncertainty."
  ],
  "HEALTHCARE": [
    "A provider agreement creates demand, subject to staffing capacity.",
    "Independent review reduces research uncertainty, but does not guarantee approval.",
    "Slower enrollment extends the study timeline and operating costs.",
    "Additional evidence requirements delay submission and increase testing costs."
  ],
  "MEDIA": [
    "Audience interest boosts near-term sales, but repeat success is uncertain.",
    "Better retention improves predictable subscription income.",
    "A release delay postpones sales while development expenses continue.",
    "Reduced campaign spending directly cuts expected advertising revenue."
  ]
};
export const companySituations:Record<string,{positive:Headline[];negative:Headline[]}>=Object.fromEntries(Object.entries(pairs).map(([industry,titles])=>[industry,{
 positive:titles.slice(0,2).map((headline,i)=>({headline,reason:reasons[industry][i]})),
 negative:titles.slice(2).map((headline,i)=>({headline,reason:reasons[industry][i+2]})),
}]));
export const additionalSectorSituations=[
 {industry:'ALL',headline:'Fuel prices surge',reason:'Energy costs rise across the economy, with different effects for producers and consumers.',direction:-1},
 {industry:'ENERGY',headline:'Clean-power tenders expand',reason:'Utilities invite more bids for renewable generation and storage.',direction:1},
 {industry:'ENERGY',headline:'Grid equipment supply tightens',reason:'Transformer and battery-component delays slow energy projects.',direction:-1},
 {industry:'TRANSPORT',headline:'Travel and freight demand rebounds',reason:'More journeys and shipments improve transport capacity use.',direction:1},
 {industry:'TRANSPORT',headline:'Storms disrupt transport corridors',reason:'Route closures raise costs and delay deliveries across carriers.',direction:-1},
 {industry:'FOOD',headline:'A strong harvest eases ingredient costs',reason:'Greater crop supply offers relief to food producers.',direction:1},
 {industry:'FOOD',headline:'Crop shortages raise ingredient prices',reason:'Poor yields increase input costs across food manufacturers.',direction:-1},
 {industry:'HEALTHCARE',headline:'Community-care funding expands',reason:'New service budgets support clinics and diagnostic providers.',direction:1},
 {industry:'HEALTHCARE',headline:'New evidence standards slow approvals',reason:'Additional documentation raises development costs across healthcare.',direction:-1},
 {industry:'MEDIA',headline:'Audience spending strengthens',reason:'Subscriptions and entertainment purchases improve across publishers.',direction:1},
 {industry:'MEDIA',headline:'Advertising budgets contract',reason:'Advertisers cut spending, pressuring media revenues.',direction:-1},
 {industry:'ALL',headline:'Business confidence improves',reason:'Stronger demand expectations encourage investment across the market.',direction:1},
 {industry:'ALL',headline:'Borrowing costs rise',reason:'More expensive financing tempers expansion plans across businesses.',direction:-1},
 {industry:'ALL',headline:'Supply-chain bottlenecks ease',reason:'Improved deliveries reduce uncertainty for businesses across sectors.',direction:1},
 {industry:'ALL',headline:'Consumer confidence weakens',reason:'Customers postpone discretionary spending as uncertainty grows.',direction:-1},
];
