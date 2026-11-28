import http from 'node:http';
import net from 'node:net';
import dgram from 'node:dgram';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INCOMING_DIR = path.join(__dirname, 'incoming');
const ENV_PATH = path.join(__dirname, '.env');
const MAX_BYTES = 3 * 1024 * 1024;
const MIME_MAP = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

if (!fs.existsSync(INCOMING_DIR)) fs.mkdirSync(INCOMING_DIR, { recursive: true });

function loadEnv() {
  if (!fs.existsSync(ENV_PATH)) return;
  const lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const eventFlagIdx = process.argv.indexOf('--event');
const initialEventId =
  (eventFlagIdx !== -1 ? process.argv[eventFlagIdx + 1] : '') || process.env.EVENT_ID || '';
const API_URL = (process.env.AGAM_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const STUDIO_EMAIL = process.env.STUDIO_EMAIL || '';
const STUDIO_PASSWORD = process.env.STUDIO_PASSWORD || '';
const FTP_PORT = Number(process.env.FTP_PORT || 2121);
const CONTROL_PORT = Number(process.env.BRIDGE_PORT || 4321);

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const iface of nets[name]) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return '127.0.0.1';
}

const LAN_IP = getLanIp();

// Runtime bridge state
const state = {
  activeEventId: initialEventId || null,
  activeEventTitle: '',
  activeCameraId: initialEventId ? 'hot-folder' : null,
  receiving: Boolean(initialEventId),
  apiUrl: API_URL,
  uploadedCount: 0,
  lastPhotoAt: null,
  lastError: '',
};

let browserAccessToken = null;
let cachedEnvToken = null;
let envTokenExpiresAt = 0;

// Registry of available cameras/sources
const cameras = new Map([
  [
    'hot-folder',
    {
      id: 'hot-folder',
      name: 'USB / Hot Folder',
      type: 'hot_folder',
      detail: 'bridge/incoming/',
      status: 'ready',
      lastSeenAt: Date.now(),
    },
  ],
]);

async function getAccessToken() {
  if (browserAccessToken) return browserAccessToken;

  if (cachedEnvToken && Date.now() < envTokenExpiresAt - 60_000) {
    return cachedEnvToken;
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !STUDIO_EMAIL || !STUDIO_PASSWORD) {
    throw new Error('Connect from the Event page or set STUDIO_EMAIL/STUDIO_PASSWORD in bridge/.env.');
  }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ email: STUDIO_EMAIL, password: STUDIO_PASSWORD }),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.msg || 'Studio login failed');
  }

  cachedEnvToken = data.access_token;
  envTokenExpiresAt = Date.now() + (data.expires_in || 3600) * 1000;
  return cachedEnvToken;
}

const processed = new Set();
const uploadQueue = [];
let processingQueue = false;

async function uploadBuffer(filename, mimeType, buffer) {
  if (!state.receiving || !state.activeEventId) {
    console.log(`[AGAM Bridge] Ignored ${filename} (no active event connected).`);
    return;
  }
  if (buffer.length === 0) return;
  if (buffer.length > MAX_BYTES) {
    const msg = `Skipped ${filename} (${(buffer.length / 1024 / 1024).toFixed(2)} MB > 3 MB limit).`;
    state.lastError = msg;
    console.warn(`[AGAM Bridge] ${msg}`);
    return;
  }

  const token = await getAccessToken();
  const targetApi = state.apiUrl || API_URL;

  const signRes = await fetch(`${targetApi}/api/photos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      action: 'sign',
      eventId: state.activeEventId,
      mimeType,
      fileSize: buffer.length,
    }),
  });
  const signData = await signRes.json();
  if (!signRes.ok) throw new Error(signData.error || 'Failed to sign upload');

  const putRes = await fetch(signData.signedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType },
    body: buffer,
  });
  if (!putRes.ok) throw new Error(`Storage upload failed (${putRes.status})`);

  const confirmRes = await fetch(`${targetApi}/api/photos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      action: 'confirm',
      eventId: state.activeEventId,
      storagePath: signData.storagePath,
      fileSize: buffer.length,
    }),
  });
  const confirmData = await confirmRes.json();
  if (!confirmRes.ok) throw new Error(confirmData.error || 'Failed to confirm upload');

  state.uploadedCount += 1;
  state.lastPhotoAt = new Date().toISOString();
  state.lastError = '';
  console.log(`[AGAM Bridge] Uploaded ${filename} -> Event ${state.activeEventId}`);
}

async function drainQueue() {
  if (processingQueue) return;
  processingQueue = true;

  while (uploadQueue.length > 0) {
    const item = uploadQueue[0];
    try {
      const buffer = item.buffer || fs.readFileSync(item.filePath);
      await uploadBuffer(item.filename, item.mimeType, buffer);
      uploadQueue.shift();
    } catch (err) {
      state.lastError = err.message;
      console.error(`[AGAM Bridge] Upload error (retrying in 5s): ${err.message}`);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }

  processingQueue = false;
}

function enqueueFile(filename) {
  const ext = path.extname(filename).toLowerCase();
  const mimeType = MIME_MAP[ext];
  if (!mimeType || processed.has(filename)) return;
  const filePath = path.join(INCOMING_DIR, filename);
  if (!fs.existsSync(filePath)) return;
  processed.add(filename);
  uploadQueue.push({ filename, mimeType, filePath });
  drainQueue();
}

// Watch incoming/ folder
const timers = new Map();
fs.watch(INCOMING_DIR, (_event, filename) => {
  if (!filename) return;
  if (timers.has(filename)) clearTimeout(timers.get(filename));
  timers.set(
    filename,
    setTimeout(() => {
      timers.delete(filename);
      enqueueFile(filename);
    }, 400)
  );
});

// SSDP Discovery for Wi-Fi Cameras (Canon CCAPI / UPnP)
function scanWifiCameras() {
  return new Promise((resolve) => {
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    const searchMsg = Buffer.from(
      'M-SEARCH * HTTP/1.1\r\n' +
        'HOST: 239.255.255.250:1900\r\n' +
        'MAN: "ssdp:discover"\r\n' +
        'MX: 2\r\n' +
        'ST: ssdp:all\r\n\r\n'
    );

    socket.on('message', async (msg, rinfo) => {
      const text = msg.toString('utf8');
      if (!/canon|nikon|sony|fujifilm|ccapi|camera/i.test(text)) return;

      const locMatch = /LOCATION:\s*(.+)/i.exec(text);
      const location = locMatch ? locMatch[1].trim() : '';
      const camId = `wifi-${rinfo.address}`;

      // Probe Canon CCAPI endpoint if available
      let ccapiBase = '';
      if (/canon|ccapi/i.test(text)) {
        try {
          const probe = await fetch(`http://${rinfo.address}:8080/ccapi`, {
            signal: AbortSignal.timeout(1200),
          });
          if (probe.ok) ccapiBase = `http://${rinfo.address}:8080/ccapi`;
        } catch {
          // Not CCAPI on 8080
        }
      }

      cameras.set(camId, {
        id: camId,
        name: ccapiBase ? `Canon Wi-Fi (${rinfo.address})` : `Wi-Fi Camera (${rinfo.address})`,
        type: ccapiBase ? 'wifi_ccapi' : 'wifi_upnp',
        detail: ccapiBase || location || rinfo.address,
        ip: rinfo.address,
        ccapiBase,
        status: 'online',
        lastSeenAt: Date.now(),
      });
    });

    socket.on('error', () => {});
    socket.bind(0, () => {
      try {
        socket.send(searchMsg, 0, searchMsg.length, 1900, '239.255.255.250');
      } catch {
        // Ignore multicast errors
      }
      setTimeout(() => {
        try {
          socket.close();
        } catch {
          // Ignore
        }
        resolve(Array.from(cameras.values()));
      }, 1800);
    });
  });
}

// Canon CCAPI Event Polling Loop (when a Canon CCAPI camera is connected)
let ccapiPolling = false;
async function pollCcapiLoop() {
  if (ccapiPolling) return;
  ccapiPolling = true;

  while (state.receiving && state.activeCameraId) {
    const cam = cameras.get(state.activeCameraId);
    if (!cam || cam.type !== 'wifi_ccapi' || !cam.ccapiBase) break;

    try {
      const res = await fetch(`${cam.ccapiBase}/ver100/event/polling?continue=on`, {
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const evt = await res.json();
        const added = evt?.addedcontents || [];
        for (const contentUrl of added) {
          if (!/\.(jpe?g|png|webp)$/i.test(contentUrl)) continue;
          const fullUrl = contentUrl.startsWith('http')
            ? contentUrl
            : `http://${cam.ip}:8080${contentUrl}`;
          const imgRes = await fetch(fullUrl);
          if (imgRes.ok) {
            const arr = await imgRes.arrayBuffer();
            const filename = path.basename(contentUrl);
            uploadQueue.push({
              filename,
              mimeType: 'image/jpeg',
              buffer: Buffer.from(arr),
            });
            drainQueue();
          }
        }
      }
    } catch {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  ccapiPolling = false;
}

// Lightweight DSLR Wi-Fi FTP Server
function startFtpServer() {
  const ftpServer = net.createServer((socket) => {
    socket.setEncoding('utf8');
    const remoteIp = (socket.remoteAddress || '').replace(/^::ffff:/, '') || 'camera';
    const ftpCamId = `ftp-${remoteIp}`;

    cameras.set(ftpCamId, {
      id: ftpCamId,
      name: `DSLR Wi-Fi FTP (${remoteIp})`,
      type: 'wifi_ftp',
      detail: `Connected via FTP :${FTP_PORT}`,
      ip: remoteIp,
      status: 'online',
      lastSeenAt: Date.now(),
    });

    let dataServer = null;
    let pasvSocket = null;
    let pendingStore = null;

    const send = (msg) => {
      if (!socket.destroyed) socket.write(`${msg}\r\n`);
    };

    send('220 AGAM DSLR Bridge FTP Ready');

    socket.on('data', (chunk) => {
      const lines = chunk.split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        const spaceIdx = line.indexOf(' ');
        const cmd = (spaceIdx === -1 ? line : line.slice(0, spaceIdx)).toUpperCase();
        const arg = spaceIdx === -1 ? '' : line.slice(spaceIdx + 1).trim();

        switch (cmd) {
          case 'USER':
            send('331 Username OK');
            break;
          case 'PASS':
            send('230 Login successful');
            break;
          case 'SYST':
            send('215 UNIX Type: L8');
            break;
          case 'FEAT':
            send('211-Features:\r\n PASV\r\n EPSV\r\n SIZE\r\n211 End');
            break;
          case 'PWD':
          case 'XPWD':
            send('257 "/" is current directory');
            break;
          case 'CWD':
          case 'XCWD':
          case 'MKD':
          case 'XMKD':
          case 'TYPE':
          case 'OPTS':
          case 'NOOP':
            send('200 OK');
            break;
          case 'SIZE':
            send('550 File not found');
            break;
          case 'PASV':
          case 'EPSV': {
            if (dataServer) dataServer.close();
            pasvSocket = null;
            dataServer = net.createServer((dSock) => {
              pasvSocket = dSock;
              if (pendingStore) {
                handleStore(dSock, pendingStore);
                pendingStore = null;
              }
            });
            dataServer.listen(0, '0.0.0.0', () => {
              const port = dataServer.address().port;
              if (cmd === 'EPSV') {
                send(`229 Entering Extended Passive Mode (|||${port}|)`);
              } else {
                const ip = socket.localAddress?.includes('127.0.0.1') ? '127.0.0.1' : LAN_IP;
                send(`227 Entering Passive Mode (${ip.replace(/\./g, ',')},${Math.floor(port / 256)},${port % 256})`);
              }
            });
            break;
          }
          case 'STOR': {
            const safeName = `${Date.now()}-${path.basename(arg || 'dslr.jpg')}`;
            send('150 Opening binary mode data connection');
            if (pasvSocket) handleStore(pasvSocket, safeName);
            else pendingStore = safeName;
            break;
          }
          case 'QUIT':
            send('221 Goodbye');
            socket.end();
            break;
          default:
            send('200 OK');
        }
      }
    });

    function handleStore(dSock, safeName) {
      const destPath = path.join(INCOMING_DIR, safeName);
      const ws = fs.createWriteStream(destPath);
      dSock.pipe(ws);
      dSock.on('end', () => {
        ws.end(() => {
          send('226 Transfer complete');
          if (dataServer) dataServer.close();
          pasvSocket = null;
          const cam = cameras.get(ftpCamId);
          if (cam) cam.lastSeenAt = Date.now();
          console.log(`[FTP] Received from ${remoteIp}: ${safeName}`);
        });
      });
      dSock.on('error', () => {
        ws.destroy();
        send('426 Transfer aborted');
      });
    }

    socket.on('error', () => {});
    socket.on('close', () => {
      if (dataServer) dataServer.close();
    });
  });

  ftpServer.listen(FTP_PORT, '0.0.0.0', () => {
    console.log(`[FTP] DSLR Wi-Fi FTP listening on ${LAN_IP}:${FTP_PORT}`);
  });
}

// Local Control HTTP API (allows EventGalleryPage to discover & connect cameras)
function startControlServer() {
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const urlPath = (req.url || '/').split('?')[0];

    if (req.method === 'GET' && urlPath === '/status') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          lanIp: LAN_IP,
          ftpPort: FTP_PORT,
          incomingDir: INCOMING_DIR,
          ...state,
          cameras: Array.from(cameras.values()),
        })
      );
      return;
    }

    if (req.method === 'POST' && urlPath === '/scan') {
      scanWifiCameras().then((list) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, cameras: list }));
      });
      return;
    }

    if (req.method === 'POST' && urlPath === '/connect') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          if (!body.eventId || !body.cameraId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'eventId and cameraId are required.' }));
            return;
          }
          if (body.accessToken) browserAccessToken = body.accessToken;
          if (body.apiUrl) state.apiUrl = body.apiUrl.replace(/\/$/, '');

          state.activeEventId = body.eventId;
          state.activeEventTitle = body.eventTitle || '';
          state.activeCameraId = body.cameraId;
          state.receiving = true;
          state.lastError = '';

          const cam = cameras.get(body.cameraId);
          if (cam?.type === 'wifi_ccapi') {
            pollCcapiLoop();
          }

          console.log(`[AGAM Bridge] Connected ${body.cameraId} -> Event ${body.eventId}`);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, ...state }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
      return;
    }

    if (req.method === 'POST' && urlPath === '/disconnect') {
      state.receiving = false;
      state.activeCameraId = null;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ...state }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.listen(CONTROL_PORT, '127.0.0.1', () => {
    console.log(`[Control] Bridge UI API listening on http://127.0.0.1:${CONTROL_PORT}`);
  });
}

console.log('====================================================');
console.log('AGAM DSLR Bridge Ready');
console.log(`LAN IP       : ${LAN_IP}`);
console.log(`Watch Folder : ${INCOMING_DIR}`);
if (initialEventId) console.log(`Active Event : ${initialEventId}`);
console.log('====================================================');

startFtpServer();
startControlServer();
scanWifiCameras();
