/**
 * Cover-image helpers.
 *
 * Most "image URL not working" reports come from indirect links
 * (Google search pages, Unsplash *page* URLs, Drive share links)
 * instead of direct image files. These helpers normalize what we can
 * and fail gracefully everywhere else.
 */

/** Convert share-style links to direct image URLs. Returns '' if unusable. */
export function normalizeImageUrl(raw?: string | null): string {
  if (!raw) return '';
  let url = raw.trim();
  if (!url) return '';

  // Protocol-relative (//example.com/img.jpg) → https
  if (url.startsWith('//')) url = 'https:' + url;
  // Bare domain without scheme → assume https
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
    if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url)) url = 'https://' + url;
    else return '';
  }
  if (!/^https?:\/\//i.test(url)) return '';

  try {
    const u = new URL(url);

    // Google Drive share link → direct thumbnail
    // https://drive.google.com/file/d/FILE_ID/view?usp=sharing
    if (u.hostname.includes('drive.google.com')) {
      const m = url.match(/\/file\/d\/([^/?#]+)/);
      if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1200`;
      return ''; // drive folder / unrecognized drive URL won't render
    }

    // Dropbox share link → raw file
    if (u.hostname.includes('dropbox.com') || u.hostname.includes('dl.dropboxusercontent.com')) {
      u.hostname = 'dl.dropboxusercontent.com';
      u.searchParams.delete('dl');
      u.searchParams.set('raw', '1');
      return u.toString();
    }

    // Google Photos / search-result pages never render as <img>
    if (u.hostname.includes('google.com') && !u.hostname.includes('googleusercontent.com')) return '';
    if (u.hostname.includes('unsplash.com') && !u.hostname.includes('images.unsplash.com')) return '';

    return u.toString();
  } catch {
    return '';
  }
}

/** Reliable preset covers (direct image files, hotlink-friendly). */
export const PRESET_COVERS: { label: string; url: string }[] = [
  { label: 'Beach', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=80&auto=format&fit=crop' },
  { label: 'Mountains', url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&q=80&auto=format&fit=crop' },
  { label: 'Road trip', url: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1200&q=80&auto=format&fit=crop' },
  { label: 'City', url: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1200&q=80&auto=format&fit=crop' },
  { label: 'Desert', url: 'https://images.unsplash.com/photo-1509316785289-025f5b846b35?w=1200&q=80&auto=format&fit=crop' },
  { label: 'Lake', url: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?w=1200&q=80&auto=format&fit=crop' },
];

export const COVER_GRADIENTS = [
  'from-indigo-500 to-violet-600',
  'from-emerald-500 to-teal-600',
  'from-orange-500 to-rose-600',
  'from-sky-500 to-blue-700',
  'from-fuchsia-500 to-purple-700',
];

export function gradientFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h += seed.charCodeAt(i);
  return COVER_GRADIENTS[h % COVER_GRADIENTS.length];
}
