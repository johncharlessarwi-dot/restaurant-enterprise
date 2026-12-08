import { z } from "zod";

export const createOrderSchema = z.object({
  branchId: z.string().min(1).max(128),
  tableId: z.string().min(1).max(128).optional(),
  lines: z.array(z.object({
    menuItemId: z.string().min(1).max(128),
    quantity: z.number().int().min(1).max(500)
  })).min(1).max(100),
  notes: z.string().trim().max(1000).optional()
}).strict();

export const recordPaymentSchema = z.object({
  orderId: z.string().min(1).max(128),
  amount: z.number().positive().max(100000000),
  method: z.enum(["CASH", "CARD", "MOBILE_MONEY"]),
  idempotencyKey: z.string().uuid()
}).strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
