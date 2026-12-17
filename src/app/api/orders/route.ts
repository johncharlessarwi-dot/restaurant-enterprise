import { NextRequest,NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { createOrderSchema } from "@/lib/validation";
import { isSameOriginMutation } from "@/lib/csrf";
export const runtime="nodejs";
export async function GET(){
 const session=await getSession();if(!session)return NextResponse.json({error:"Authentication required."},{status:401});
 if(!hasPermission(session.role as Role,"orders:view"))return NextResponse.json({error:"Forbidden."},{status:403});
 const orders=await prisma.order.findMany({where:{branchId:session.branchId,...(session.role === "CUSTOMER" ? { createdById: session.userId } : {})},include:{lines:true,payments:{select:{id:true,status:true,amount:true,method:true}}},orderBy:{createdAt:"desc"},take:100});
 return NextResponse.json({orders});
}
export async function POST(request:NextRequest){
 if(!isSameOriginMutation(request))return NextResponse.json({error:"Cross-origin request denied."},{status:403});
 const session=await getSession();if(!session)return NextResponse.json({error:"Authentication required."},{status:401});
 if(!hasPermission(session.role as Role,"orders:create"))return NextResponse.json({error:"Forbidden."},{status:403});
 let input;
 try{input=createOrderSchema.parse(await request.json());}catch{return NextResponse.json({error:"Invalid order payload."},{status:400});}
 if(input.branchId!==session.branchId)return NextResponse.json({error:"Branch access denied."},{status:403});
 const ids=[...new Set(input.lines.map(line=>line.menuItemId))];
 try{
  const order=await prisma.$transaction(async tx=>{
   const items=await tx.menuItem.findMany({where:{id:{in:ids},branchId:session.branchId,isAvailable:true}});
   if(items.length!==ids.length)throw new Error("MENU_ITEMS_UNAVAILABLE");
   if(input.tableId){const table=await tx.diningTable.findFirst({where:{id:input.tableId,branchId:session.branchId,isActive:true},select:{id:true}});if(!table)throw new Error("TABLE_NOT_AVAILABLE");const occupied=await tx.order.findFirst({where:{branchId:session.branchId,tableId:input.tableId,status:{in:["PLACED","ACCEPTED","PREPARING","READY","SERVED"]}},select:{id:true}});if(occupied)throw new Error("TABLE_NOT_AVAILABLE");const reserved=await tx.reservation.findFirst({where:{branchId:session.branchId,tableId:input.tableId,status:{not:"CANCELLED"},startsAt:{lte:new Date()},endsAt:{gt:new Date()}},select:{id:true}});if(reserved)throw new Error("TABLE_NOT_AVAILABLE");}
   const byId=new Map(items.map(item=>[item.id,item]));
   const lines=input.lines.map(line=>{
    const item=byId.get(line.menuItemId);if(!item)throw new Error("MENU_ITEMS_UNAVAILABLE");
    const unitPrice=new Prisma.Decimal(item.price.toString());
    return {menuItemId:item.id,itemName:item.name,unitPrice,quantity:line.quantity,lineTotal:unitPrice.mul(line.quantity)};
   });
   const subtotal=lines.reduce((sum,line)=>sum.add(line.lineTotal),new Prisma.Decimal(0));
   const counter=await tx.branch.update({where:{id:session.branchId},data:{nextOrderNumber:{increment:1}},select:{nextOrderNumber:true}});
   const created=await tx.order.create({data:{branchId:session.branchId,createdById:session.userId,tableId:input.tableId,orderNumber:counter.nextOrderNumber-1,status:"PLACED",subtotal,tax:new Prisma.Decimal(0),total:subtotal,notes:input.notes,lines:{create:lines}},include:{lines:true}});
   await tx.auditLog.create({data:{organizationId:session.organizationId,branchId:session.branchId,actorUserId:session.userId,action:"ORDER_PLACED",entityType:"Order",entityId:created.id,metadata:{orderNumber:created.orderNumber,total:created.total.toString(),lineCount:created.lines.length}}});
   return created;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  return NextResponse.json({order},{status:201});
 }catch(error){
  const message=error instanceof Error?error.message:"ORDER_CREATE_FAILED";
  if(message==="MENU_ITEMS_UNAVAILABLE"||message==="TABLE_NOT_AVAILABLE")return NextResponse.json({error:"One or more selected items or the table are no longer available."},{status:409});
  return NextResponse.json({error:"Unable to create order. Please retry safely."},{status:500});
 }
}
