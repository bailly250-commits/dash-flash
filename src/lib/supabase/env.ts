// Fixed isolated project verified empty and initialized for the release preview.
// Never fall back to the existing shared Supabase credentials in Preview.
const isolatedPreviewUrl = "https://jtxjrsxtwkwfsigcdhft.supabase.co";

function selectedEnvironment() {
  const deployment = process.env.VERCEL_ENV;
  const hasTestKey = Boolean(
    process.env.DASH_FLASH_TEST_PUBLISHABLE_KEY ||
    process.env.DASH_FLASH_TEST_SERVICE_ROLE_KEY
  );

  if (deployment !== "production" && (deployment === "preview" || hasTestKey)) {
    return {
      url: isolatedPreviewUrl,
      publishableKey: process.env.DASH_FLASH_TEST_PUBLISHABLE_KEY?.trim(),
      serviceKey: process.env.DASH_FLASH_TEST_SERVICE_ROLE_KEY?.trim(),
    };
  }

  if (process.env.VERCEL && !deployment) {
    return {};
  }

  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(),
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim(),
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  };
}

export function getSupabaseServiceEnvironment() {
  const { url, serviceKey } = selectedEnvironment();
  return url && serviceKey ? { url, serviceKey } : null;
}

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
  const { url, publishableKey } = selectedEnvironment();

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
  const { url, publishableKey } = selectedEnvironment();
  if (!url || !publishableKey || getSupabaseConfigurationIssue()) return null;

  return { url, publishableKey };
}
