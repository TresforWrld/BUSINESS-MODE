/* BUSINESS-MODE — WhatsApp assistant for business owners.
 * Owner number: env OWNER_NUMBER (country code, digits only) or edit below. */
const settings = {
  botName: 'BUSINESS-MODE',
  botOwner: process.env.OWNER_NAME || 'Business Owner',
  ownerNumber: (process.env.OWNER_NUMBER || '').replace(/\D/g, ''),
  timezone: process.env.TIMEZONE || 'Africa/Lusaka',
  prefix: process.env.PREFIX || '.',
  version: '1.0.0',
};
process.env.TZ = settings.timezone;
module.exports = settings;
