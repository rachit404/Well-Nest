import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getServerEnv } from '@/lib/config/env';
import { DomainError } from '@/lib/errors/domain-error';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

type PhotoType = { extension: 'jpg' | 'png' | 'webp'; mimeType: string };

/** Detects the real file type from its leading bytes instead of trusting the browser-supplied MIME type. */
function detectPhotoType(bytes: Uint8Array): PhotoType | null {
  const startsWith = (signature: number[], offset = 0) =>
    signature.every((value, index) => bytes[offset + index] === value);

  if (startsWith([0xff, 0xd8, 0xff])) return { extension: 'jpg', mimeType: 'image/jpeg' };
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { extension: 'png', mimeType: 'image/png' };
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return { extension: 'webp', mimeType: 'image/webp' };
  }
  return null;
}

function storageRoot(): string {
  return path.resolve(getServerEnv().LOCAL_STORAGE_PATH, 'wardrobe');
}

/** Storage keys are generated here and never taken from user input, so they cannot point outside the root. */
function resolveKey(key: string): string {
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(key)) throw new DomainError('Photo not found.');
  return path.join(storageRoot(), key);
}

export async function savePhoto(file: File): Promise<string> {
  if (file.size === 0) throw new DomainError('The photo is empty.');
  if (file.size > MAX_PHOTO_BYTES) throw new DomainError('Photos must be 5 MB or smaller.');

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectPhotoType(bytes);
  if (!type) throw new DomainError('Upload a JPEG, PNG or WebP image.');

  await mkdir(storageRoot(), { recursive: true });
  const key = `${randomUUID()}.${type.extension}`;
  await writeFile(path.join(storageRoot(), key), bytes, { flag: 'wx' });
  return key;
}

export async function readPhoto(key: string): Promise<{ bytes: Buffer; mimeType: string }> {
  const bytes = await readFile(resolveKey(key));
  const type = detectPhotoType(bytes);
  return { bytes, mimeType: type?.mimeType ?? 'application/octet-stream' };
}

export async function deletePhoto(key: string): Promise<void> {
  await unlink(resolveKey(key)).catch(() => undefined);
}
