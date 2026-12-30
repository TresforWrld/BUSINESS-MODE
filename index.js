'use strict';
/* BUSINESS-MODE — standalone WhatsApp business assistant (Baileys).
 * Link: set OWNER_NUMBER (country code, digits only), start the bot,
 * then WhatsApp -> Settings -> Linked Devices -> Link a device ->
 * "Link with phone number instead" -> enter the pairing code printed
 * in the console. Session is stored in ./session (never commit it). */
const fs = require('fs');
const path = require('path');
const http = require('http');
const pino = require('pino');
const settings = require('./settings');
const { handleMessage } = require('./handler');
const { handleBusinessCall, startBookingReminders } = require('./commands/business');

// Health server for hosts that require binding $PORT (Render etc.).
if (process.env.PORT) {
  http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('BUSINESS-MODE is running.\n');
  }).listen(Number(process.env.PORT), () => console.log(`[HTTP] Health server on port ${process.env.PORT}`));
}

async function start() {
  const {
    default: makeWASocket, useMultiFileAuthState, DisconnectReason,
    fetchLatestBaileysVersion, makeCacheableSignalKeyStore, Browsers,
  } = require('@whiskeysockets/baileys');
  const { Boom } = require('@hapi/boom');

  const sessionDir = process.env.SESSION_DIR || path.join(__dirname, 'session');
  // SESSION_ID (from the ANICADE Bots Telegram linker): restore creds so the
  // bot starts already linked, no console pairing code needed.
  if (process.env.SESSION_ID && !fs.existsSync(path.join(sessionDir, 'creds.json'))) {
    try {
      const raw = String(process.env.SESSION_ID).replace(/^BUSINESS-MODE:~?/, '');
      fs.mkdirSync(sessionDir, { recursive: true });
      fs.writeFileSync(path.join(sessionDir, 'creds.json'), Buffer.from(raw, 'base64'));
      console.log('[SESSION] Restored creds from SESSION_ID');
    } catch (e) { console.warn('[SESSION] Invalid SESSION_ID:', e?.message || e); }
  }
  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  let version;
  try { ({ version } = await fetchLatestBaileysVersion()); } catch (_) {}
  const sock = makeWASocket({
    version,
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' })) },
    logger: pino({ level: 'silent' }),
    browser: Browsers.ubuntu('Chrome'),
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  // Strip the internal plainText flag before anything reaches WhatsApp.
  const origSend = sock.sendMessage.bind(sock);
  sock.sendMessage = (jid, content, opts) => {
    if (content && typeof content === 'object' && 'plainText' in content) {
      const { plainText, ...rest } = content;
      content = rest;
    }
    return origSend(jid, content, opts);
  };

  if (!state.creds.registered) {
    const number = (process.env.PAIRING_NUMBER || settings.ownerNumber || '').replace(/\D/g, '');
    if (number) {
      setTimeout(async () => {
        try {
          const code = await sock.requestPairingCode(number);
          console.log(`\n💼 BUSINESS-MODE pairing code for ${number}: ${code}`);
          console.log('WhatsApp -> Settings -> Linked Devices -> Link a device -> "Link with phone number instead"\n');
        } catch (e) { console.error('[PAIRING] Failed:', e?.message || e); }
      }, 3000);
    } else {
      console.log('[PAIRING] Set OWNER_NUMBER in the environment to get a pairing code.');
    }
  }

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (u) => {
    if (u.connection === 'open') {
      console.log('💼 BUSINESS-MODE connected. Send .business to set up your assistant.');
      try { startBookingReminders(sock); } catch (_) {}
    }
    if (u.connection === 'close') {
      const code = new Boom(u.lastDisconnect?.error)?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) {
        console.error('[CONNECTION] Logged out. Delete ./session and link again.');
        process.exit(1);
      }
      console.log('[CONNECTION] Closed, reconnecting…');
      setTimeout(() => start().catch((e) => console.error(e)), 3000);
    }
  });
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const message of messages) {
      try { await handleMessage(sock, message); }
      catch (e) { console.error('[MESSAGE]', e?.message || e); }
    }
  });
  sock.ev.on('call', async (calls) => {
    try { await handleBusinessCall(sock, calls); } catch (_) {}
  });
  return sock;
}

if (require.main === module) start().catch((e) => { console.error(e); process.exit(1); });
module.exports = { start };
