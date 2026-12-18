import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission,type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";
export const runtime="nodejs";
const schema=z.object({name:z.string().trim().min(2).max(120),description:z.string().trim().max(500).optional(),category:z.string().trim().min(2).max(80),price:z.number().positive().max(100000000)}).strict();
export async function POST(request:NextRequest){
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
 const session=await getSession();if(!session)return NextResponse.json({error:"Authentication required."},{status:401});
 if(!hasPermission(session.role as Role,"menu:manage"))return NextResponse.json({error:"Forbidden."},{status:403});
 let input;try{input=schema.parse(await request.json());}catch{return NextResponse.json({error:"Invalid menu item details."},{status:400});}
 const branch=await prisma.branch.findFirst({where:{id:session.branchId,organizationId:session.organizationId,isActive:true},select:{id:true}});
 if(!branch)return NextResponse.json({error:"Branch access denied."},{status:403});
 const item=await prisma.$transaction(async tx=>{
  const created=await tx.menuItem.create({data:{branchId:branch.id,name:input.name,description:input.description,category:input.category,price:input.price},select:{id:true,name:true,category:true,price:true,isAvailable:true}});
  await tx.auditLog.create({data:{
   organizationId:session.organizationId,branchId:session.branchId,actorUserId:session.userId,
   action:"MENU_ITEM_CREATED",entityType:"MenuItem",entityId:created.id,
   metadata:{category:created.category,price:created.price.toString()}
  }});
  return created;
 });
 return NextResponse.json({item},{status:201});
}
