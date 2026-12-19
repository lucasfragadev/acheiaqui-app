import { supabase } from "../lib/supabase";
import {
  getPublicImageContentType,
  getPublicImageExtension,
} from "../lib/publicImages";

export type PublicImageFolder = "comercios" | "banners" | "modals";

/** Uploads a public image (JPEG, PNG, WebP or AVIF) and returns the URL */
export async function uploadPublicImage(
  file: File,
  folder: PublicImageFolder,
  prefix?: string,
) {
  const fileExt = getPublicImageExtension(file);
  const contentType = getPublicImageContentType(file);
  if (!fileExt || !contentType) {
    throw new Error("Invalid public image file");
  }

  const fileName = [prefix, Date.now(), Math.random().toString(36).substring(2)]
    .filter(Boolean)
    .join("-");
  const filePath = `${folder}/${fileName}.${fileExt}`;

  const { error } = await supabase.storage
    .from("acheiaqui-db")
    .upload(filePath, file, { contentType });

  if (error) throw error;

  const { data } = supabase.storage.from("acheiaqui-db").getPublicUrl(filePath);
  return data.publicUrl;
}
