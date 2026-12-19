import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { createRequireAuth } from './middleware/requireAuth.js';
import { supabaseAdmin } from './supabase.js';
import { createAiRouter } from './routes/ai.js';

const MAX_PHOTO_BYTES = 3 * 1024 * 1024; // 3 MB hard limit
const ALLOWED_MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const PRINT_PRESETS = {
  '4x6_landscape': { width_mm: 152.4, height_mm: 101.6 },
  '4x6_portrait': { width_mm: 101.6, height_mm: 152.4 },
  '2x6_strip': { width_mm: 50.8, height_mm: 152.4 },
  custom: null,
};

const EVENT_BASE_COLS =
  'id, title, function_type, event_date, venue, slug, ftp_username, ftp_password, photo_count, created_at';
const EVENT_KIOSK_COLS =
  `${EVENT_BASE_COLS}, kiosk_pin, print_preset, print_width_mm, print_height_mm, branding_overlay`;

function withEventKioskDefaults(row) {
  if (!row) return row;
  return {
    kiosk_pin: '1234',
    print_preset: '4x6_landscape',
    print_width_mm: 152.4,
    print_height_mm: 101.6,
    branding_overlay: true,
    ...row,
  };
}

function isMissingColumnError(err) {
  if (!err) return false;
  const msg = String(err.message || '');
  return err.code === '42703' || /column .* does not exist/i.test(msg) || /Could not find .* column/i.test(msg);
}

function sanitizeStudioName(raw, fallback = 'My Wedding Studio') {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, 80);
}

function makeEventSlug(title, functionType) {
  const base = `${title}-${functionType}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base || 'event'}-${suffix}`;
}

export function createApp(clientOverride, options = {}) {
  const app = express();
  const db = clientOverride === undefined ? supabaseAdmin : clientOverride;
  const requireAuth = createRequireAuth(clientOverride);

  const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
          return cb(null, true);
        }
        return cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '10mb' }));

  app.use('/api/ai', createAiRouter(requireAuth, options.aiFetchOverride));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'agam-backend', timestamp: new Date().toISOString() });
  });

  app.get('/api/dashboard', requireAuth, async (req, res) => {
    const user = req.user;
    const fallbackStudio = sanitizeStudioName(user.user_metadata?.studio_name);

    let { data: profile, error } = await db
      .from('profiles')
      .select('id, email, studio_name, created_at')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    if (!profile) {
      const { data: inserted, error: insertErr } = await db
        .from('profiles')
        .insert({
          id: user.id,
          email: user.email || '',
          studio_name: fallbackStudio,
        })
        .select('id, email, studio_name, created_at')
        .single();

      if (insertErr) {
        return res.status(500).json({ error: insertErr.message });
      }
      profile = inserted;
    }

    let { data: roleRow, error: roleErr } = await db
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();

    if (roleErr) {
      return res.status(500).json({ error: roleErr.message });
    }

    if (!roleRow) {
      const { data: insertedRole, error: insertRoleErr } = await db
        .from('user_roles')
        .insert({ user_id: user.id, role: 'studio_owner' })
        .select('role')
        .single();

      if (insertRoleErr) {
        return res.status(500).json({ error: insertRoleErr.message });
      }
      roleRow = insertedRole;
    }

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        emailConfirmedAt: user.email_confirmed_at,
      },
      profile: {
        ...profile,
        role: roleRow.role,
      },
    });
  });

  app.patch('/api/profile', requireAuth, async (req, res) => {
    const rawName = req.body?.studio_name;
    const studioName = typeof rawName === 'string' ? rawName.trim() : '';

    if (!studioName || studioName.length > 80) {
      return res.status(400).json({ error: 'Studio name must be between 1 and 80 characters.' });
    }

    const { data: profile, error } = await db
      .from('profiles')
      .update({ studio_name: studioName, updated_at: new Date().toISOString() })
      .eq('id', req.user.id)
      .select('id, email, studio_name, created_at')
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const { data: roleRow } = await db
      .from('user_roles')
      .select('role')
      .eq('user_id', req.user.id)
      .maybeSingle();

    return res.json({
      profile: {
        ...profile,
        role: roleRow?.role || 'studio_owner',
      },
    });
  });

  // --- EVENTS API ---

  app.get('/api/events', requireAuth, async (req, res) => {
    let { data, error } = await db
      .from('events')
      .select(EVENT_KIOSK_COLS)
      .eq('user_id', req.user.id)
      .order('event_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (isMissingColumnError(error)) {
      const fallback = await db
        .from('events')
        .select(EVENT_BASE_COLS)
        .eq('user_id', req.user.id)
        .order('event_date', { ascending: false })
        .order('created_at', { ascending: false });
      data = fallback.data;
      error = fallback.error;
    }

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ events: (data || []).map(withEventKioskDefaults) });
  });

  app.post('/api/events', requireAuth, async (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const functionTypeRaw =
      typeof req.body?.function_type === 'string' ? req.body.function_type.trim() : '';
    const functionType = (functionTypeRaw || 'Reception').slice(0, 50);
    const eventDate = typeof req.body?.event_date === 'string' ? req.body.event_date.trim() : '';
    const venue = typeof req.body?.venue === 'string' ? req.body.venue.trim().slice(0, 120) : '';
    const rawPin = typeof req.body?.guest_pin === 'string' ? req.body.guest_pin.trim() : '';

    if (!title || title.length > 100) {
      return res.status(400).json({ error: 'Event name must be between 1 and 100 characters.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      return res.status(400).json({ error: 'Valid event date (YYYY-MM-DD) is required.' });
    }
    if (rawPin && !/^\d{4}$/.test(rawPin)) {
      return res.status(400).json({ error: 'Guest PIN must be exactly 4 digits or left blank.' });
    }

    const slug = makeEventSlug(title, functionType);
    const ftpPassword = crypto.randomBytes(4).toString('hex');

    const basePayload = {
      user_id: req.user.id,
      title,
      function_type: functionType,
      event_date: eventDate,
      venue,
      slug,
      ftp_username: slug,
      ftp_password: ftpPassword,
      guest_pin: rawPin || null,
    };

    let { data, error } = await db
      .from('events')
      .insert(basePayload)
      .select(EVENT_KIOSK_COLS)
      .single();

    if (isMissingColumnError(error)) {
      const fallback = await db
        .from('events')
        .insert(basePayload)
        .select(EVENT_BASE_COLS)
        .single();
      data = fallback.data;
      error = fallback.error;
    }

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.status(201).json({ event: withEventKioskDefaults(data) });
  });

  app.patch('/api/events', requireAuth, async (req, res) => {
    const eventId = typeof req.body?.eventId === 'string' ? req.body.eventId.trim() : '';
    if (!eventId) {
      return res.status(400).json({ error: 'eventId is required.' });
    }

    const updates = {};

    if (req.body?.kiosk_pin !== undefined) {
      const pin = String(req.body.kiosk_pin || '').trim();
      if (!/^\d{4}$/.test(pin)) {
        return res.status(400).json({ error: 'Kiosk operator PIN must be exactly 4 digits.' });
      }
      updates.kiosk_pin = pin;
    }

    if (req.body?.print_preset !== undefined) {
      const preset = String(req.body.print_preset || '').trim();
      if (!Object.prototype.hasOwnProperty.call(PRINT_PRESETS, preset)) {
        return res.status(400).json({ error: 'Invalid print_preset value.' });
      }
      updates.print_preset = preset;
      const presetDims = PRINT_PRESETS[preset];
      if (presetDims) {
        updates.print_width_mm = presetDims.width_mm;
        updates.print_height_mm = presetDims.height_mm;
      }
    }

    if (req.body?.print_width_mm !== undefined && updates.print_preset !== '4x6_landscape' && updates.print_preset !== '4x6_portrait' && updates.print_preset !== '2x6_strip') {
      const w = Number(req.body.print_width_mm);
      if (!Number.isFinite(w) || w < 30 || w > 600) {
        return res.status(400).json({ error: 'print_width_mm must be between 30 and 600 mm.' });
      }
      updates.print_width_mm = Number(w.toFixed(2));
    }

    if (req.body?.print_height_mm !== undefined && updates.print_preset !== '4x6_landscape' && updates.print_preset !== '4x6_portrait' && updates.print_preset !== '2x6_strip') {
      const h = Number(req.body.print_height_mm);
      if (!Number.isFinite(h) || h < 30 || h > 600) {
        return res.status(400).json({ error: 'print_height_mm must be between 30 and 600 mm.' });
      }
      updates.print_height_mm = Number(h.toFixed(2));
    }

    if (req.body?.branding_overlay !== undefined) {
      updates.branding_overlay = Boolean(req.body.branding_overlay);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid kiosk/event fields provided for update.' });
    }

    let { data, error } = await db
      .from('events')
      .update(updates)
      .eq('id', eventId)
      .eq('user_id', req.user.id)
      .select(EVENT_KIOSK_COLS)
      .maybeSingle();

    if (isMissingColumnError(error)) {
      const existing = await db
        .from('events')
        .select(EVENT_BASE_COLS)
        .eq('id', eventId)
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (existing.error) return res.status(500).json({ error: existing.error.message });
      if (!existing.data) return res.status(404).json({ error: 'Event not found.' });
      return res.json({
        event: { ...withEventKioskDefaults(existing.data), ...updates },
        persistedInLocalFallback: true,
      });
    }

    if (error) return res.status(500).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Event not found.' });

    return res.json({ event: withEventKioskDefaults(data) });
  });

  app.delete('/api/events', requireAuth, async (req, res) => {
    const eventId = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
    if (!eventId) {
      return res.status(400).json({ error: 'Event id query parameter is required.' });
    }

    const { data, error } = await db
      .from('events')
      .delete()
      .eq('id', eventId)
      .eq('user_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    if (!data) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    return res.json({ deletedId: data.id });
  });

  // --- STUDIO PHOTOS API (Authenticated Owner) ---

  async function syncEventPhotoCount(eventId) {
    const { data: rows } = await db
      .from('photos')
      .select('id')
      .eq('event_id', eventId);
    const count = Array.isArray(rows) ? rows.length : 0;
    await db.from('events').update({ photo_count: count }).eq('id', eventId);
  }

  app.get('/api/photos', requireAuth, async (req, res) => {
    const eventId = typeof req.query?.eventId === 'string' ? req.query.eventId.trim() : '';
    if (!eventId) {
      return res.status(400).json({ error: 'eventId query parameter is required.' });
    }

    let { data: event, error: eventErr } = await db
      .from('events')
      .select(EVENT_KIOSK_COLS)
      .eq('id', eventId)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (isMissingColumnError(eventErr)) {
      const fallback = await db
        .from('events')
        .select(EVENT_BASE_COLS)
        .eq('id', eventId)
        .eq('user_id', req.user.id)
        .maybeSingle();
      event = fallback.data;
      eventErr = fallback.error;
    }

    if (eventErr) return res.status(500).json({ error: eventErr.message });
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    const { data: photos, error: photosErr } = await db
      .from('photos')
      .select('id, event_id, public_url, is_hidden, file_size, created_at')
      .eq('event_id', eventId)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (photosErr) return res.status(500).json({ error: photosErr.message });

    return res.json({ event: withEventKioskDefaults(event), photos: photos || [] });
  });

  app.post('/api/photos', requireAuth, async (req, res) => {
    const action = req.body?.action;
    const eventId = typeof req.body?.eventId === 'string' ? req.body.eventId.trim() : '';

    if (!eventId) {
      return res.status(400).json({ error: 'eventId is required.' });
    }

    // Verify authenticated user owns the target event
    const { data: event, error: eventErr } = await db
      .from('events')
      .select('id')
      .eq('id', eventId)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (eventErr) return res.status(500).json({ error: eventErr.message });
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    if (action === 'sign') {
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.toLowerCase() : '';
      const fileSize = Number(req.body?.fileSize || 0);
      const ext = ALLOWED_MIME_EXT[mimeType];

      if (!ext) {
        return res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are allowed.' });
      }
      if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_PHOTO_BYTES) {
        return res.status(400).json({ error: 'File size must be 3 MB or less.' });
      }

      const storagePath = `events/${eventId}/${crypto.randomUUID()}.${ext}`;
      const { data: signed, error: signErr } = await db.storage
        .from('photos')
        .createSignedUploadUrl(storagePath);

      if (signErr) {
        return res.status(500).json({ error: signErr.message });
      }

      const { data: pub } = db.storage.from('photos').getPublicUrl(storagePath);

      return res.json({
        signedUrl: signed.signedUrl,
        token: signed.token,
        storagePath,
        publicUrl: pub.publicUrl,
      });
    }

    if (action === 'confirm') {
      const storagePath = typeof req.body?.storagePath === 'string' ? req.body.storagePath.trim() : '';
      const fileSize = Number(req.body?.fileSize || 0);

      if (!storagePath.startsWith(`events/${eventId}/`)) {
        return res.status(400).json({ error: 'Invalid storagePath for this event.' });
      }
      if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_PHOTO_BYTES) {
        return res.status(400).json({ error: 'File size must be 3 MB or less.' });
      }

      const { data: pub } = db.storage.from('photos').getPublicUrl(storagePath);

      const baseInsert = {
        event_id: eventId,
        user_id: req.user.id,
        storage_path: storagePath,
        public_url: pub.publicUrl,
        file_size: Math.round(fileSize),
      };

      const extendedInsert = { ...baseInsert };
      if (typeof req.body?.source === 'string' && req.body.source.trim()) {
        extendedInsert.source = req.body.source.trim().slice(0, 32);
      }
      if (
        typeof req.body?.groupType === 'string' &&
        ['solo', 'couple', 'group'].includes(req.body.groupType)
      ) {
        extendedInsert.group_type = req.body.groupType;
      }
      if (typeof req.body?.backdropId === 'string' && req.body.backdropId.trim()) {
        extendedInsert.backdrop_id = req.body.backdropId.trim().slice(0, 64);
      }
      if (typeof req.body?.consentAcceptedAt === 'string' && req.body.consentAcceptedAt.trim()) {
        const parsed = Date.parse(req.body.consentAcceptedAt);
        if (!Number.isNaN(parsed)) {
          extendedInsert.consent_accepted_at = new Date(parsed).toISOString();
        }
      }

      let { data: photo, error: insertErr } = await db
        .from('photos')
        .insert(extendedInsert)
        .select('id, event_id, public_url, is_hidden, file_size, created_at')
        .single();

      if (isMissingColumnError(insertErr)) {
        const fallback = await db
          .from('photos')
          .insert(baseInsert)
          .select('id, event_id, public_url, is_hidden, file_size, created_at')
          .single();
        photo = fallback.data;
        insertErr = fallback.error;
      }

      if (insertErr) return res.status(500).json({ error: insertErr.message });

      await syncEventPhotoCount(eventId);
      return res.status(201).json({ photo });
    }

    return res.status(400).json({ error: 'Invalid action. Expected "sign" or "confirm".' });
  });

  app.patch('/api/photos', requireAuth, async (req, res) => {
    const photoId = typeof req.body?.photoId === 'string' ? req.body.photoId.trim() : '';
    const isHidden = Boolean(req.body?.is_hidden);

    if (!photoId) {
      return res.status(400).json({ error: 'photoId is required.' });
    }

    const { data: photo, error } = await db
      .from('photos')
      .update({ is_hidden: isHidden })
      .eq('id', photoId)
      .eq('user_id', req.user.id)
      .select('id, event_id, public_url, is_hidden, file_size, created_at')
      .maybeSingle();

    if (error) return res.status(500).json({ error: error.message });
    if (!photo) return res.status(404).json({ error: 'Photo not found.' });

    return res.json({ photo });
  });

  app.delete('/api/photos', requireAuth, async (req, res) => {
    const photoId = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
    if (!photoId) {
      return res.status(400).json({ error: 'Photo id query parameter is required.' });
    }

    const { data: deleted, error } = await db
      .from('photos')
      .delete()
      .eq('id', photoId)
      .eq('user_id', req.user.id)
      .select('id, event_id, storage_path')
      .maybeSingle();

    if (error) return res.status(500).json({ error: error.message });
    if (!deleted) return res.status(404).json({ error: 'Photo not found.' });

    if (deleted.storage_path) {
      await db.storage.from('photos').remove([deleted.storage_path]);
    }
    await syncEventPhotoCount(deleted.event_id);

    return res.json({ deletedId: deleted.id });
  });

  // --- PUBLIC GUEST GALLERY API (No Login Required) ---

  app.get('/api/gallery', async (req, res) => {
    if (!db) {
      return res.status(503).json({
        error: 'Supabase is not configured on the backend.',
      });
    }

    const photoId = typeof req.query?.photoId === 'string' ? req.query.photoId.trim() : '';
    if (photoId) {
      const { data: photo, error: photoErr } = await db
        .from('photos')
        .select('id, event_id, public_url, is_hidden, created_at')
        .eq('id', photoId)
        .maybeSingle();

      if (photoErr) return res.status(500).json({ error: photoErr.message });
      if (!photo || photo.is_hidden) {
        return res.status(404).json({ error: 'Photo not found.' });
      }

      const { data: event, error: eventErr } = await db
        .from('events')
        .select('id, title, function_type, event_date, venue, slug')
        .eq('id', photo.event_id)
        .maybeSingle();

      if (eventErr) return res.status(500).json({ error: eventErr.message });
      if (!event) return res.status(404).json({ error: 'Event not found.' });

      return res.json({
        photo: {
          id: photo.id,
          public_url: photo.public_url,
          created_at: photo.created_at,
        },
        event,
      });
    }

    const slug = typeof req.query?.slug === 'string' ? req.query.slug.trim() : '';
    if (!slug) {
      return res.status(400).json({ error: 'slug or photoId query parameter is required.' });
    }

    const { data: event, error: eventErr } = await db
      .from('events')
      .select('id, title, function_type, event_date, venue, slug')
      .eq('slug', slug)
      .maybeSingle();

    if (eventErr) return res.status(500).json({ error: eventErr.message });
    if (!event) return res.status(404).json({ error: 'Gallery not found.' });

    const { data: photos, error: photosErr } = await db
      .from('photos')
      .select('id, public_url, created_at')
      .eq('event_id', event.id)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false });

    if (photosErr) return res.status(500).json({ error: photosErr.message });

    return res.json({ event, photos: photos || [] });
  });

  return app;
}

const app = createApp();
export default app;
