import { supabaseAdmin } from '../supabase.js';

export function createRequireAuth(clientOverride) {
  const client = clientOverride === undefined ? supabaseAdmin : clientOverride;

  return async function requireAuth(req, res, next) {
    if (!client) {
      return res.status(503).json({
        error: 'Supabase is not configured on the backend. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
      });
    }

    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Missing Authorization Bearer token' });
    }

    try {
      const { data, error } = await client.auth.getUser(token);
      if (error || !data?.user) {
        return res.status(401).json({ error: 'Invalid or expired session token' });
      }
      req.user = data.user;
      return next();
    } catch (_err) {
      return res.status(500).json({ error: 'Authentication verification failed' });
    }
  };
}

export const requireAuth = createRequireAuth();
