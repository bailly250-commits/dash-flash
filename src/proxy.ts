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
  "/equipe",
  "/mon-planning",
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

function privateResponse(response:NextResponse, noIndex = true) {
  response.headers.set("Cache-Control","private, no-store, max-age=0, must-revalidate");
  if (noIndex) response.headers.set("X-Robots-Tag", "noindex, nofollow");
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

// Visitors who type the main domain see the public presentation; authenticated
// users keep the same private dashboard, and mutations still require auth.
function redirectAnonymous(request: NextRequest, reason: string, previousResponse?: NextResponse) {
  if (request.nextUrl.pathname !== "/" || !["GET", "HEAD"].includes(request.method)) {
    return redirectToConnection(request, reason, previousResponse);
  }
  const url = request.nextUrl.clone();
  url.pathname = "/decouvrir";
  url.search = "";
  const response = NextResponse.redirect(url);
  previousResponse?.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  return privateResponse(response, false);
}

export async function proxy(request: NextRequest) {
  if (["/confirmer-email", "/mot-de-passe-oublie", "/rejoindre"].includes(request.nextUrl.pathname)) {
    const response = privateResponse(NextResponse.next({ request }));
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }
  if (!isProtectedPath(request.nextUrl.pathname)) {
    return NextResponse.next({ request });
  }

  const environment = getSupabaseEnvironment();
  if (!environment) {
    return redirectAnonymous(request, "configuration");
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

  if (error || !user) {
    return redirectAnonymous(request, "auth", response);
  }
  if (!user.email_confirmed_at) return redirectToConnection(request, "auth", response);

  return privateResponse(response);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
