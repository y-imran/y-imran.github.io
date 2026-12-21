#!/usr/bin/env node
/**
 * Mirrors the VOTD thumbnails referenced by the JSON into
 * `public/images/votd-thumbnails/` so the Hall of Fame can be hosted on
 * GitHub Pages without relying on tableau.com hotlinking (which blocks
 * browser requests with a 403).
 *
 * Usage:
 *   node scripts/fetch-votd-thumbnails.mjs
 *   node scripts/fetch-votd-thumbnails.mjs --force
 *
 * The script is intentionally non-fatal: if an image cannot be downloaded
 * the build continues and the interface falls back to a graceful placeholder.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const jsonPath = join(root, 'src', 'data', 'viz_of_the_day.json');
const outDir = join(root, 'public', 'images', 'votd-thumbnails');
const force = process.argv.includes('--force');

const EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];

function safeFileName(value) {
  const cleaned = (value ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  return cleaned;
}

function existingFile(slug) {
  return EXTENSIONS.map((extension) => `${slug}${extension}`).find((file) =>
    existsSync(join(outDir, file)),
  );
}

function extensionFor(contentType, url) {
  const type = (contentType ?? '').split(';')[0].trim().toLowerCase();
  if (type === 'image/png') return '.png';
  if (type === 'image/webp') return '.webp';
  if (type === 'image/avif') return '.avif';
  if (type === 'image/svg+xml') return '.svg';
  if (type === 'image/jpeg' || type === 'image/jpg') return '.jpg';

  const fromUrl = url.split('?')[0].match(/\.(jpe?g|png|webp|avif|svg)$/i);
  return fromUrl ? `.${fromUrl[1].toLowerCase().replace('jpeg', 'jpg')}` : '.jpg';
}

async function main() {
  if (!existsSync(jsonPath)) {
    console.warn(`[VOTD] JSON not found at ${jsonPath}; skipping thumbnail mirror.`);
    return;
  }

  const records = JSON.parse(readFileSync(jsonPath, 'utf8'));
  if (!Array.isArray(records) || records.length === 0) {
    console.warn('[VOTD] JSON has no data rows; skipping thumbnail mirror.');
    return;
  }

  mkdirSync(outDir, { recursive: true });

  let downloaded = 0;
  let skipped = 0;
  let failed = 0;

  for (const record of records) {
    const remoteUrl = String(record.thumbnail_url ?? '').trim();
    const slug = safeFileName(String(record.workbook_repo_url ?? ''));
    if (!remoteUrl || !slug) continue;

    if (!force && existingFile(slug)) {
      skipped += 1;
      continue;
    }

    try {
      const response = await fetch(remoteUrl, {
        headers: {
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length === 0) throw new Error('empty response');

      const extension = extensionFor(response.headers.get('content-type'), remoteUrl);
      writeFileSync(join(outDir, `${slug}${extension}`), bytes);
      downloaded += 1;
      console.log(`[VOTD] saved ${slug}${extension}`);
    } catch (error) {
      failed += 1;
      console.warn(`[VOTD] could not mirror ${remoteUrl}: ${error.message}`);
    }
  }

  console.log(
    `[VOTD] thumbnails ready — ${downloaded} downloaded, ${skipped} already present, ${failed} failed.`,
  );
}

await main();
