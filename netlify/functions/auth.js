/**
 * =========================================================================
 * JACK SPARROW ESPORTS - NETLIFY AUTHENTICATION FUNCTION
 * Serverless administrative authentication, session management & HttpOnly cookies
 * =========================================================================
 */

const serverAuth = require('./server_auth');

const TRUSTED_ORIGINS = new Set([
  'https://tournament.jacksparrowesports.site',
  'https://freefirecalc.netlify.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
]);
if (process.env.ALLOWED_ORIGIN) {
  process.env.ALLOWED_ORIGIN.split(',').forEach((o) => {
    const trimmed = o.trim();
    if (trimmed) TRUSTED_ORIGINS.add(trimmed);
  });
}

function getCorsContext(event) {
  const rawOrigin = (event && event.headers && (event.headers.origin || event.headers.Origin)) || '';
  const origin = String(rawOrigin).trim();
  const baseHeaders = {
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin',
    'Content-Type': 'application/json'
  };
  if (origin) {
    if (!TRUSTED_ORIGINS.has(origin)) {
      return { allowed: false, headers: baseHeaders };
    }
    return {
      allowed: true,
      headers: {
        ...baseHeaders,
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true'
      }
    };
  }
  return { allowed: true, headers: baseHeaders };
}

exports.handler = async function(event, context) {
  const cors = getCorsContext(event);
  const CORS_HEADERS = cors.headers;

  if (!cors.allowed) {
    return {
      statusCode: 403,
      headers: CORS_HEADERS,
      body: JSON.stringify({ success: false, error: 'Origin not allowed by CORS policy.' })
    };
  }

  // CORS Preflight
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: CORS_HEADERS,
      body: ''
    };
  }

  // 1. Session Verification (GET)
  if (event.httpMethod === 'GET') {
    const authResult = serverAuth.authenticateRequest({ headers: event.headers });
    if (authResult.authenticated) {
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify({ success: true, authenticated: true, user: authResult.user })
      };
    }
    return {
      statusCode: 401,
      headers: CORS_HEADERS,
      body: JSON.stringify({ success: false, authenticated: false, error: 'No active authenticated session.' })
    };
  }

  // 2. Authentication Actions (POST: login, logout, verify)
  if (event.httpMethod === 'POST') {
    let body = {};
    try {
      body = JSON.parse(event.body || '{}');
    } catch (_) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ success: false, error: 'Malformed JSON payload.' })
      };
    }

    const action = String(body.action || 'login').toLowerCase();

    // Login Action
    if (action === 'login') {
      const loginResult = serverAuth.handleLogin(body.username, body.password);
      if (!loginResult.success) {
        return {
          statusCode: loginResult.status || 401,
          headers: CORS_HEADERS,
          body: JSON.stringify({ success: false, error: loginResult.error })
        };
      }

      const isSecure = (event.headers['x-forwarded-proto'] === 'https') || process.env.NODE_ENV === 'production';
      const cookieHeader = serverAuth.generateSetCookieHeader(loginResult.token, isSecure);

      return {
        statusCode: 200,
        headers: {
          ...CORS_HEADERS,
          'Set-Cookie': cookieHeader
        },
        body: JSON.stringify({
          success: true,
          user: loginResult.user,
          token: loginResult.token
        })
      };
    }

    // Logout Action
    if (action === 'logout') {
      const clearCookie = serverAuth.generateClearCookieHeader();
      return {
        statusCode: 200,
        headers: {
          ...CORS_HEADERS,
          'Set-Cookie': clearCookie
        },
        body: JSON.stringify({ success: true, message: 'Logged out successfully.' })
      };
    }

    // Explicit Session Verify Action
    if (action === 'verify') {
      const authResult = serverAuth.authenticateRequest({ headers: event.headers });
      if (authResult.authenticated) {
        return {
          statusCode: 200,
          headers: CORS_HEADERS,
          body: JSON.stringify({ success: true, authenticated: true, user: authResult.user })
        };
      }
      return {
        statusCode: 401,
        headers: CORS_HEADERS,
        body: JSON.stringify({ success: false, authenticated: false, error: 'Invalid or expired session.' })
      };
    }

    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ success: false, error: 'Unsupported auth action.' })
    };
  }

  return {
    statusCode: 405,
    headers: CORS_HEADERS,
    body: JSON.stringify({ success: false, error: 'Method Not Allowed' })
  };
};
