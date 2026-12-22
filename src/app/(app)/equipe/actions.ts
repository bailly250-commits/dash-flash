"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getWorkspaceForAction } from "@/lib/supabase/workspace";
import { isValidDate } from "@/lib/validation";
const field=(f:FormData,key:string)=>{const v=f.get(key);return typeof v==="string"?v.trim():"";};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hour=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
export type InvitationState={error?:string;token?:string};
export async function inviteEmployee(_state:InvitationState,f:FormData):Promise<InvitationState>{
 const w=await getWorkspaceForAction();if("error" in w)return {error:"Accès refusé."};
 const email=field(f,"email").toLowerCase(),name=field(f,"name");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!name||name.length>120)return {error:"Saisissez un nom et une adresse e-mail valides."};
 const {data,error}=await w.supabase.rpc("create_team_invitation",{p_email:email,p_name:name});
 if(error||!data)return {error:"Impossible de créer cette invitation."};
 revalidatePath("/equipe");return {token:data};
}
export async function revokeInvitation(f:FormData){const w=await getWorkspaceForAction();if("error" in w)redirect("/connexion");const token=field(f,"token");const r=uuid.test(token)&&await w.supabase.rpc("revoke_team_invitation",{p_token:token});revalidatePath("/equipe");redirect(r&&!r.error&&r.data?"/equipe?ok=invitation":"/equipe?erreur=operation");}
export async function editEmployee(f:FormData){const w=await getWorkspaceForAction();if("error" in w)redirect("/connexion");const id=field(f,"id"),name=field(f,"name"),active=field(f,"active");const r=uuid.test(id)&&name.length>0&&name.length<=120&&["oui","non"].includes(active)&&await w.supabase.rpc("update_team_member",{p_user:id,p_name:name,p_active:active==="oui"});revalidatePath("/equipe");redirect(r&&!r.error&&r.data?"/equipe?ok=profil":"/equipe?erreur=operation");}
export async function saveAssignment(f:FormData){
 const w=await getWorkspaceForAction();if("error" in w)redirect("/connexion");
 const id=field(f,"id"),employee=field(f,"employee"),chantier=field(f,"chantier"),title=field(f,"title"),address=field(f,"address"),instructions=field(f,"instructions"),date=field(f,"date"),start=field(f,"start"),end=field(f,"end");
 if((id&&!uuid.test(id))||!uuid.test(employee)||!uuid.test(chantier)||!title||title.length>180||address.length>500||instructions.length>3000||!isValidDate(date)||!hour.test(start)||!hour.test(end)||end<=start)redirect("/equipe?erreur=planning");
 const {data,error}=await w.supabase.rpc("save_team_assignment",{p_id:id||null,p_employee:employee,p_chantier:chantier,p_title:title,p_address:address,p_instructions:instructions,p_date:date,p_start:start,p_end:end});
 revalidatePath("/equipe");revalidatePath("/mon-planning");if(error||!data)redirect("/equipe?erreur="+(error?.message.includes("déjà une intervention")?"conflit":"operation"));redirect("/equipe?ok=planning&date="+date);
}
export async function cancelAssignment(f:FormData){const w=await getWorkspaceForAction();if("error" in w)redirect("/connexion");const id=field(f,"id");const r=uuid.test(id)&&await w.supabase.rpc("cancel_team_assignment",{p_id:id});revalidatePath("/equipe");revalidatePath("/mon-planning");redirect(r&&!r.error&&r.data?"/equipe?ok=planning":"/equipe?erreur=operation");}
