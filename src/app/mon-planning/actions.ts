"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getEmployeeAccess } from "@/lib/team/access";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { isValidDate } from "@/lib/validation";
import { isPhotoUuid,isPhotoCategory,MAX_PHOTOS,TEAM_PHOTO_BUCKET } from "@/lib/team/photo-config";
import { sanitizeTeamPhoto } from "@/lib/team/photo-processing";

export async function submitReport(f:FormData){
 const a=await getEmployeeAccess();
 if(!a.allowed)redirect("/mon-planning?erreur=acces");
 const id=f.get("id"),body=f.get("body"),date=f.get("date");
 const suffix=typeof date==="string"&&isValidDate(date)?"&date="+date:"";
 if(!isPhotoUuid(id)||typeof body!=="string"||!body.trim()||body.trim().length>5000)redirect("/mon-planning?erreur=rapport"+suffix);
 const files=f.getAll("photos").filter(v=>!(v instanceof File&&v.size===0&&v.name===""));
 const categories=f.getAll("photoCategory");
 const complete=f.get("complete")==="yes";
 if(files.length>MAX_PHOTOS||files.length!==categories.length||!files.every(v=>v instanceof File)||!categories.every(isPhotoCategory))redirect("/mon-planning?erreur=photos"+suffix);
 let saved=false;
 if(files.length===0){
   const {error,data}=await a.db.rpc("submit_team_report",{p_id:id,p_body:body.trim(),p_complete:complete});
   saved=!error&&Boolean(data);
 } else {
   const job=await a.db.from("team_assignments").select("id,company_id").eq("id",id).eq("employee_id",a.user.id).eq("status","planned").maybeSingle();
   const service=createSupabaseServiceClient();
   if(job.error||!job.data||!service)redirect("/mon-planning?erreur=photos"+suffix);
   const paths:string[]=[];
   try {
     const images=await Promise.all(files.map(file=>sanitizeTeamPhoto(file)));
     for(const image of images){
       const path=job.data.company_id+"/"+a.user.id+"/"+id+"/"+randomUUID()+".jpg";
       paths.push(path);
       const {error}=await service.storage.from(TEAM_PHOTO_BUCKET).upload(path,image,{contentType:"image/jpeg",upsert:false,cacheControl:"0"});
       if(error)throw new Error("Stockage indisponible");
     }
     const {error,data}=await a.db.rpc("submit_team_report_with_photos",{p_id:id,p_body:body.trim(),p_complete:complete,p_paths:paths,p_categories:categories});
     saved=!error&&Boolean(data);
   }catch{
     // Do not leak storage paths or image contents.
   }
   if(!saved&&paths.length){
     // A lost response could hide a successful commit. Never remove linked photos.
     try{
       const linked=await service.from("team_report_photos").select("storage_path").in("storage_path",paths);
       if(!linked.error){
         const unused=paths.filter(path=>!linked.data.some(p=>p.storage_path===path));
         if(unused.length)await service.storage.from(TEAM_PHOTO_BUCKET).remove(unused);
       }
     }catch{/* Leave any unverified object private rather than risk erasing evidence. */}
   }
 }
 revalidatePath("/mon-planning");revalidatePath("/equipe");
 redirect("/mon-planning?"+(saved?"ok=rapport":files.length?"erreur=photos":"erreur=rapport")+suffix);
}
