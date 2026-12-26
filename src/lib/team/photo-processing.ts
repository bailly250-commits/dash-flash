import sharp from "sharp";
import {MAX_PHOTO_BYTES} from "./photo-config";

export async function sanitizeTeamPhoto(file: File): Promise<Buffer> {
  if (file.type !== "image/jpeg" || file.size < 4 || file.size > MAX_PHOTO_BYTES) {
    throw new Error("Photo invalide");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const image = sharp(bytes, {limitInputPixels: 4_000_000, failOn: "warning"});
  const info = await image.metadata();
  if (info.format !== "jpeg" || !info.width || !info.height || (info.pages ?? 1) !== 1) {
    throw new Error("Photo invalide");
  }
  const result = await image.rotate().resize({width:1600,height:1600,fit:"inside",withoutEnlargement:true})
    .jpeg({quality:78,mozjpeg:true}).toBuffer();
  if (result.length > MAX_PHOTO_BYTES) throw new Error("Photo trop volumineuse");
  return result;
}
