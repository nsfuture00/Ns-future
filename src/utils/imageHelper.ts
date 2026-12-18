export function normalizeTopperImageUrl(raw: string): string {
  const cleaned = raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (!cleaned) return '';

  // Allow local built-in assets and base64 image data URLs untouched
  if (cleaned.startsWith('/src/assets/images/') || cleaned.startsWith('data:image/')) {
    return cleaned;
  }

  // Upgrade protocol-relative URLs
  let candidate = cleaned.startsWith('//') ? `https:${cleaned}` : cleaned;

  try {
    const parsed = new URL(candidate);

    // Extract direct image URL from Google Images search share links
    if (
      (parsed.hostname.includes('google.') || parsed.hostname === 'www.google.com') &&
      parsed.pathname === '/imgres'
    ) {
      const imgUrl = parsed.searchParams.get('imgurl');
      if (imgUrl && /^https?:\/\//i.test(imgUrl)) {
        return normalizeTopperImageUrl(imgUrl);
      }
    }

    // Convert Google Drive file links to direct image CDN links
    if (parsed.hostname === 'drive.google.com') {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      const idParam = parsed.searchParams.get('id');
      const fileId = fileMatch?.[1] || idParam;
      if (fileId) {
        return `https://lh3.googleusercontent.com/d/${fileId}`;
      }
    }

    // Convert Dropbox share links to raw image links
    if (parsed.hostname.endsWith('dropbox.com')) {
      parsed.searchParams.delete('dl');
      parsed.searchParams.set('raw', '1');
      return parsed.toString();
    }

    // Convert single Imgur page links (imgur.com/abc123) to direct i.imgur.com image
    if (
      (parsed.hostname === 'imgur.com' || parsed.hostname === 'www.imgur.com') &&
      /^\/[a-zA-Z0-9]+$/.test(parsed.pathname)
    ) {
      return `https://i.imgur.com${parsed.pathname}.jpg`;
    }

    return parsed.toString();
  } catch {
    return candidate;
  }
}

export function isValidTopperImageUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    /^https?:\/\/.+/i.test(trimmed) ||
    trimmed.startsWith('/src/assets/images/') ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  );
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses a user-selected image file to a compact JPEG data URL so photo
 * uploads work cleanly even when Firebase Storage is not enabled on the project.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 840,
  maxDataUrlChars = 240000
): Promise<string> {
  const img = await loadImageElement(file);
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  let width = Math.max(1, Math.round((img.naturalWidth || maxDimension) * scale));
  let height = Math.max(1, Math.round((img.naturalHeight || maxDimension) * scale));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not supported in this browser.');
  }

  for (let pass = 0; pass < 3; pass++) {
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of [0.8, 0.65, 0.5]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= maxDataUrlChars) {
        return dataUrl;
      }
    }
    width = Math.max(240, Math.round(width * 0.72));
    height = Math.max(240, Math.round(height * 0.72));
  }

  const fallbackUrl = canvas.toDataURL('image/jpeg', 0.45);
  if (fallbackUrl.length > 340000) {
    throw new Error('Selected image is too large. Please choose a smaller photo.');
  }
  return fallbackUrl;
}
