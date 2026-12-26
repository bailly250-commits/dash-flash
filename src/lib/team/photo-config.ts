export const TEAM_PHOTO_BUCKET = "flash-team-photos";
export const MAX_PHOTOS = 5;
export const MAX_PHOTO_BYTES = 400 * 1024;
export const PHOTO_CATEGORIES = {
  avant: "Avant", apres: "Après", anomalie: "Anomalie", materiel: "Matériel", autre: "Autre",
} as const;
export type PhotoCategory = keyof typeof PHOTO_CATEGORIES;
export function isPhotoCategory(value: unknown): value is PhotoCategory {
  return typeof value === "string" && Object.hasOwn(PHOTO_CATEGORIES, value);
}
export const isPhotoUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
