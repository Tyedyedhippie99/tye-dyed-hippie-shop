const keysByIssuer = new Map();

function decode(segment) {
  return Uint8Array.from(atob(segment.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
}

export async function checkOwner(request, env, fetcher = fetch) {
  const { ACCESS_ISSUER: issuer, ACCESS_AUDIENCE: audience, ACCESS_OWNER_EMAIL: email } = env;
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!issuer || !audience || !email || !token || token.length > 8192) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  try {
    const [header, payload] = parts.slice(0, 2).map(part => JSON.parse(new TextDecoder().decode(decode(part))));
    const now = Date.now() / 1000;
    if (header.alg !== 'RS256' || !header.kid || payload.iss !== issuer ||
        !Array.isArray(payload.aud) || !payload.aud.includes(audience) ||
        typeof payload.exp !== 'number' || payload.exp <= now || (payload.nbf && payload.nbf > now + 30) ||
        payload.email?.toLowerCase() !== email.trim().toLowerCase()) return false;
    // Use only the configured issuer. Neither the JWT nor the request supplies a key URL.
    let cached = keysByIssuer.get(issuer);
    if (!cached || cached.expires < now || !cached.keys.some(key => key.kid === header.kid)) {
      const response = await fetcher(new URL('/cdn-cgi/access/certs', issuer), { signal: AbortSignal.timeout(5000) });
      if (!response.ok) return false;
      const { keys } = await response.json();
      if (!Array.isArray(keys)) return false;
      cached = { keys, expires: now + 1800 };
      keysByIssuer.set(issuer, cached);
    }
    const jwk = cached.keys.find(key => key.kid === header.kid && key.kty === 'RSA');
    if (!jwk) return false;
    const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
    return await crypto.subtle.verify(algorithm, key, decode(parts[2]), new TextEncoder().encode(parts.slice(0, 2).join('.')));
  } catch {
    return false;
  }
}

export async function checkTurnstile(token, env, origin, fetcher = fetch, action = 'custom_order') {
  if (!token || token.length > 2048 || !env.TURNSTILE_SECRET_KEY) return false;
  try {
    const response = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const result = await response.json();
    return result.success === true && result.action === action && result.hostname === new URL(origin).hostname;
  } catch {
    return false;
  }
}
