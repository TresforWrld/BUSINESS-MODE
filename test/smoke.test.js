'use strict';
process.env.BUSINESS_DATA_PATH = require('path').join(__dirname, 'tmp-business.json');
process.env.OWNER_NUMBER = '260900000001';
const fs = require('fs');
try { fs.unlinkSync(process.env.BUSINESS_DATA_PATH); } catch (_) {}
const assert = require('assert');
const biz = require('../commands/business');
const { parseBooking, parseInvoice, buildInvoicePdf } = require('../lib/businessTools');
const { handleMessage } = require('../handler');

(async () => {
  // booking parse
  const b = parseBooking('Tomorrow 10:00 haircut', new Date(), 'Africa/Lusaka');
  assert(b && b.service.includes('haircut') && b.at, 'booking parse');
  // invoice parse + pdf
  const inv = parseInvoice('John Banda | Website x1 @1500 ; Hosting x2 @250 | tax 16%');
  assert.strictEqual(inv.total, 2320, 'invoice total');
  const pdf = buildInvoicePdf({ business: 'Test', number: 'INV-0001', date: 'today', customer: inv.customer, items: inv.items, subtotal: inv.subtotal, tax: inv.tax, total: inv.total, notes: [] });
  assert(pdf.slice(0, 4).toString() === '%PDF', 'pdf magic');

  // mocked socket
  const sent = [];
  const sock = { user: { id: '260900000001@s.whatsapp.net' }, sendMessage: async (jid, content) => { sent.push({ jid, content }); return { key: { id: 'x' } }; }, sendPresenceUpdate: async () => {} };
  const ownerMsg = (text) => ({ key: { remoteJid: '260900000001@s.whatsapp.net', fromMe: true, id: '1' }, message: { conversation: text }, pushName: 'Owner' });
  const custMsg = (text) => ({ key: { remoteJid: '260977777777@s.whatsapp.net', fromMe: false, id: '2' }, message: { conversation: text }, pushName: 'Customer' });

  await handleMessage(sock, ownerMsg('.menu'));
  assert(sent.some(s => Buffer.isBuffer(s.content.image) && s.content.image.length > 1000
    && s.content.image[0] === 0xff && s.content.image[1] === 0xd8
    && String(s.content.caption || '').includes('BUSINESS-MODE')), 'menu image + caption');
  await handleMessage(sock, ownerMsg('.business set name Test Shop'));
  await handleMessage(sock, ownerMsg('.business catalogue add Haircut | K50 | Clean cut'));
  await handleMessage(sock, ownerMsg('.business on'));
  const s = biz.readState();
  assert.strictEqual(s.name, 'Test Shop'); assert.strictEqual(s.catalogue.length, 1); assert(s.enabled);
  sent.length = 0;
  await handleMessage(sock, custMsg('Hello'));
  assert(sent.length >= 1, 'customer greeting/menu sent');
  sent.length = 0;
  await handleMessage(sock, custMsg('.catalogue'));
  assert(sent.some(x => JSON.stringify(x.content).includes('Haircut')), 'catalogue to customer');
  sent.length = 0;
  await handleMessage(sock, ownerMsg('.invoice John Banda | Website x1 @1500'));
  assert(sent.some(x => x.content.document), 'invoice pdf sent');
  console.log('ALL PASS');
})().catch((e) => { console.error(e); process.exit(1); });
