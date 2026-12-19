const PUBLIC_IMAGE_MIME_TO_EXTENSION = new Map([
  ["image/jpeg", "jpg"],
  ["image/jpg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);

export const MAX_PUBLIC_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;

export function getPublicImageExtension(file: File) {
  return PUBLIC_IMAGE_MIME_TO_EXTENSION.get(file.type) ?? null;
}

export function getPublicImageContentType(file: File) {
  if (file.type === "image/jpg") return "image/jpeg";
  return PUBLIC_IMAGE_MIME_TO_EXTENSION.has(file.type) ? file.type : null;
}

export function validatePublicImageFile(file: File) {
  if (!getPublicImageExtension(file)) {
    return "Use imagens JPEG, PNG, WebP ou AVIF.";
  }

  if (file.size > MAX_PUBLIC_IMAGE_SIZE_BYTES) {
    return "Use imagens com no máximo 2MB.";
  }

  return null;
}

export function validateMenuItemImageFile(file: File) {
  if (file.type !== "image/avif") {
    return "Envie apenas imagem AVIF.";
  }

  if (file.size > MAX_PUBLIC_IMAGE_SIZE_BYTES) {
    return "Use imagens com no máximo 2MB.";
  }

  return null;
}

export function getSafePublicImageUrl(
  value: string | null | undefined,
  requiredFolder: string,
) {
  const trimmed = value?.trim();

  if (!trimmed || trimmed.length > 2048 || !requiredFolder) {
    return null;
  }

  try {
    const url = new URL(trimmed);
    const pathPrefix = "/storage/v1/object/public/acheiaqui-db/";

    if (
      url.protocol !== "https:" ||
      !/^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname) ||
      !url.pathname.startsWith(pathPrefix)
    ) {
      return null;
    }

    const objectPath = decodeURIComponent(url.pathname.slice(pathPrefix.length));
    const parts = objectPath.split("/");
    const filename = parts[parts.length - 1] ?? "";

    if (
      parts[0] !== requiredFolder ||
      !/^[a-z0-9._-]+\.(jpg|jpeg|png|webp|avif)$/i.test(filename)
    ) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}
