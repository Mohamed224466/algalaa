import fs from 'node:fs';
import path from 'node:path';
import { getStore } from '@netlify/blobs';

const DATA_STORE_NAME = 'algalaa-store';
const UPLOADS_STORE_NAME = 'algalaa-uploads';

export const ALLOWED_DATA_FILES = {
  'offers.json': 'offers',
  'categories.json': 'categories',
  'faq.json': 'faq',
  'settings.json': 'settings',
  'developer.json': 'developer',
};

export function getDataStore() {
  return getStore({ name: DATA_STORE_NAME, consistency: 'strong' });
}

export function getUploadsStore() {
  return getStore({ name: UPLOADS_STORE_NAME, consistency: 'strong' });
}

export function readStaticDataFile(fileName) {
  const candidates = [
    path.join(process.cwd(), 'src', 'data', fileName),
    path.join(process.cwd(), 'dist', 'data', fileName),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      }
    } catch {}
  }
  try {
    const url = new URL(`../../src/data/${fileName}`, import.meta.url);
    return JSON.parse(fs.readFileSync(url, 'utf8'));
  } catch {}
  return {};
}

export async function getKv(key) {
  try {
    const store = getDataStore();
    const val = await store.get(key, { type: 'json' });
    return val ?? null;
  } catch {
    return null;
  }
}

export async function setKv(key, value) {
  const store = getDataStore();
  await store.setJSON(key, value);
}

export async function loadDataWithStaticFallback(key, staticFile) {
  const fromBlob = await getKv(key);
  if (fromBlob !== null) return fromBlob;
  return readStaticDataFile(staticFile);
}

export async function getComplaintsStore() {
  const data = await getKv('complaints');
  if (data && Array.isArray(data.items)) {
    return {
      nextId: Number(data.nextId) || 1001,
      items: data.items,
    };
  }
  return { nextId: 1001, items: [] };
}

export async function saveComplaintsStore(data) {
  await setKv('complaints', {
    nextId: Number(data.nextId) || 1001,
    items: Array.isArray(data.items) ? data.items : [],
  });
}

export async function saveUploadImage(imgId, mimeType, dataBase64) {
  const uploads = getUploadsStore();
  await uploads.setJSON(imgId, {
    mimeType,
    dataBase64,
    createdAt: new Date().toISOString(),
  });
}

export async function getUploadImage(imgId) {
  try {
    const uploads = getUploadsStore();
    return (await uploads.get(imgId, { type: 'json' })) ?? null;
  } catch {
    return null;
  }
}

export async function deleteUploadImage(imgId) {
  try {
    const uploads = getUploadsStore();
    await uploads.delete(imgId);
  } catch {}
}
