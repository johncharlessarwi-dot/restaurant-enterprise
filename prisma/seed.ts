import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const prisma=new PrismaClient();
async function main(){
 const slug=process.env.BOOTSTRAP_ORG_SLUG?.trim().toLowerCase();
 const orgName=process.env.BOOTSTRAP_ORG_NAME?.trim();
 const email=process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
 const name=process.env.BOOTSTRAP_ADMIN_NAME?.trim();
 const password=process.env.BOOTSTRAP_ADMIN_PASSWORD;
 const branchName=process.env.BOOTSTRAP_BRANCH_NAME?.trim()||"Main Branch";
 const branchCode=process.env.BOOTSTRAP_BRANCH_CODE?.trim().toUpperCase()||"MAIN";
 if(!slug||!orgName||!email||!name||!password)throw new Error("Set BOOTSTRAP_ORG_SLUG, BOOTSTRAP_ORG_NAME, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME and BOOTSTRAP_ADMIN_PASSWORD before running the bootstrap.");
 if(password.length<16)throw new Error("Bootstrap admin password must be at least 16 characters.");
 const passwordHash=await hashPassword(password);
 const organization=await prisma.organization.upsert({where:{slug},create:{slug,name:orgName},update:{}});
 const branch=await prisma.branch.upsert({where:{organizationId_code:{organizationId:organization.id,code:branchCode}},create:{organizationId:organization.id,name:branchName,code:branchCode},update:{}});
 const user=await prisma.user.upsert({where:{organizationId_email:{organizationId:organization.id,email}},create:{organizationId:organization.id,email,name,passwordHash},update:{}});
 await prisma.membership.upsert({where:{userId_branchId:{userId:user.id,branchId:branch.id}},create:{userId:user.id,branchId:branch.id,role:"OWNER"},update:{role:"OWNER"}});
 console.log("Bootstrap complete. Organization:",organization.slug,"Branch:",branch.code,"Admin:",user.email);
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{await prisma.$disconnect();});
