/**
 * Cloudflare Worker — GitHub OAuth Token Exchange
 *
 * Deploy this worker and set the following environment variables in the
 * Cloudflare dashboard (Workers > Your Worker > Settings > Variables):
 *
 *   GITHUB_CLIENT_ID     — Your GitHub OAuth App client ID
 *   GITHUB_CLIENT_SECRET — Your GitHub OAuth App client secret
 *   ALLOWED_ORIGIN       — Your GitHub Pages URL (e.g. https://username.github.io)
 *
 * The worker handles:
 *   POST /callback  — Exchanges a GitHub OAuth code for an access token
 *   OPTIONS *       — CORS preflight
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';

    // Allowed origins: GitHub Pages domain + localhost for development
    const allowedOrigins = [
      env.ALLOWED_ORIGIN,
      'http://localhost:5173',
      'http://localhost:4173',
    ].filter(Boolean);

    const isAllowed = allowedOrigins.some(o => origin === o || origin.startsWith('http://localhost'));
    const corsOrigin = isAllowed ? origin : allowedOrigins[0] || '*';

    const corsHeaders = {
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    };

    // Handle preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // Only handle POST /callback
    if (request.method !== 'POST' || url.pathname !== '/callback') {
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let code;
    try {
      const body = await request.json();
      code = body.code;
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!code) {
      return new Response(JSON.stringify({ error: 'Missing code parameter' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Exchange code for token with GitHub
    try {
      const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code,
        }),
      });

      const tokenData = await tokenResponse.json();

      if (tokenData.error) {
        return new Response(JSON.stringify({ error: tokenData.error_description || tokenData.error }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (!tokenData.access_token) {
        return new Response(JSON.stringify({ error: 'No access token returned from GitHub' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ access_token: tokenData.access_token }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: 'Failed to contact GitHub API', details: String(err) }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  },
};
