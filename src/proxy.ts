import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { sessionCookieOptions } from "@/lib/supabase/session-cookie";
import { getSupabaseEnvironment } from "@/lib/supabase/env";

const protectedPaths = [
  "/",
  "/devis",
  "/argent",
  "/clients",
  "/entreprise",
  "/agenda",
  "/chantiers",
  "/abonnement",
  "/administration",
  "/pdf/devis",
  "/pdf/factures",
];

function isProtectedPath(pathname: string) {
  return protectedPaths.some(
    (path) =>
      pathname === path ||
      (path !== "/" && pathname.startsWith(`${path}/`)),
  );
}

function privateResponse(response:NextResponse) {
  response.headers.set("Cache-Control","private, no-store, max-age=0, must-revalidate");
  return response;
}

function redirectToConnection(
  request: NextRequest,
  reason: string,
  previousResponse?: NextResponse,
) {
  const url = request.nextUrl.clone();
  url.pathname = "/connexion";
  url.search = "";
  url.searchParams.set("erreur", reason);
  const redirectResponse = NextResponse.redirect(url);
  previousResponse?.cookies.getAll().forEach((cookie) =>
    redirectResponse.cookies.set(cookie),
  );
  return privateResponse(redirectResponse);
}

export async function proxy(request: NextRequest) {
  if (["/confirmer-email", "/mot-de-passe-oublie"].includes(request.nextUrl.pathname)) {
    const response = privateResponse(NextResponse.next({ request }));
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }
  if (!isProtectedPath(request.nextUrl.pathname)) {
    return NextResponse.next({ request });
  }

  const environment = getSupabaseEnvironment();
  if (!environment) {
    return redirectToConnection(request, "configuration");
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(
    environment.url,
    environment.publishableKey,
    {
      cookieOptions: sessionCookieOptions,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, {...options,...sessionCookieOptions}),
          );
        },
      },
    },
  );

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email_confirmed_at) {
    return redirectToConnection(request, "auth", response);
  }

  return privateResponse(response);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
