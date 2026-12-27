/**
 * Free-Tier Public Firestore Backup / Export Helper for Planet Bloom
 * Exports publicly readable collections (catalogOverrides, feedback) via the
 * Firestore REST API into backups/planet-bloom-public-<date>.json.
 *
 * Usage: node scripts/export-backup.mjs
 *
 * Note: Private user collections (/users/{uid}/...) are intentionally locked down
 * by firestore.rules and require either the Firebase Console export tool or a
 * local authenticated admin script / gcloud export (not needed on Starter free tier).
 */

import fs from 'node:fs';
import path from 'node:path';

const configPath = path.resolve('firebase-applet-config.json');
if (!fs.existsSync(configPath)) {
  console.error('Missing firebase-applet-config.json');
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const { projectId, firestoreDatabaseId, apiKey } = config;
const dbId = firestoreDatabaseId || '(default)';
const baseUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(dbId)}/documents`;

async function fetchCollection(name) {
  const url = `${baseUrl}/${encodeURIComponent(name)}?pageSize=100${apiKey ? `&key=${encodeURIComponent(apiKey)}` : ''}`;
  const res = await fetch(url);
  if (!res.ok) {
    return { collection: name, status: res.status, error: await res.text(), documents: [] };
  }
  const json = await res.json();
  return { collection: name, status: res.status, documents: json.documents || [] };
}

async function main() {
  const publicCollections = ['catalogOverrides', 'feedback'];
  const backup = {
    exportedAt: new Date().toISOString(),
    projectId,
    databaseId: dbId,
    note: 'Public collections only. Private user data (/users/{uid}/...) is protected by firestore.rules.',
    collections: {},
  };

  for (const col of publicCollections) {
    const result = await fetchCollection(col);
    backup.collections[col] = result;
    console.log(`${col}: status=${result.status}, docs=${result.documents.length}`);
  }

  fs.mkdirSync('backups', { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const outFile = path.join('backups', `planet-bloom-public-${stamp}.json`);
  fs.writeFileSync(outFile, JSON.stringify(backup, null, 2));
  console.log(`\nSaved backup to ${outFile}`);
}

main().catch((err) => {
  console.error('Backup failed:', err);
  process.exit(1);
});
