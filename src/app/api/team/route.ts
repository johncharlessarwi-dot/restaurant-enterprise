import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { hasPermission,type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";
export const runtime="nodejs";
const inviteSchema=z.object({name:z.string().trim().min(2).max(120),email:z.string().trim().email().max(254),password:z.string().min(12).max(128),role:z.enum(["ADMIN","MANAGER","WAITER","CASHIER","KITCHEN","CHEF","CUSTOMER","INVENTORY"])}).strict();
export async function GET(){
 const session=await getSession();if(!session)return NextResponse.json({error:"Authentication required."},{status:401});
 if(!hasPermission(session.role as Role,"users:manage"))return NextResponse.json({error:"Forbidden."},{status:403});
 const members=await prisma.membership.findMany({where:{branchId:session.branchId,user:{organizationId:session.organizationId}},select:{role:true,user:{select:{id:true,name:true,email:true,isActive:true}}},orderBy:{user:{name:"asc"}}});
 return NextResponse.json({members});
}
export async function POST(request:NextRequest){
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
 const session=await getSession();if(!session)return NextResponse.json({error:"Authentication required."},{status:401});
 if(!hasPermission(session.role as Role,"users:manage"))return NextResponse.json({error:"Forbidden."},{status:403});
 let input;try{input=inviteSchema.parse(await request.json());}catch{return NextResponse.json({error:"Invalid staff details. Password must be at least 12 characters."},{status:400});}
 if(input.role==="ADMIN" && session.role!=="OWNER")return NextResponse.json({error:"Only the organization owner can grant administrator access."},{status:403});
 const branch=await prisma.branch.findFirst({where:{id:session.branchId,organizationId:session.organizationId,isActive:true},select:{id:true}});
 if(!branch)return NextResponse.json({error:"Branch access denied."},{status:403});
 const email=input.email.toLowerCase();
 const existing=await prisma.user.findUnique({where:{organizationId_email:{organizationId:session.organizationId,email}},select:{id:true}});
 if(existing){
  const membership=await prisma.membership.findUnique({where:{userId_branchId:{userId:existing.id,branchId:session.branchId}}});
  if(membership)return NextResponse.json({error:"This user already belongs to the active branch."},{status:409});
  await prisma.$transaction(async tx => {
   const membership=await tx.membership.create({data:{userId:existing.id,branchId:session.branchId,role:input.role}});
   await tx.auditLog.create({data:{
    organizationId:session.organizationId,branchId:session.branchId,actorUserId:session.userId,
    action:"STAFF_ADDED_TO_BRANCH",entityType:"Membership",entityId:membership.id,
    metadata:{userId:existing.id,role:input.role}
   }});
  });
  return NextResponse.json({success:true,userId:existing.id,addedToBranch:true},{status:201});
 }
 const passwordHash=await hashPassword(input.password);
 const created=await prisma.$transaction(async tx => {
  const user=await tx.user.create({data:{organizationId:session.organizationId,email,name:input.name,passwordHash,memberships:{create:{branchId:session.branchId,role:input.role}}},select:{id:true,name:true,email:true}});
  await tx.auditLog.create({data:{
   organizationId:session.organizationId,branchId:session.branchId,actorUserId:session.userId,
   action:"STAFF_INVITED",entityType:"User",entityId:user.id,metadata:{role:input.role}
  }});
  return user;
 });
 return NextResponse.json({success:true,user:created},{status:201});
}
