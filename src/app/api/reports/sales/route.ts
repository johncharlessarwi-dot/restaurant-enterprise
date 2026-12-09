import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { rankBestSellingItems, summarizePayments } from "@/lib/rms-metrics";

export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "reports:view")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const now = new Date();
  const fromParam = request.nextUrl.searchParams.get("from");
  const toParam = request.nextUrl.searchParams.get("to");
  const from = fromParam ? new Date(fromParam) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to = toParam ? new Date(toParam) : new Date(now.getFullYear(), now.getMonth() + 1, 1);
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from >= to || to.getTime() - from.getTime() > 366 * 24 * 60 * 60 * 1000) return NextResponse.json({ error: "Choose a valid reporting period of up to 366 days." }, { status: 400 });
  const payments = await prisma.payment.findMany({ where: { order: { branchId: session.branchId }, createdAt: { gte: from, lt: to } }, select: { amount: true, status: true, createdAt: true, method: true } });
  const orders = await prisma.order.findMany({ where: { branchId: session.branchId, payments: { some: { status: "PAID", createdAt: { gte: from, lt: to } } } }, include: { lines: { select: { itemName: true, quantity: true, lineTotal: true } }, createdBy: { select: { id: true, name: true } } }, take: 5000 });
  const salesByStaff = new Map<string, { staffId: string; staffName: string; orders: number; sales: number }>();
  for (const order of orders) {
    const current = salesByStaff.get(order.createdById) ?? { staffId: order.createdById, staffName: order.createdBy.name, orders: 0, sales: 0 };
    current.orders += 1;
    current.sales += Number(order.total);
    salesByStaff.set(order.createdById, current);
  }
  return NextResponse.json({ period: { from, to }, revenue: summarizePayments(payments.map(p => ({ amount: Number(p.amount), status: p.status, createdAt: p.createdAt })), now), paymentMethods: payments.reduce<Record<string, { count: number; amount: number }>>((acc,p)=>{ const current=acc[p.method]??{count:0,amount:0}; current.count+=1; if(p.status==="PAID") current.amount+=Number(p.amount); acc[p.method]=current; return acc; },{}), bestSellers: rankBestSellingItems(orders.map(order => ({ createdAt: order.createdAt, lines: order.lines.map(line => ({ itemName: line.itemName, quantity: line.quantity, lineTotal: Number(line.lineTotal) })) }))).slice(0, 10), salesByStaff: [...salesByStaff.values()].sort((a,b)=>b.sales-a.sales) });
}
