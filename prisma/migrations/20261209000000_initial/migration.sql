CREATE TYPE "UserRole" AS ENUM ('CUSTOMER','CHEF','OWNER','ADMIN','MANAGER','WAITER','CASHIER','KITCHEN','INVENTORY');
CREATE TYPE "OrderStatus" AS ENUM ('DRAFT','PLACED','ACCEPTED','PREPARING','READY','SERVED','COMPLETED','CANCELLED');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING','AUTHORIZED','PAID','FAILED','REFUNDED');
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT','ORDERED','PARTIALLY_RECEIVED','RECEIVED','CANCELLED');
CREATE TYPE "ReservationStatus" AS ENUM ('BOOKED','CANCELLED','SEATED','COMPLETED');

CREATE TABLE "Organization" (
 "id" TEXT NOT NULL, "name" TEXT NOT NULL, "slug" TEXT NOT NULL, "currency" TEXT NOT NULL DEFAULT 'TZS',
 "isActive" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");

CREATE TABLE "Branch" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "name" TEXT NOT NULL, "code" TEXT NOT NULL,
 "address" TEXT, "isActive" BOOLEAN NOT NULL DEFAULT true, "nextOrderNumber" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Branch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Branch_organizationId_code_key" ON "Branch"("organizationId","code");
CREATE INDEX "Branch_organizationId_isActive_idx" ON "Branch"("organizationId","isActive");

CREATE TABLE "User" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "email" TEXT NOT NULL, "name" TEXT NOT NULL,
 "passwordHash" TEXT NOT NULL, "isActive" BOOLEAN NOT NULL DEFAULT true,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_organizationId_email_key" ON "User"("organizationId","email");
CREATE INDEX "User_organizationId_isActive_idx" ON "User"("organizationId","isActive");

CREATE TABLE "Membership" (
 "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "branchId" TEXT NOT NULL,
 "role" "UserRole" NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Membership_userId_branchId_key" ON "Membership"("userId","branchId");
CREATE INDEX "Membership_branchId_role_idx" ON "Membership"("branchId","role");

CREATE TABLE "MenuItem" (
 "id" TEXT NOT NULL, "branchId" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT,
 "category" TEXT NOT NULL, "price" DECIMAL(12,2) NOT NULL, "isAvailable" BOOLEAN NOT NULL DEFAULT true,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MenuItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MenuItem_branchId_category_isAvailable_idx" ON "MenuItem"("branchId","category","isAvailable");

CREATE TABLE "DiningTable" (
 "id" TEXT NOT NULL, "branchId" TEXT NOT NULL, "label" TEXT NOT NULL, "capacity" INTEGER NOT NULL DEFAULT 2,
 "isActive" BOOLEAN NOT NULL DEFAULT true, CONSTRAINT "DiningTable_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DiningTable_branchId_label_key" ON "DiningTable"("branchId","label");

CREATE TABLE "Order" (
 "id" TEXT NOT NULL, "branchId" TEXT NOT NULL, "createdById" TEXT NOT NULL, "tableId" TEXT,
 "orderNumber" INTEGER NOT NULL, "status" "OrderStatus" NOT NULL DEFAULT 'PLACED',
 "subtotal" DECIMAL(12,2) NOT NULL, "tax" DECIMAL(12,2) NOT NULL DEFAULT 0, "total" DECIMAL(12,2) NOT NULL,
 "notes" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 "stockDeductedAt" TIMESTAMP(3), CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Order_branchId_orderNumber_key" ON "Order"("branchId","orderNumber");
CREATE INDEX "Order_branchId_status_createdAt_idx" ON "Order"("branchId","status","createdAt");

CREATE TABLE "OrderLine" (
 "id" TEXT NOT NULL, "orderId" TEXT NOT NULL, "menuItemId" TEXT NOT NULL, "itemName" TEXT NOT NULL,
 "unitPrice" DECIMAL(12,2) NOT NULL, "quantity" INTEGER NOT NULL, "lineTotal" DECIMAL(12,2) NOT NULL,
 CONSTRAINT "OrderLine_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OrderLine_orderId_idx" ON "OrderLine"("orderId");

CREATE TABLE "Payment" (
 "id" TEXT NOT NULL, "orderId" TEXT NOT NULL, "amount" DECIMAL(12,2) NOT NULL, "method" TEXT NOT NULL,
 "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING', "providerRef" TEXT, "idempotencyKey" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");
CREATE INDEX "Payment_orderId_status_idx" ON "Payment"("orderId","status");

CREATE TABLE "Ingredient" (
 "id" TEXT NOT NULL, "branchId" TEXT NOT NULL, "name" TEXT NOT NULL, "unit" TEXT NOT NULL,
 "onHand" DECIMAL(14,3) NOT NULL DEFAULT 0, "reorderLevel" DECIMAL(14,3) NOT NULL DEFAULT 0,
 "isActive" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Ingredient_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Ingredient_branchId_name_key" ON "Ingredient"("branchId","name");
CREATE INDEX "Ingredient_branchId_isActive_idx" ON "Ingredient"("branchId","isActive");

CREATE TABLE "Recipe" (
 "id" TEXT NOT NULL, "menuItemId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Recipe_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Recipe_menuItemId_key" ON "Recipe"("menuItemId");

CREATE TABLE "RecipeIngredient" (
 "id" TEXT NOT NULL, "recipeId" TEXT NOT NULL, "ingredientId" TEXT NOT NULL, "quantity" DECIMAL(14,3) NOT NULL,
 CONSTRAINT "RecipeIngredient_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RecipeIngredient_recipeId_ingredientId_key" ON "RecipeIngredient"("recipeId","ingredientId");
CREATE INDEX "RecipeIngredient_ingredientId_idx" ON "RecipeIngredient"("ingredientId");

CREATE TABLE "StockMovement" (
 "id" TEXT NOT NULL, "ingredientId" TEXT NOT NULL, "type" TEXT NOT NULL, "quantity" DECIMAL(14,3) NOT NULL,
 "reason" TEXT, "orderId" TEXT, "createdById" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StockMovement_ingredientId_createdAt_idx" ON "StockMovement"("ingredientId","createdAt");
CREATE INDEX "StockMovement_orderId_idx" ON "StockMovement"("orderId");

CREATE TABLE "Supplier" (
 "id" TEXT NOT NULL, "branchId" TEXT NOT NULL, "name" TEXT NOT NULL, "contactName" TEXT, "phone" TEXT,
 "email" TEXT, "notes" TEXT, "isActive" BOOLEAN NOT NULL DEFAULT true,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Supplier_branchId_name_key" ON "Supplier"("branchId","name");
CREATE INDEX "Supplier_branchId_isActive_idx" ON "Supplier"("branchId","isActive");

CREATE TABLE "PurchaseOrder" (
 "id" TEXT NOT NULL, "branchId" TEXT NOT NULL, "supplierId" TEXT NOT NULL, "orderNumber" INTEGER NOT NULL,
 "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT', "notes" TEXT, "orderedAt" TIMESTAMP(3),
 "receivedAt" TIMESTAMP(3), "createdById" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PurchaseOrder_branchId_orderNumber_key" ON "PurchaseOrder"("branchId","orderNumber");
CREATE INDEX "PurchaseOrder_branchId_status_createdAt_idx" ON "PurchaseOrder"("branchId","status","createdAt");

CREATE TABLE "PurchaseOrderLine" (
 "id" TEXT NOT NULL, "purchaseOrderId" TEXT NOT NULL, "ingredientId" TEXT NOT NULL,
 "orderedQuantity" DECIMAL(14,3) NOT NULL, "receivedQuantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
 "unitCost" DECIMAL(12,2) NOT NULL, CONSTRAINT "PurchaseOrderLine_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PurchaseOrderLine_purchaseOrderId_ingredientId_key" ON "PurchaseOrderLine"("purchaseOrderId","ingredientId");
CREATE INDEX "PurchaseOrderLine_ingredientId_idx" ON "PurchaseOrderLine"("ingredientId");

CREATE TABLE "Reservation" (
 "id" TEXT NOT NULL, "branchId" TEXT NOT NULL, "tableId" TEXT, "customerName" TEXT NOT NULL,
 "customerPhone" TEXT NOT NULL, "guests" INTEGER NOT NULL, "startsAt" TIMESTAMP(3) NOT NULL,
 "endsAt" TIMESTAMP(3) NOT NULL, "status" "ReservationStatus" NOT NULL DEFAULT 'BOOKED',
 "notes" TEXT, "createdById" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Reservation_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Reservation_branchId_startsAt_endsAt_status_idx" ON "Reservation"("branchId","startsAt","endsAt","status");
CREATE INDEX "Reservation_tableId_startsAt_endsAt_status_idx" ON "Reservation"("tableId","startsAt","endsAt","status");

CREATE TABLE "AuditLog" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "branchId" TEXT NOT NULL, "actorUserId" TEXT NOT NULL,
 "action" TEXT NOT NULL, "entityType" TEXT NOT NULL, "entityId" TEXT NOT NULL, "metadata" JSONB,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuditLog_organizationId_createdAt_idx" ON "AuditLog"("organizationId","createdAt");
CREATE INDEX "AuditLog_branchId_entityType_entityId_idx" ON "AuditLog"("branchId","entityType","entityId");

ALTER TABLE "Branch" ADD CONSTRAINT "Branch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "User" ADD CONSTRAINT "User_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiningTable" ADD CONSTRAINT "DiningTable_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "DiningTable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Ingredient" ADD CONSTRAINT "Ingredient_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Recipe" ADD CONSTRAINT "Recipe_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecipeIngredient" ADD CONSTRAINT "RecipeIngredient_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecipeIngredient" ADD CONSTRAINT "RecipeIngredient_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "DiningTable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
