import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";
const supplierSchema = z.object({
  name: z.string().trim().min(2).max(120),
  contactName: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(32).optional(),
  email: z.string().trim().email().max(160).optional(),
  notes: z.string().trim().max(500).optional()
}).strict();

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const suppliers = await prisma.supplier.findMany({
    where: { branchId: session.branchId, isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, contactName: true, phone: true, email: true, notes: true }
  });
  return NextResponse.json({ suppliers });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof supplierSchema>;
  try { input = supplierSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid supplier details." }, { status: 400 }); }
  try {
    const supplier = await prisma.$transaction(async tx => {
      const created = await tx.supplier.create({ data: {
        branchId: session.branchId, name: input.name, contactName: input.contactName || null,
        phone: input.phone || null, email: input.email || null, notes: input.notes || null
      }});
      await tx.auditLog.create({ data: {
        organizationId: session.organizationId, branchId: session.branchId, actorUserId: session.userId,
        action: "SUPPLIER_CREATED", entityType: "Supplier", entityId: created.id,
        metadata: { name: created.name }
      }});
      return created;
    });
    return NextResponse.json({ supplier }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Supplier already exists or could not be created." }, { status: 409 });
  }
}
