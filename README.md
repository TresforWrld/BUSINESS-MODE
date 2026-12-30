<p align="center"><img src="assets/profile.svg" alt="BUSINESS-MODE profile" width="220"></p>

# 💼 BUSINESS-MODE

**A WhatsApp bot strictly for business** — an assistant for business owners who
receive so many messages they cannot keep up. Customers message your number and
the assistant answers like a person: greeting, tappable menu, catalogue,
ordering, mobile-money payment details, bookings, FAQs and lead capture.
You get notified of every order, booking and lead.

By **TresforWrld / ANICADE TECH** · Powered by ANICADE™ TECH

## Features

- 🤖 Human-like assistant replies (plain text, tappable selector menu)
- 🛍️ Catalogue + ordering with per-shop mobile-money checkout
  (Airtel Money / MTN MoMo / Zamtel — your own name + number per network;
  payment confirmed by you before dispatch)
- 📅 Bookings: `.book Tomorrow 10:00 haircut`, clash protection,
  owner confirm/cancel, customer notifications, 1-hour reminders
- 🧾 PDF invoices: `.invoice John Banda | Website x1 @1500 ; Hosting x2 @250 | tax 16%`
- ❓ FAQ auto-answers, business hours + away mode, availability answers
- 📥 Import your business from your website or Facebook Page link
  (`.business import <link>` — draft first, you approve before it goes live)
- 📞 Call handling: calls auto-rejected with an instant assistant message
  (WhatsApp bots cannot speak on voice calls)
- 🎙️ `.transcribe` — reply to a voice note to get its text
  (needs a free `GROQ_API_KEY`, or `OPENAI_API_KEY`, on the host)
- 🎯 Lead capture + owner notifications with customer name/number

## Deploy (KataBump)

1. Create a free Node.js server on KataBump: https://rl.katabump.fr/497e26
   (GitHub is optional — you do not need a Render account.)
2. Upload/clone this repo to the server.
3. Set environment variables:
   - `OWNER_NUMBER` — your WhatsApp number, country code, digits only
   - `GROQ_API_KEY` — optional, for `.transcribe`
4. Install + start:
   ```bash
   npm install
   npm start
   ```
5. The console prints a **pairing code**. On your phone:
   WhatsApp → Settings → Linked Devices → Link a device →
   **"Link with phone number instead"** → enter the code.
6. Send yourself `.business` and follow the setup wizard, then `.business on`.
   Test from another number: say hello, tap the menu, place an order.

## Owner commands

| Command | What it does |
|---|---|
| `.business` | Setup wizard |
| `.business on` / `off` | Assistant on/off |
| `.business status` | Orders, appointments, leads, settings |
| `.business set name/about/location/contact/payment/website/channel <text>` | Business details |
| `.business catalogue add Name \| Price \| Desc` | Add catalogue item |
| `.business faq add Question \| Answer` | Add FAQ |
| `.business hours 08:00-17:00` | Business hours |
| `.business pay airtel/mtn/zamtel Name \| Number` | Mobile-money details |
| `.business orders` / `order confirm <n>` / `order dispatch <n>` | Manage orders |
| `.business appointments` / `appointment confirm/cancel <n>` | Manage bookings |
| `.business leads` | Captured leads |
| `.business import <link>` | Import from website/Facebook Page |
| `.business away on/off` | Away mode |
| `.invoice …` | PDF invoice |
| `.menu` | Command list |

Customers need no commands — they just chat. `.catalogue`, `.order <item>`,
`.book …`, `.mybookings`, `.cancelbooking <n>` and `.faq` also work.

## Notes

- Session credentials live in `./session/` and business data in
  `data/business.json` — both are gitignored; never commit them.
- One bot = one business number. Run a separate copy per business.
- Payments are **not** auto-confirmed: the customer sends mobile money to
  your number and you confirm with `.business order confirm <n>` before
  dispatch. The bot never holds funds.
