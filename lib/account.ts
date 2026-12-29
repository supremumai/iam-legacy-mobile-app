import { supabase } from './supabase';

// Images attached to community events stay: events outlive the admin who made them.
const PERSONAL_FOLDERS = ['avatar', 'cover', 'posts'];
const PAGE = 100;

async function listPersonalFiles(userId: string): Promise<string[]> {
  const paths: string[] = [];
  for (const folder of PERSONAL_FOLDERS) {
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await supabase.storage
        .from('media')
        .list(`${userId}/${folder}`, { limit: PAGE, offset });
      if (error) throw error;
      for (const file of data ?? []) paths.push(`${userId}/${folder}/${file.name}`);
      if (!data || data.length < PAGE) break;
    }
  }
  return paths;
}

/**
 * Permanently deletes the signed-in user: the auth account, the profile and
 * everything that belongs to it (see 004_account_deletion.sql), then their
 * uploaded photos. Throws if the account was not deleted.
 *
 * Photos go last so that a refused deletion never leaves a live account without
 * its images. The access token stays valid for Storage until it expires.
 */
export async function deleteMyAccount(userId: string): Promise<void> {
  const files = await listPersonalFiles(userId);

  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;

  for (let i = 0; i < files.length; i += PAGE) {
    const batch = files.slice(i, i + PAGE);
    for (let attempt = 1; attempt <= 3; attempt++) {
      const { error: removeError } = await supabase.storage.from('media').remove(batch);
      if (!removeError) break;
      if (attempt === 3) console.warn('[Account] photo cleanup failed:', removeError.message);
    }
  }
}
