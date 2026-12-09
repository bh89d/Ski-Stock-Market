import type { Prisma } from "@prisma/client";
import { cents, ROUND_DAYS } from "./rules";

export async function syncRounds(tx: Prisma.TransactionClient, day: number, tick: number) {
  let round = await tx.gameRound.findFirst({ orderBy: { startDay: "desc" } });
  const inaugural = !round;
  const users = await tx.user.findMany({ include: { portfolio: { include: { stock: true } } } });
  const wealth = new Map(users.map(u => [u.userId, cents(u.balance + u.portfolio.reduce((s,p) => s + p.quantity*p.stock.currentPrice,0))]));
  if (round && !round.endedAt && (day > round.endDay || day === round.endDay && tick >= 420)) {
    const entries = await tx.roundEntry.findMany({ where: { roundId: round.id } });
    for (const e of entries) await tx.roundEntry.update({ where: { id:e.id }, data: { finalWealth: wealth.get(e.userId) ?? e.startingWealth } });
    round = await tx.gameRound.update({where:{id:round.id},data:{endedAt:new Date()}});
  }
  if (!round || day > round.endDay) round = await tx.gameRound.create({data:{startDay:day,endDay:day+ROUND_DAYS-1}});
  if (!round.endedAt) {
    for (const user of users) await tx.roundEntry.upsert({where:{roundId_userId:{roundId:round.id,userId:user.userId}},create:{roundId:round.id,userId:user.userId,startingWealth:wealth.get(user.userId)!,eligible:inaugural || day===round.startDay && tick===0},update:{}});
  }
  if (tick % 60 === 0 || tick === 420) {
    await tx.equitySnapshot.createMany({data:users.map(u=>({userId:u.userId,gameDay:day,gameTick:tick,wealth:wealth.get(u.userId)!})),skipDuplicates:true});
    await tx.equitySnapshot.deleteMany({where:{gameDay:{lt:day-30}}});
  }
}
