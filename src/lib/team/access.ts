import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export async function getEmployeeAccess(){
 await connection();
 const db=await createSupabaseServerClient();if(!db)redirect("/connexion?erreur=configuration");
 const {data:{user},error}=await db.auth.getUser();if(error||!user?.email_confirmed_at)redirect("/connexion?erreur=auth");
 const {data:member,error:memberError}=await db.from("team_members").select("user_id,display_name,active").eq("user_id",user.id).maybeSingle();
 if(memberError)throw new Error("Impossible de vérifier vos droits.");
 if(!member)redirect("/");
 const {data:company,error:accessError}=await db.rpc("team_employee_company");
 if(accessError)throw new Error("Impossible de vérifier vos droits.");
 return {db,user,member,allowed:member.active&&Boolean(company)};
}
