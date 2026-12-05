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

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
