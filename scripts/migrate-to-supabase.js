/*
Migration helper: uploads `products.json` entries and product images to Supabase.
Prerequisites:
 - Create a Supabase project and add a table `products(id int primary key, name text, slug text)`
 - Create a table `product_images(id serial primary key, product_id int references products(id), url text, caption text)`
 - Create a storage bucket and set it public (bucket name in SUPABASE_STORAGE_BUCKET)
 - Set env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_STORAGE_BUCKET

Usage:
  node scripts/migrate-to-supabase.js
*/

const fs = require('fs');
const path = require('path');
const { supabase, uploadFileToBucket } = require('../lib/supabase-server');

const productsManifestPath = path.join(__dirname, '..', 'products.json');

async function main() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in env. Aborting.');
    process.exit(1);
  }

  if (!fs.existsSync(productsManifestPath)) {
    console.error('products.json not found at', productsManifestPath);
    process.exit(1);
  }

  const raw = fs.readFileSync(productsManifestPath, 'utf8');
  let products = [];
  try { products = JSON.parse(raw); } catch (e) { console.error('Invalid products.json'); process.exit(1); }
  if (!Array.isArray(products)) { console.error('products.json must be an array'); process.exit(1); }

  for (const p of products) {
    const prod = { id: Number(p.id), name: String(p.name), slug: p.slug ? String(p.slug) : String(p.name).toLowerCase().replace(/[^a-z0-9]+/g, '-') };
    console.log('Upserting product', prod.id, prod.name);
    const { data: d1, error: e1 } = await supabase.from('products').upsert(prod).select();
    if (e1) { console.error('Error upserting product', e1); continue; }

    const uploadDir = path.join(__dirname, '..', 'uploads', 'products', String(prod.id));
    if (!fs.existsSync(uploadDir)) { console.log('No uploads for product', prod.id); continue; }
    const files = fs.readdirSync(uploadDir).filter(f => fs.statSync(path.join(uploadDir, f)).isFile());
    for (const f of files) {
      const local = path.join(uploadDir, f);
      const dest = `products/${prod.id}/${f}`;
      try {
        console.log('Uploading', local, '->', dest);
        const publicUrl = await uploadFileToBucket(local, dest);
        console.log('Uploaded, publicUrl:', publicUrl);
        const { data: imgData, error: imgErr } = await supabase.from('product_images').insert({ product_id: prod.id, url: publicUrl, caption: f }).select();
        if (imgErr) console.error('Error inserting product image record', imgErr);
      } catch (e) {
        console.error('Upload failed for', local, e.message || e);
      }
    }
  }
  console.log('Migration finished');
}

main().catch(e => { console.error(e); process.exit(1); });
