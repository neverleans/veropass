"use client";

const STORAGE_KEY = "veropass_local_doc_thumbs_v1";
const memoryCache = new Map<string, string>();

function loadAll(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveAll(map: Record<string, string>): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Gracefully fall back to in-memory map if sessionStorage quota is exceeded
  }
}

/**
 * Generates a compact client-side JPEG thumbnail (<= 360px wide) for an uploaded image file.
 * Thumbnails live ONLY in browser memory/sessionStorage — NEVER serialized into x-veropass-state.
 */
export async function createClientImageThumbnail(file: File): Promise<string | null> {
  if (typeof window === "undefined" || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
    return null;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxWidth = 360;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

export function saveLocalDocThumbnail(versionId: string, dataUrl: string): void {
  memoryCache.set(versionId, dataUrl);
  const all = loadAll();
  all[versionId] = dataUrl;
  saveAll(all);
}

export function getLocalDocThumbnail(versionId: string): string | null {
  const fromMem = memoryCache.get(versionId);
  if (fromMem) return fromMem;
  const all = loadAll();
  const found = all[versionId] ?? null;
  if (found) memoryCache.set(versionId, found);
  return found;
}

export function clearLocalDocThumbnails(): void {
  memoryCache.clear();
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
