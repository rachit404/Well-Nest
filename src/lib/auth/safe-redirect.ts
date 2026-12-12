const HOME_PATH = '/';

/** Accepts only same-site absolute paths so a crafted link cannot redirect to another origin. */
export function safeNextPath(value: unknown): string {
  if (typeof value !== 'string') return HOME_PATH;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return HOME_PATH;
  return value;
}
