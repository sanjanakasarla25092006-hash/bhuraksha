import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import os from "os";
import path from "path";

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || !url.startsWith("http")) {
    return null;
  }
  return createClient(url, key);
}

export async function saveDocument(file: File): Promise<{ url: string; localPath: string }> {
  const ext = file.name.split(".").pop() || "bin";
  const filename = `${randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const supabase = getSupabaseClient();
  if (!supabase) {
    const dir = getUploadDir();
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, filename), buffer);
    return { url: `/api/files/${filename}`, localPath: filename };
  }

  // Ensure bucket exists (fails silently if it already does)
  try {
    await supabase.storage.createBucket('documents', { public: true });
  } catch(e) { }

  const { data, error } = await supabase.storage
    .from('documents')
    .upload(filename, buffer, {
      contentType: file.type || 'application/octet-stream',
      upsert: true
    });

  if (error) {
    throw new Error("Supabase Storage Error: " + error.message);
  }

  const { data: publicUrlData } = supabase.storage
    .from('documents')
    .getPublicUrl(filename);

  return { url: publicUrlData.publicUrl, localPath: filename };
}

export function getUploadDir(): string {
  return path.join(os.tmpdir(), "bhuraksha-uploads");
}
