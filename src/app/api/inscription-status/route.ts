import { connection } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
export async function GET() {
  await connection();
  const client = createSupabaseServiceClient();
  const result = await client?.rpc("professional_signup_ready");
  const ready = Boolean(result && !result.error && result.data===true);
  return Response.json({professional_signup_ready:ready}, {
    status:ready?200:503,headers:{"Cache-Control":"no-store"}
  });
}
