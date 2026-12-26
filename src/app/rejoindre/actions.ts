"use server";
import {LEGAL_VERSION,legalAcknowledged,legalSignupAllowed} from "@/lib/legal";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export type JoinState={error?:string};
export async function joinTeam(_state:JoinState,f:FormData):Promise<JoinState>{
 const read=(k:string)=>{const v=f.get(k);return typeof v==="string"?v:""};
 const token=read("token"),email=read("email").trim().toLowerCase(),password=read("password");
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)||!/^\S+@\S+\.\S+$/.test(email)||email.length>254||password.length<12||password.length>128||password!==read("confirmation"))return {error:"Vérifiez votre adresse e-mail et vos mots de passe (12 caractères minimum)."};
 if(!legalAcknowledged(f))return {error:"Acceptez les conditions et prenez connaissance de la confidentialité."};
 if(!legalSignupAllowed())return {error:"Les activations ne sont pas encore ouvertes."};
 const supabase=await createSupabaseServerClient();if(!supabase)return {error:"Service momentanément indisponible."};
 const origin=(await headers()).get("origin");if(!origin)return {error:"Adresse de retour indisponible."};
 const {data,error}=await supabase.auth.signUp({email,password,options:{data:{team_invite_token:token,legal_terms_version:LEGAL_VERSION,legal_privacy_version:LEGAL_VERSION},emailRedirectTo:new URL("/auth/callback",origin).toString()}});
 if(error)return {error:"Inscription impossible. Vérifiez le lien, l'adresse invitée et contactez votre employeur si nécessaire."};
 if(data.session&&data.user?.email_confirmed_at)redirect("/mon-planning");
 if(data.session)await supabase.auth.signOut({scope:"local"});
 redirect("/connexion?inscription=confirmee");
}
