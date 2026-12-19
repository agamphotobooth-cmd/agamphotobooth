import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';

function createMockSupabase() {
  const users = {
    'token-a': { id: 'user-a', email: 'a@agam.in', user_metadata: { studio_name: 'Studio A' } },
    'token-b': { id: 'user-b', email: 'b@agam.in', user_metadata: { studio_name: 'Studio B' } },
  };
  const profiles = {
    'user-a': { id: 'user-a', email: 'a@agam.in', studio_name: 'Studio A', created_at: '2026-11-27T00:00:00Z' },
    'user-b': { id: 'user-b', email: 'b@agam.in', studio_name: 'Studio B', created_at: '2026-11-27T00:00:00Z' },
  };
  const userRoles = {
    'user-a': { user_id: 'user-a', role: 'studio_owner' },
    'user-b': { user_id: 'user-b', role: 'studio_owner' },
  };
  const events = [];
  const photos = [];
  let eventSeq = 1;
  let photoSeq = 1;

  return {
    profiles,
    userRoles,
    events,
    photos,
    auth: {
      async getUser(token) {
        const user = users[token];
        if (!user) return { data: { user: null }, error: new Error('Invalid token') };
        return { data: { user }, error: null };
      },
    },
    from(table) {
      if (table === 'events') {
        let mode = 'select';
        let insertPayload = null;
        const filters = {};

        const chain = {
          select() {
            return chain;
          },
          insert(payload) {
            mode = 'insert';
            insertPayload = payload;
            return chain;
          },
          update(payload) {
            mode = 'update';
            insertPayload = payload;
            return chain;
          },
          delete() {
            mode = 'delete';
            return chain;
          },
          eq(col, val) {
            filters[col] = val;
            return chain;
          },
          order() {
            return chain;
          },
          then(resolve) {
            // Supports `await db.from('events')...` for list queries
            const rows = events.filter((e) =>
              Object.entries(filters).every(([k, v]) => e[k] === v)
            );
            resolve({ data: rows, error: null });
          },
          async single() {
            if (mode === 'insert') {
              const row = {
                id: `evt-${eventSeq++}`,
                photo_count: 0,
                created_at: new Date().toISOString(),
                ...insertPayload,
              };
              events.push(row);
              return { data: row, error: null };
            }
            return { data: null, error: null };
          },
          async maybeSingle() {
            if (mode === 'delete') {
              const idx = events.findIndex((e) =>
                Object.entries(filters).every(([k, v]) => e[k] === v)
              );
              if (idx === -1) return { data: null, error: null };
              const [removed] = events.splice(idx, 1);
              return { data: { id: removed.id }, error: null };
            }
            if (mode === 'update') {
              const idx = events.findIndex((e) =>
                Object.entries(filters).every(([k, v]) => e[k] === v)
              );
              if (idx === -1) return { data: null, error: null };
              events[idx] = { ...events[idx], ...insertPayload };
              return { data: events[idx], error: null };
            }
            const found = events.find((e) =>
              Object.entries(filters).every(([k, v]) => e[k] === v)
            );
            return { data: found || null, error: null };
          },
        };
        return chain;
      }

      if (table === 'photos') {
        let mode = 'select';
        let insertPayload = null;
        const filters = {};

        const chain = {
          select() {
            return chain;
          },
          insert(payload) {
            mode = 'insert';
            insertPayload = payload;
            return chain;
          },
          eq(col, val) {
            filters[col] = val;
            return chain;
          },
          order() {
            return chain;
          },
          then(resolve) {
            const rows = photos.filter((p) =>
              Object.entries(filters).every(([k, v]) => p[k] === v)
            );
            resolve({ data: rows, error: null });
          },
          async single() {
            if (mode === 'insert') {
              const row = {
                id: `photo-${photoSeq++}`,
                is_hidden: false,
                created_at: new Date().toISOString(),
                ...insertPayload,
              };
              photos.push(row);
              return { data: row, error: null };
            }
            return { data: null, error: null };
          },
          async maybeSingle() {
            const found = photos.find((p) =>
              Object.entries(filters).every(([k, v]) => p[k] === v)
            );
            return { data: found || null, error: null };
          },
        };
        return chain;
      }

      const store = table === 'profiles' ? profiles : userRoles;
      const keyField = table === 'profiles' ? 'id' : 'user_id';
      let mode = 'select';
      let updatePayload = null;
      let eqVal = null;

      const chain = {
        select() {
          return chain;
        },
        update(payload) {
          mode = 'update';
          updatePayload = payload;
          return chain;
        },
        eq(col, val) {
          if (col === keyField) eqVal = val;
          return chain;
        },
        async maybeSingle() {
          return { data: store[eqVal] || null, error: null };
        },
        async single() {
          if (mode === 'update') {
            store[eqVal] = { ...store[eqVal], ...updatePayload };
          }
          return { data: store[eqVal] || null, error: null };
        },
      };
      return chain;
    },
  };
}

describe('AGAM Backend API Security & Events', () => {
  let server;
  let baseUrl;
  let mockDb;

  before(async () => {
    mockDb = createMockSupabase();
    const app = createApp(mockDb, {
      aiFetchOverride: async (payload) => {
        if (payload.action === 'generate-backdrop') {
          return {
            dataUrl: 'data:image/jpeg;base64,ZmFrZS1iYWNrZHJvcA==',
            provider: 'pollinations_free',
            prompt: payload.prompt,
          };
        }
        return { mode: 'browser' };
      },
    });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('rejects missing or invalid Bearer tokens with 401', async () => {
    const res1 = await fetch(`${baseUrl}/api/dashboard`);
    assert.equal(res1.status, 401);

    const res2 = await fetch(`${baseUrl}/api/events`, {
      headers: { Authorization: 'Bearer invalid-token' },
    });
    assert.equal(res2.status, 401);
  });

  it('returns 503 when server credentials are missing', async () => {
    const unconfiguredApp = createApp(null);
    const srv = http.createServer(unconfiguredApp);
    await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
    const { port } = srv.address();
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/dashboard`, {
        headers: { Authorization: 'Bearer token-a' },
      });
      assert.equal(res.status, 503);
    } finally {
      await new Promise((resolve) => srv.close(resolve));
    }
  });

  it('isolates dashboard reads per authenticated user', async () => {
    const resA = await fetch(`${baseUrl}/api/dashboard`, {
      headers: { Authorization: 'Bearer token-a' },
    });
    assert.equal(resA.status, 200);
    const bodyA = await resA.json();
    assert.equal(bodyA.profile.id, 'user-a');
    assert.equal(bodyA.profile.studio_name, 'Studio A');
    assert.equal(bodyA.profile.role, 'studio_owner');
  });

  it('enforces studio_name length and ignores role/email/id injection on PATCH /api/profile', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: JSON.stringify({ studio_name: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    const patchRes = await fetch(`${baseUrl}/api/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: JSON.stringify({
        id: 'user-b',
        role: 'super_admin',
        email: 'hacked@evil.com',
        studio_name: '  Kaveri Studio  ',
      }),
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.profile.id, 'user-a');
    assert.equal(patched.profile.studio_name, 'Kaveri Studio');
    assert.equal(mockDb.profiles['user-b'].studio_name, 'Studio B');
  });

  it('creates, lists, and isolates events per user', async () => {
    const badPin = await fetch(`${baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: JSON.stringify({
        title: 'Ananya & Rohan',
        function_type: 'Haldi',
        event_date: '2026-11-26',
        guest_pin: '12',
      }),
    });
    assert.equal(badPin.status, 400);

    const createRes = await fetch(`${baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: JSON.stringify({
        title: 'Ananya & Rohan',
        function_type: 'Haldi',
        event_date: '2026-11-26',
        venue: 'Chennai Mandapam',
        guest_pin: '4829',
      }),
    });
    assert.equal(createRes.status, 201);
    const { event } = await createRes.json();
    assert.equal(event.title, 'Ananya & Rohan');
    assert.match(event.slug, /^ananya-rohan-haldi-/);

    // User B cannot see User A's event
    const listB = await fetch(`${baseUrl}/api/events`, {
      headers: { Authorization: 'Bearer token-b' },
    });
    const bodyB = await listB.json();
    assert.equal(bodyB.events.length, 0);

    // User B cannot delete User A's event
    const delB = await fetch(`${baseUrl}/api/events?id=${event.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer token-b' },
    });
    assert.equal(delB.status, 404);

    // User A can list and delete their own event
    const listA = await fetch(`${baseUrl}/api/events`, {
      headers: { Authorization: 'Bearer token-a' },
    });
    const bodyA = await listA.json();
    assert.equal(bodyA.events.length, 1);

    const delA = await fetch(`${baseUrl}/api/events?id=${event.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer token-a' },
    });
    assert.equal(delA.status, 200);
  });

  it('updates kiosk & print settings via PATCH /api/events with strict user isolation', async () => {
    const createRes = await fetch(`${baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: JSON.stringify({
        title: 'Meera & Karthik',
        function_type: 'Reception',
        event_date: '2026-12-20',
      }),
    });
    assert.equal(createRes.status, 201);
    const { event } = await createRes.json();
    assert.equal(event.kiosk_pin, '1234');
    assert.equal(event.print_preset, '4x6_landscape');

    // User B cannot update User A's kiosk config
    const patchB = await fetch(`${baseUrl}/api/events`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-b' },
      body: JSON.stringify({ eventId: event.id, kiosk_pin: '9999' }),
    });
    assert.equal(patchB.status, 404);

    // Invalid custom dimensions rejected
    const badDims = await fetch(`${baseUrl}/api/events`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: JSON.stringify({
        eventId: event.id,
        print_preset: 'custom',
        print_width_mm: 10,
        print_height_mm: 900,
      }),
    });
    assert.equal(badDims.status, 400);

    // Valid custom print dimensions + kiosk PIN saved
    const patchA = await fetch(`${baseUrl}/api/events`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: JSON.stringify({
        eventId: event.id,
        kiosk_pin: '7788',
        print_preset: 'custom',
        print_width_mm: 127,
        print_height_mm: 177.8,
        branding_overlay: false,
      }),
    });
    assert.equal(patchA.status, 200);
    const patched = await patchA.json();
    assert.equal(patched.event.kiosk_pin, '7788');
    assert.equal(patched.event.print_preset, 'custom');
    assert.equal(patched.event.print_width_mm, 127);
    assert.equal(patched.event.print_height_mm, 177.8);
    assert.equal(patched.event.branding_overlay, false);
  });

  it('serves single-photo QR download via GET /api/gallery?photoId=... and blocks hidden photos', async () => {
    const evt = mockDb.events[0];
    mockDb.photos.push(
      {
        id: 'pub-photo-1',
        event_id: evt.id,
        user_id: 'user-a',
        public_url: 'https://cdn.example.com/pub1.jpg',
        is_hidden: false,
        created_at: '2026-12-20T10:00:00Z',
      },
      {
        id: 'hid-photo-2',
        event_id: evt.id,
        user_id: 'user-a',
        public_url: 'https://cdn.example.com/hid2.jpg',
        is_hidden: true,
        created_at: '2026-12-20T10:05:00Z',
      }
    );

    const okRes = await fetch(`${baseUrl}/api/gallery?photoId=pub-photo-1`);
    assert.equal(okRes.status, 200);
    const okBody = await okRes.json();
    assert.equal(okBody.photo.id, 'pub-photo-1');
    assert.equal(okBody.event.title, evt.title);

    const hiddenRes = await fetch(`${baseUrl}/api/gallery?photoId=hid-photo-2`);
    assert.equal(hiddenRes.status, 404);
  });

  it('validates and serves /api/ai zero-cost capabilities and backdrop generation', async () => {
    const unauth = await fetch(`${baseUrl}/api/ai`);
    assert.equal(unauth.status, 401);

    const capRes = await fetch(`${baseUrl}/api/ai`, {
      headers: { Authorization: 'Bearer token-a' },
    });
    assert.equal(capRes.status, 200);
    const capBody = await capRes.json();
    assert.equal(capBody.capabilities.zeroCostReady, true);

    const shortPrompt = await fetch(`${baseUrl}/api/ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: JSON.stringify({ action: 'generate-backdrop', prompt: 'hi' }),
    });
    assert.equal(shortPrompt.status, 400);

    const genRes = await fetch(`${baseUrl}/api/ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: JSON.stringify({
        action: 'generate-backdrop',
        prompt: 'Royal golden palace courtyard with marigold flowers',
        style: 'Royal Palace',
      }),
    });
    assert.equal(genRes.status, 200);
    const genBody = await genRes.json();
    assert.equal(genBody.provider, 'pollinations_free');
    assert.match(genBody.dataUrl, /^data:image\//);
  });
});
