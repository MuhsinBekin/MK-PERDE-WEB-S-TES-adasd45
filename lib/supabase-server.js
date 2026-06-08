const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SUPABASE_STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'public';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.warn('Supabase env vars not set: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function uploadFileToBucket(localPath, destPath, opts = { upsert: true }) {
  const fs = require('fs');
  if (!fs.existsSync(localPath)) throw new Error('Local file not found: ' + localPath);
  const stream = fs.createReadStream(localPath);
  const { data, error } = await supabase.storage.from(SUPABASE_STORAGE_BUCKET).upload(destPath, stream, opts);
  if (error) throw error;
  const { data: urlData, error: urlErr } = await supabase.storage.from(SUPABASE_STORAGE_BUCKET).getPublicUrl(destPath);
  if (urlErr) throw urlErr;
  return urlData ? urlData.publicUrl : null;
}

async function getPublicUrl(path) {
  const { data, error } = await supabase.storage.from(SUPABASE_STORAGE_BUCKET).getPublicUrl(path);
  if (error) throw error;
  return data ? data.publicUrl : null;
}

module.exports = {
  supabase,
  uploadFileToBucket,
  getPublicUrl,
};
