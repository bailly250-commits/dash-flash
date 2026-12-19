// Dash Flash uses Supabase Auth only on the server: no browser client needs JS access
// to the tokens. Keep session/PKCE cookies unavailable to client-side scripts.
export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
