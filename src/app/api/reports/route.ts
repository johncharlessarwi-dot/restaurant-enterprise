import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";

export const runtime = "nodejs";
const querySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional()
}).strict();

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "reports:view")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const parsed = querySchema.safeParse({
    from: request.nextUrl.searchParams.get("from") ?? undefined,
    to: request.nextUrl.searchParams.get("to") ?? undefined
  });
  if (!parsed.success) return NextResponse.json({ error: "Invalid reporting date range." }, { status: 400 });

  const now = new Date();
  const to = parsed.data.to ? new Date(parsed.data.to) : now;
  const from = parsed.data.from ? new Date(parsed.data.from) : new Date(now.getTime() - 6 * 86_400_000);
  if (from >= to || to.getTime() - from.getTime() > 90 * 86_400_000) {
    return NextResponse.json({ error: "Choose a valid date range of up to 90 days." }, { status: 400 });
  }

  const range = { gte: from, lte: to };
  const [payments, orders, lines, activeIngredients] = await Promise.all([
    prisma.payment.findMany({
      where: { status: { in: ["PAID", "AUTHORIZED"] }, createdAt: range, order: { branchId: session.branchId } },
      select: { amount: true, createdAt: true, method: true }
    }),
    prisma.order.findMany({
      where: { branchId: session.branchId, createdAt: range },
      select: { id: true, status: true, total: true, createdAt: true }
    }),
    prisma.orderLine.findMany({
      where: { order: { branchId: session.branchId, createdAt: range, status: { not: "CANCELLED" } } },
      select: { itemName: true, quantity: true, lineTotal: true }
    }),
    prisma.ingredient.count({ where: { branchId: session.branchId, isActive: true, onHand: { lte: new Prisma.Decimal(0) } } })
  ]);

  const daily = new Map<string, { revenue: number; orders: number }>();
  for (const payment of payments) {
    const day = startOfDay(payment.createdAt).toISOString().slice(0, 10);
    const entry = daily.get(day) ?? { revenue: 0, orders: 0 };
    entry.revenue += Number(payment.amount);
    daily.set(day, entry);
  }
  for (const order of orders) {
    const day = startOfDay(order.createdAt).toISOString().slice(0, 10);
    const entry = daily.get(day) ?? { revenue: 0, orders: 0 };
    if (order.status !== "CANCELLED") entry.orders += 1;
    daily.set(day, entry);
  }
  const popular = new Map<string, { quantity: number; sales: number }>();
  for (const line of lines) {
    const entry = popular.get(line.itemName) ?? { quantity: 0, sales: 0 };
    entry.quantity += line.quantity;
    entry.sales += Number(line.lineTotal);
    popular.set(line.itemName, entry);
  }
  const methodTotals = new Map<string, number>();
  for (const payment of payments) methodTotals.set(payment.method, (methodTotals.get(payment.method) ?? 0) + Number(payment.amount));

  return NextResponse.json({
    range: { from: from.toISOString(), to: to.toISOString() },
    summary: {
      revenue: payments.reduce((sum, payment) => sum + Number(payment.amount), 0),
      paidTransactions: payments.length,
      orders: orders.filter(order => order.status !== "CANCELLED").length,
      completedOrders: orders.filter(order => order.status === "COMPLETED").length,
      averageOrderValue: orders.filter(order => order.status !== "CANCELLED").length
        ? orders.filter(order => order.status !== "CANCELLED").reduce((sum, order) => sum + Number(order.total), 0) /
          orders.filter(order => order.status !== "CANCELLED").length : 0,
      outOfStockIngredients: activeIngredients
    },
    daily: [...daily.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, ...value })),
    paymentMethods: [...methodTotals.entries()].map(([method, amount]) => ({ method, amount })),
    popularItems: [...popular.entries()].map(([name, value]) => ({ name, ...value }))
      .sort((a, b) => b.quantity - a.quantity).slice(0, 10)
  });
}
