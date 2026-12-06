import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const privateGallery = process.argv.includes('--private-gallery');
const output = resolve(import.meta.dirname, privateGallery ? 'dist-private' : 'dist');
const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.vtt': 'text/vtt; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
}));
const notFound = await readFile(resolve(output, '404.html'));
const sharedHeaders = {
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
};
if (privateGallery) sharedHeaders['Cache-Control'] = 'private, no-store';

createServer(async (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400, sharedHeaders).end();
    return;
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { ...sharedHeaders, Allow: 'GET, HEAD' }).end();
    return;
  }

  const extension = extname(pathname);
  const file = resolve(output, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
  let contents = notFound;
  let status = 404;
  let type = types.get('.html');

  if (file.startsWith(output + sep) && types.has(extension || '.html')) {
    try {
      if (extension || pathname.endsWith('/')) {
        contents = await readFile(file);
        status = 200;
        type = types.get(extension || '.html');
      } else {
        await readFile(resolve(file, 'index.html'));
        response.writeHead(308, { ...sharedHeaders, Location: encodeURI(pathname + '/') }).end();
        return;
      }
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) {
        response.writeHead(500, sharedHeaders).end();
        return;
      }
    }
  }

  response.writeHead(status, { ...sharedHeaders, 'Content-Type': type, 'Content-Length': contents.length });
  response.end(request.method === 'HEAD' ? undefined : contents);
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Storefront preview is listening.'));
