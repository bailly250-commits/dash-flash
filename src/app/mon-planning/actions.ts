"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getEmployeeAccess } from "@/lib/team/access";
import {isValidDate} from "@/lib/validation";
export async function submitReport(f:FormData){
 const a=await getEmployeeAccess();if(!a.allowed)redirect("/mon-planning?erreur=acces");
 const id=f.get("id"),body=f.get("body"),date=f.get("date");
 if(typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id)||typeof body!=="string"||!body.trim()||body.trim().length>5000)redirect("/mon-planning?erreur=rapport");
 const {error,data}=await a.db.rpc("submit_team_report",{p_id:id,p_body:body.trim(),p_complete:f.get("complete")==="yes"});
 revalidatePath("/mon-planning");revalidatePath("/equipe");
 redirect("/mon-planning?"+(error||!data?"erreur=rapport":"ok=rapport")+(typeof date==="string"&&isValidDate(date)?"&date="+date:""));
}
