import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { isPhotoUuid,TEAM_PHOTO_BUCKET } from "@/lib/team/photo-config";

const headers = {
  "Cache-Control":"private, no-store, max-age=0, must-revalidate",
  "X-Content-Type-Options":"nosniff",
  "X-Robots-Tag":"noindex, nofollow",
};
const missing=()=>new Response(null,{status:404,headers});
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 await connection();
 const {id}=await params;
 if(!isPhotoUuid(id))return missing();
 const db=await createSupabaseServerClient();
 if(!db)return missing();
 const {data:{user},error:authError}=await db.auth.getUser();
 if(authError||!user?.email_confirmed_at)return missing();
 // RLS decides access before the elevated client is created.
 const {data:photo,error}=await db.from("team_report_photos").select("storage_path").eq("id",id).maybeSingle();
 if(error||!photo)return missing();
 const service=createSupabaseServiceClient();
 if(!service)return missing();
 const {data:blob,error:downloadError}=await service.storage.from(TEAM_PHOTO_BUCKET).download(photo.storage_path);
 if(downloadError||!blob)return missing();
 return new Response(blob,{headers:{...headers,"Content-Type":"image/jpeg","Content-Disposition":'inline; filename="intervention.jpg"'}});
}
