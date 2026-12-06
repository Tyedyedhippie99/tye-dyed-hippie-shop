const maxBody = 4_800_000;
export const emailPattern = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/u;
export const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
};
export const json = (value, status = 200) => Response.json(value, { status, headers: privateHeaders });

export class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function requireInput(condition, message, status) {
  if (!condition) throw new RequestError(message, status);
}

export function value(source, key, label, max, required = true) {
  const raw = source instanceof FormData ? source.get(key) : source[key];
  const string = typeof raw === 'string' ? raw.trim() : '';
  requireInput((!required || string) && string.length <= max && !string.includes('\0'), `Check the ${label} field.`);
  return string;
}

export async function limitedRequest(request, limit = maxBody) {
  requireInput(Number(request.headers.get('Content-Length')) <= limit, 'The upload exceeds the size limit.', 413);
  requireInput(request.body, 'The request body is missing.');
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value: chunk } = await reader.read();
    if (done) break;
    size += chunk.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new RequestError('The upload exceeds the size limit.', 413);
    }
    parts.push(chunk);
  }
  return new Response(new Blob(parts), { headers: { 'Content-Type': request.headers.get('Content-Type') || '' } });
}

export async function readForm(request, limit, message = 'Submit the custom request form.') {
  requireInput(request.headers.get('Content-Type')?.startsWith('multipart/form-data;'), message);
  try {
    return await (await limitedRequest(request, limit)).formData();
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError('The form could not be read.');
  }
}
