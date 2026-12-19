import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { sessionCookieOptions } from "./session-cookie";
import { getSupabaseEnvironment } from "./env";

export async function createSupabaseServerClient() {
  const environment = getSupabaseEnvironment();
  if (!environment) return null;

  const cookieStore = await cookies();

  return createServerClient<Database>(
    environment.url,
    environment.publishableKey,
    {
      cookieOptions: sessionCookieOptions,
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, {...options,...sessionCookieOptions});
          });
        },
      },
    },
  );
}
