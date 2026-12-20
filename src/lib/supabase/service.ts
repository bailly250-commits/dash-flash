import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServiceEnvironment } from "./env";
import type { Database } from "@/types/database";

export function createSupabaseServiceClient() {
  const env = getSupabaseServiceEnvironment();
  if (!env) return null;
  return createClient<Database>(env.url, env.serviceKey, {
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
  });
}
