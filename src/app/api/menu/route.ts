import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
export const runtime="nodejs";
export async function GET(){
 const session=await getSession();if(!session)return NextResponse.json({error:"Authentication required."},{status:401});
 const items=await prisma.menuItem.findMany({where:{branchId:session.branchId,isAvailable:true},select:{id:true,name:true,description:true,category:true,price:true},orderBy:[{category:"asc"},{name:"asc"}]});
 return NextResponse.json({items});
}
