export function certificateFileUrl(path: string): string {
  if (!path.startsWith('/uploads/')) return path;
  const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3001' : '');
  return apiUrl ? new URL(path, new URL(apiUrl, window.location.origin)).href : path;
}
