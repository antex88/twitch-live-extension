/**
 * Értesítési ikon összeállítása a Service Workerben (OffscreenCanvas):
 * a streamer profilképe kör alakban, vagy ha nem tölthető be, színes monogram.
 * Az eredmény PNG data URL, mert a Chrome-értesítések távoli URL-t és SVG-t
 * nem jelenítenek meg megbízhatóan.
 */

export const NOTIFICATION_ICON_SIZE = 128;

export interface AvatarIconInput {
  avatarUrl: string;
  /** Monogram, ha a profilkép nem tölthető be (pl. SVG vagy hiányzik). */
  initials: string;
}

async function loadBitmap(url: string): Promise<ImageBitmap | null> {
  if (!url || url.startsWith('data:image/svg')) return null; // SVG workerben nem dekódolható
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await createImageBitmap(await res.blob());
  } catch {
    return null;
  }
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:${blob.type || 'image/png'};base64,${btoa(binary)}`;
}

/** Kitölti a célterületet a kép középre vágásával (CSS `object-fit: cover`). */
export function coverRect(srcW: number, srcH: number, dstW: number, dstH: number) {
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const w = dstW / scale;
  const h = dstH / scale;
  return { sx: (srcW - w) / 2, sy: (srcH - h) / 2, sw: w, sh: h };
}

export async function composeAvatarIcon(input: AvatarIconInput): Promise<string | null> {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return null;

  const S = NOTIFICATION_ICON_SIZE;
  const canvas = new OffscreenCanvas(S, S);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
  ctx.clip();

  const avatar = await loadBitmap(input.avatarUrl);
  if (avatar) {
    const a = coverRect(avatar.width, avatar.height, S, S);
    ctx.drawImage(avatar, a.sx, a.sy, a.sw, a.sh, 0, 0, S, S);
    avatar.close();
  } else {
    const grad = ctx.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, '#9d6bff');
    grad.addColorStop(1, '#6f3dff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(S * 0.4)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(input.initials, S / 2, S / 2 + 2);
  }

  return blobToDataUrl(await canvas.convertToBlob({ type: 'image/png' }));
}
