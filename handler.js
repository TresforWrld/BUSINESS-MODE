'use strict';
/* BUSINESS-MODE message routing: business commands + assistant only.
 * No general-bot commands — customers get the assistant, the owner gets
 * .business setup/management. */
const fs = require('fs');
const path = require('path');
const settings = require('./settings');
const { getMessageText } = require('./lib/downloadOptions');
const {
  businessCommand, handleBusinessMessage, handleBusinessImportSelection,
  handleBusinessSetupSelection, handleSetupImportLink,
  invoiceCommand, myBookingsCommand, cancelBookingCommand,
} = require('./commands/business');
const { transcribeCommand } = require('./commands/transcribe');

const MENU = (p) => [
  '💼 *BUSINESS-MODE* — your WhatsApp business assistant',
  '',
  '*Owner:*',
  `${p}business — setup wizard (name, catalogue, FAQ, hours, payments)`,
  `${p}business on/off — assistant on/off`,
  `${p}business status — orders, appointments, leads`,
  `${p}business import <link> — import from website/Facebook Page`,
  `${p}invoice Name | Item x1 @1500 | tax 16% — PDF invoice`,
  '',
  '*Customers:* just message normally — catalogue, ordering, booking,',
  'payment details and FAQs are answered automatically.',
  `${p}catalogue · ${p}order <item> · ${p}book Tomorrow 10:00 haircut`,
  `${p}mybookings · ${p}cancelbooking <n> · ${p}faq`,
  '',
  `${p}transcribe — reply to a voice note to get its text`,
].join('\n');

/* Menu header image: the yellow BUSINESS-MODE profile logo.
 * Prefer assets/profile.jpg; fall back to the JPEG embedded in
 * assets/profile.svg (the copy that ships in the GitHub repo), so
 * .menu sends the image on any host. Cached after first load. */
let menuImageCache;
function menuImage() {
  if (menuImageCache !== undefined) return menuImageCache;
  try {
    menuImageCache = fs.readFileSync(path.join(__dirname, 'assets', 'profile.jpg'));
  } catch (_) {
    try {
      const svg = fs.readFileSync(path.join(__dirname, 'assets', 'profile.svg'), 'utf8');
      const m = svg.match(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/);
      menuImageCache = m ? Buffer.from(m[1], 'base64') : null;
    } catch (_) { menuImageCache = null; }
  }
  return menuImageCache;
}

function isOwnerMessage(message, senderId) {
  if (message?.key?.fromMe) return true;
  const owner = String(settings.ownerNumber || '').replace(/\D/g, '');
  if (!owner) return false;
  const sender = String(senderId || '').split('@')[0].replace(/\D/g, '');
  const alt = String(message?.key?.participantPn || message?.key?.senderPn || message?.key?.remoteJidAlt || '').split('@')[0].replace(/\D/g, '');
  return sender === owner || alt === owner;
}

async function handleMessage(sock, message) {
  const chatId = message?.key?.remoteJid;
  if (!chatId || chatId === 'status@broadcast' || chatId.endsWith('@newsletter') || chatId.endsWith('@g.us')) return false;
  const senderId = message.key.participant || chatId;
  const text = getMessageText(message);
  const owner = isOwnerMessage(message, senderId);
  const p = settings.prefix || '.';

  // Setup/import selector taps + pasted import link (owner only).
  if (owner) {
    if (await handleBusinessSetupSelection(sock, chatId, message, text, senderId, true)) return true;
    if (await handleBusinessImportSelection(sock, chatId, message, text, senderId, true)) return true;
    if (await handleSetupImportLink(sock, chatId, message, text, true)) return true;
  }

  if (text.startsWith(p)) {
    const [rawCmd = '', ...restParts] = text.slice(p.length).trim().split(/\s+/);
    const cmd = rawCmd.toLowerCase();
    const rest = restParts.join(' ');
    const react = (emoji) => sock.sendMessage(chatId, { react: { text: emoji, key: message.key } }).catch(() => {});
    switch (cmd) {
      case 'menu': case 'help': case 'start': {
        await react('💼');
        const image = menuImage();
        if (image) {
          await sock.sendMessage(chatId, { image, caption: MENU(p) }, { quoted: message });
        } else {
          await sock.sendMessage(chatId, { text: MENU(p) }, { quoted: message });
        }
        return true;
      }
      case 'ping':
        await sock.sendMessage(chatId, { text: '💼 BUSINESS-MODE is online.' }, { quoted: message });
        return true;
      case 'business':
        await react('💼');
        await businessCommand(sock, chatId, message, rest, owner, p);
        return true;
      case 'invoice':
        await invoiceCommand(sock, chatId, message, rest, owner);
        return true;
      case 'mybookings':
        await myBookingsCommand(sock, chatId, message, senderId);
        return true;
      case 'cancelbooking':
        await cancelBookingCommand(sock, chatId, message, senderId, rest);
        return true;
      case 'transcribe':
        await transcribeCommand(sock, chatId, message, rest);
        return true;
      case 'catalogue': case 'catalog': case 'faq': case 'order': case 'book': {
        const arg = cmd === 'catalog' ? 'catalogue' : (rest ? `${cmd} ${rest}` : cmd);
        const done = await handleBusinessMessage(sock, chatId, message, arg, senderId, new Date(), { force: true, allowFromMe: true });
        if (!done) await sock.sendMessage(chatId, { text: '💼 The assistant is off right now. Owner: send .business on' }, { quoted: message });
        return true;
      }
      default:
        return false; // unknown command: stay silent, assistant handles plain chat
    }
  }

  // Plain customer chat -> assistant (greeting, menu selector, FAQ,
  // catalogue, orders, bookings, payments, leads, AI replies).
  // Owner's own plain messages are never auto-answered.
  if (!owner && !chatId.endsWith('@g.us')) {
    return handleBusinessMessage(sock, chatId, message, text, senderId);
  }
  return false;
}

module.exports = { handleMessage, isOwnerMessage, MENU, menuImage };
