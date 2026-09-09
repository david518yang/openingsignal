// Route ONLY the registered OAuth callback to the customer Next.js backend.
// This worker stores no secrets and intentionally emits no request logs.
export async function forwardCallback(request, fetcher = fetch) {
  const incoming = new URL(request.url);
  const safeHeaders = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
  if (incoming.hostname !== 'api.openingsignal.com' || incoming.protocol !== 'https:' || incoming.pathname !== '/integrations/salesforce/callback') {
    return new Response('Not found', { status: 404, headers: safeHeaders });
  }
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: { ...safeHeaders, Allow: 'GET' } });
  const target = new URL('https://www.openingsignal.com/integrations/salesforce/callback');
  for (const name of ['code', 'state', 'error']) {
    const value = incoming.searchParams.get(name);
    if (value !== null) target.searchParams.set(name, value);
  }
  const headers = new Headers();
  // Forward only the OAuth browser-binding cookie, not unrelated API sessions.
  const binding = (request.headers.get('cookie') || '').split(';').map(value => value.trim()).filter(value => value.startsWith('os_salesforce_oauth='));
  if (binding.length === 1) headers.set('cookie', binding[0]);
  try {
    const upstream = await fetcher(target.href, { method: 'GET', headers, redirect: 'manual', signal: AbortSignal.timeout(65000) });
    const response = new Response(upstream.body, upstream);
    for (const [key, value] of Object.entries(safeHeaders)) response.headers.set(key, value);
    return response;
  } catch {
    return new Response('Salesforce connection is temporarily unavailable. Return to OpeningSignal and reconnect.', { status: 502, headers: safeHeaders });
  }
}
export default { fetch: request => forwardCallback(request) };
