import fs from 'node:fs';
import path from 'node:path';

export interface FileDownload {
  url: string;
  name: string;
  size: number;
  fileName: string;
}

interface Options {
  /** Display names keyed by file name without extension. */
  names?: Record<string, string>;
  /** Extensions to include (default: `.md` and `.pdf`). */
  extensions?: string[];
}

const titleCase = (slug: string) =>
  slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

/**
 * Lists downloadable files from a folder inside `public/` so they can be
 * rendered with <DownloadGrid /> — same output as `pdfDownloads()` in
 * `pdf-download.ts`, but for assets served as-is (no bundler import needed).
 *
 * @example
 *   export const files = staticDownloads('downloads', { extensions: ['.md'] });
 */
export function staticDownloads(folder: string, { names = {}, extensions = ['.md', '.pdf'] }: Options = {}): FileDownload[] {
  const dir = path.join(process.cwd(), 'public', folder.replace(/^\/+|\/+$/g, ''));

  if (!fs.existsSync(dir)) {
    throw new Error(`staticDownloads: folder not found — public/${folder}`);
  }

  return fs
    .readdirSync(dir)
    .filter((fileName) => extensions.includes(path.extname(fileName).toLowerCase()))
    .map((fileName) => {
      const slug = fileName.replace(/\.[^.]+$/, '');

      return {
        url: `/${folder.replace(/^\/+|\/+$/g, '')}/${fileName}`,
        name: names[slug] ?? titleCase(slug),
        size: fs.statSync(path.join(dir, fileName)).size,
        fileName,
      };
    })
    .sort((a, b) => a.fileName.localeCompare(b.fileName, undefined, { numeric: true }));
}
