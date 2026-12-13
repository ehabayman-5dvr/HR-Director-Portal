import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupportedFileType } from '@/lib/file-validation';

let storageClient: SupabaseClient | null = null;

function getStorageClient(): SupabaseClient {
  if (storageClient) {
    return storageClient;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set for private storage access.'
    );
  }

  storageClient = createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return storageClient;
}

function getBucketName(): string {
  return process.env.SUPABASE_STORAGE_BUCKET || 'cv-documents';
}

export function buildOriginalStorageKey(
  documentId: string,
  fileType: SupportedFileType
): string {
  return `originals/${documentId}.${fileType}`;
}

export async function uploadFile(
  storageKey: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  const client = getStorageClient();
  const { error } = await client.storage.from(getBucketName()).upload(storageKey, buffer, {
    contentType,
    upsert: false,
  });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }
}

export async function getSignedPreviewUrl(
  storageKey: string,
  expiresInSeconds = 300
): Promise<string> {
  const client = getStorageClient();
  const { data, error } = await client.storage
    .from(getBucketName())
    .createSignedUrl(storageKey, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new Error(`Failed to generate signed preview URL: ${error?.message ?? 'unknown error'}`);
  }

  return data.signedUrl;
}

export async function getSignedDownloadUrl(
  storageKey: string,
  downloadFileName: string,
  expiresInSeconds = 300
): Promise<string> {
  const client = getStorageClient();
  const { data, error } = await client.storage
    .from(getBucketName())
    .createSignedUrl(storageKey, expiresInSeconds, {
      download: downloadFileName,
    });

  if (error || !data?.signedUrl) {
    throw new Error(`Failed to generate signed download URL: ${error?.message ?? 'unknown error'}`);
  }

  return data.signedUrl;
}

export async function downloadFileBuffer(storageKey: string): Promise<Buffer> {
  const client = getStorageClient();
  const { data, error } = await client.storage.from(getBucketName()).download(storageKey);

  if (error || !data) {
    throw new Error(`Storage download failed: ${error?.message ?? 'empty response'}`);
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function deleteFile(storageKey: string): Promise<void> {
  const client = getStorageClient();
  const { error } = await client.storage.from(getBucketName()).remove([storageKey]);

  if (!error) {
    return;
  }

  const msg = error.message.toLowerCase();
  // Treat missing objects as idempotent success so orphaned DB rows can always be cleaned up.
  if (msg.includes('not found') || msg.includes('404')) {
    return;
  }

  throw new Error(`Storage delete failed: ${error.message}`);
}
