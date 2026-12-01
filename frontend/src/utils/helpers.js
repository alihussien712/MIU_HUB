/**
 * Single place that turns a stored image path into a browser URL.
 *
 * Base URL = VITE_FILES_URL (preferred) or VITE_API_URL without the trailing /api.
 * Posts/avatars are stored in the database as '/uploads/...' (relative), but older rows may hold an
 * absolute URL from a previous host (e.g. http://localhost:8000/uploads/...). Both are normalised to
 * the CURRENT base so images keep working when the host, port or folder changes.
 */
const FILES_BASE = (
  import.meta.env.VITE_FILES_URL ||
  (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '')
).replace(/\/+$/, '');

const getFullImageUrl = (imagePath) => {
  if (!imagePath || typeof imagePath !== 'string') return '';

  // Local previews are used as-is.
  if (imagePath.startsWith('blob:') || imagePath.startsWith('data:')) return imagePath;

  // Anything under /uploads/ (relative or absolute, any old host) -> current base.
  const m = imagePath.match(/(?:^|\/)uploads\/.+$/);
  if (m) return `${FILES_BASE}/${m[0].replace(/^\//, '')}`;

  // Other absolute URLs (e.g. external avatars) are left alone.
  if (/^https?:\/\//i.test(imagePath)) return imagePath;

  return `${FILES_BASE}/${imagePath.replace(/^[\/\\]+/, '')}`;
};

export { getFullImageUrl, FILES_BASE };
