export type SupabaseConfigurationIssue = "missing" | "invalid";

function isValidPublishableKey(key: string) {
  const isNewKey = /^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key);
  const parts = key.split(".");
  let isLegacyAnonKey = false;
  if (
    parts.length === 3 &&
    /^eyJ[A-Za-z0-9_-]*$/.test(parts[0]) &&
    /^[A-Za-z0-9_-]+$/.test(parts[1]) &&
    /^[A-Za-z0-9_-]+$/.test(parts[2])
  ) {
    try {
      const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const decoded = JSON.parse(
        atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "=")),
      ) as { role?: unknown };
      isLegacyAnonKey = decoded.role === "anon";
    } catch {
      isLegacyAnonKey = false;
    }
  }
  return isNewKey || isLegacyAnonKey;
}

export function getSupabaseConfigurationIssue(): SupabaseConfigurationIssue | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) return "missing";

  try {
    const parsedUrl = new URL(url);
    const isLocalHttp =
      parsedUrl.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(parsedUrl.hostname);
    const isSecureSupabaseUrl =
      parsedUrl.protocol === "https:" &&
      parsedUrl.hostname.endsWith(".supabase.co");
    const isBareProjectUrl =
      !parsedUrl.username &&
      !parsedUrl.password &&
      !parsedUrl.search &&
      !parsedUrl.hash &&
      parsedUrl.pathname === "/";

    if (
      (!isSecureSupabaseUrl && !isLocalHttp) ||
      !isBareProjectUrl ||
      !isValidPublishableKey(publishableKey)
    ) {
      return "invalid";
    }
  } catch {
    return "invalid";
  }

  return null;
}

export function getSupabaseEnvironment() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey || getSupabaseConfigurationIssue()) return null;

  return { url, publishableKey };
}
