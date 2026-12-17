import crypto from 'node:crypto';
import net from 'node:net';
import path from 'node:path';
import dotenv from 'dotenv';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const PUBLIC_IP = process.env.PUBLIC_IP || '191.215.48.135';
const FTP_PORT = Number(process.env.FTP_PORT || 2121);
const PASV_MIN = Number(process.env.PASV_MIN || 40000);
const PASV_MAX = Number(process.env.PASV_MAX || 40050);
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB limit
const CONCURRENCY = Number(process.env.CONCURRENCY || 3);

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('[Cloud Bridge] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

let nextPasvPort = PASV_MIN;
function allocatePasvPort() {
  const port = nextPasvPort;
  nextPasvPort = nextPasvPort >= PASV_MAX ? PASV_MIN : nextPasvPort + 1;
  return port;
}

async function compressToMax3Mb(inputBuffer) {
  const pipeline = sharp(inputBuffer).rotate().resize({
    width: 2400,
    height: 2400,
    fit: 'inside',
    withoutEnlargement: true,
  });

  for (const quality of [86, 78, 68, 56]) {
    const out = await pipeline.clone().jpeg({ quality, mozjpeg: true }).toBuffer();
    if (out.length <= MAX_UPLOAD_BYTES) return out;
  }

  throw new Error('Image still exceeds 3 MB after compression.');
}

// 3x Parallel Upload Queue
const queue = [];
let activeWorkers = 0;

async function processJob(job) {
  const { event, filename, rawBuffer } = job;
  const compressed = await compressToMax3Mb(rawBuffer);
  const storagePath = `events/${event.id}/${crypto.randomUUID()}.jpg`;

  const { error: uploadErr } = await supabase.storage
    .from('photos')
    .upload(storagePath, compressed, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (uploadErr) throw new Error(uploadErr.message);

  const { data: pub } = supabase.storage.from('photos').getPublicUrl(storagePath);

  const { error: insertErr } = await supabase.from('photos').insert({
    event_id: event.id,
    user_id: event.user_id,
    storage_path: storagePath,
    public_url: pub.publicUrl,
    file_size: compressed.length,
  });

  if (insertErr) throw new Error(insertErr.message);

  const { count } = await supabase
    .from('photos')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', event.id);

  if (typeof count === 'number') {
    await supabase.from('events').update({ photo_count: count }).eq('id', event.id);
  }

  console.log(
    `[Cloud Bridge] Uploaded ${filename} (${(compressed.length / 1024).toFixed(0)} KB) -> Event ${event.slug}`
  );
}

function pumpQueue() {
  while (activeWorkers < CONCURRENCY && queue.length > 0) {
    const job = queue.shift();
    activeWorkers += 1;
    processJob(job)
      .catch((err) => {
        console.error(`[Cloud Bridge] Failed ${job.filename}: ${err.message}`);
      })
      .finally(() => {
        activeWorkers -= 1;
        pumpQueue();
      });
  }
}

async function authenticateEvent(username, password) {
  if (!username || !password) return null;
  const { data, error } = await supabase
    .from('events')
    .select('id, user_id, slug, title, ftp_password')
    .eq('ftp_username', username)
    .maybeSingle();

  if (error || !data || data.ftp_password !== password) return null;
  return data;
}

const server = net.createServer((socket) => {
  socket.setEncoding('utf8');
  let pendingUser = '';
  let authedEvent = null;
  let dataServer = null;
  let pasvSocket = null;
  let pendingStore = null;

  const send = (msg) => {
    if (!socket.destroyed) {
      console.log(`[FTP ->] ${msg}`);
      socket.write(`${msg}\r\n`);
    }
  };

  send('220 AGAM Cloud DSLR FTP Ready');

  socket.on('data', async (chunk) => {
    const lines = chunk.split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      const spaceIdx = line.indexOf(' ');
      const cmd = (spaceIdx === -1 ? line : line.slice(0, spaceIdx)).toUpperCase();
      const arg = spaceIdx === -1 ? '' : line.slice(spaceIdx + 1).trim();
      console.log(`[FTP <-] ${cmd}${cmd === 'PASS' ? ' ***' : arg ? ` ${arg}` : ''}`);

      switch (cmd) {
        case 'USER':
          pendingUser = arg;
          authedEvent = null;
          send('331 Password required');
          break;
        case 'PASS': {
          const event = await authenticateEvent(pendingUser, arg);
          if (!event) {
            send('530 Login incorrect');
          } else {
            authedEvent = event;
            console.log(`[FTP] Camera logged in for event: ${event.slug}`);
            send('230 Login successful');
          }
          break;
        }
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
        case 'CDUP':
        case 'XCUP':
          send('250 Directory successfully changed');
          break;
        case 'MKD':
        case 'XMKD':
          send(`257 "${arg || '/'}" created`);
          break;
        case 'TYPE':
        case 'MODE':
        case 'STRU':
        case 'OPTS':
        case 'NOOP':
          send('200 OK');
          break;
        case 'SIZE':
          send('550 File not found');
          break;
        case 'LIST':
        case 'NLST':
        case 'MLSD': {
          if (!authedEvent) {
            send('530 Please login first');
            break;
          }
          send('150 Opening ASCII mode data connection for file list');
          const finishList = (dSock) => {
            try {
              dSock.end();
            } catch {
              // Ignore
            }
            try {
              if (dataServer) dataServer.close();
            } catch {
              // Ignore
            }
            pasvSocket = null;
            send('226 Transfer complete');
          };
          if (pasvSocket) finishList(pasvSocket);
          else pendingStore = '__LIST__';
          break;
        }
        case 'PASV':
        case 'EPSV': {
          if (!authedEvent) {
            send('530 Please login first');
            break;
          }
          if (dataServer) {
            try {
              dataServer.close();
            } catch {
              // Ignore
            }
          }
          pasvSocket = null;
          pendingStore = null;
          const port = allocatePasvPort();
          dataServer = net.createServer((dSock) => {
            pasvSocket = dSock;
            if (pendingStore === '__LIST__') {
              pendingStore = null;
              try {
                dSock.end();
              } catch {
                // Ignore
              }
              try {
                if (dataServer) dataServer.close();
              } catch {
                // Ignore
              }
              pasvSocket = null;
              send('226 Transfer complete');
            } else if (pendingStore) {
              handleStore(dSock, pendingStore);
              pendingStore = null;
            }
          });
          dataServer.listen(port, '0.0.0.0', () => {
            if (cmd === 'EPSV') {
              send(`229 Entering Extended Passive Mode (|||${port}|)`);
            } else {
              send(
                `227 Entering Passive Mode (${PUBLIC_IP.replace(/\./g, ',')},${Math.floor(port / 256)},${port % 256})`
              );
            }
          });
          break;
        }
        case 'STOR': {
          if (!authedEvent) {
            send('530 Please login first');
            break;
          }
          const filename = path.basename(arg || `shot-${Date.now()}.jpg`);
          if (!/\.(jpe?g|png|webp)$/i.test(filename)) {
            send('553 Only JPEG/PNG/WebP images are accepted');
            break;
          }
          send('150 Opening binary mode data connection');
          if (pasvSocket) handleStore(pasvSocket, filename);
          else pendingStore = filename;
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

  function handleStore(dSock, filename) {
    const chunks = [];
    let total = 0;
    const MAX_RAW_BYTES = 45 * 1024 * 1024;

    dSock.on('data', (chunk) => {
      total += chunk.length;
      if (total <= MAX_RAW_BYTES) chunks.push(chunk);
    });

    dSock.on('end', () => {
      send('226 Transfer complete');
      try {
        if (dataServer) dataServer.close();
      } catch {
        // Ignore
      }
      pasvSocket = null;

      if (total > 0 && total <= MAX_RAW_BYTES && authedEvent) {
        queue.push({
          event: authedEvent,
          filename,
          rawBuffer: Buffer.concat(chunks),
        });
        pumpQueue();
      }
    });

    dSock.on('error', () => {
      send('426 Transfer aborted');
    });
  }

  socket.on('error', () => {});
  socket.on('close', () => {
    try {
      if (dataServer) dataServer.close();
    } catch {
      // Ignore
    }
  });
});

server.listen(FTP_PORT, '0.0.0.0', () => {
  console.log('====================================================');
  console.log('AGAM Cloud DSLR FTP Bridge Running');
  console.log(`Public IP   : ${PUBLIC_IP}`);
  console.log(`FTP Port    : ${FTP_PORT}`);
  console.log(`PASV Range  : ${PASV_MIN}-${PASV_MAX}`);
  console.log(`Concurrency : ${CONCURRENCY} parallel uploads`);
  console.log('====================================================');
});
