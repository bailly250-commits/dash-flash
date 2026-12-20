/** Server-owned allowlist; never grant administration using editable user metadata. */
export function canAccessAdministration(
  user: { id?: string | null; email_confirmed_at?: string | null } | null,
  configuredId: string | undefined,
): boolean {
  const id = configuredId?.trim();
  return Boolean(id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) &&
    user?.email_confirmed_at && user.id === id);
}
