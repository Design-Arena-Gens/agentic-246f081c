# Agentic Coal Demand Outreach

Automated cold email plus next-day voice follow-up agent tailored for coal demand outreach teams. Built on Next.js App Router with Tailwind styling so it can be deployed directly to Vercel.

## Features

- Lead intake form with configurable cold email templates & voice scripts
- Automation endpoint that queues cold email sends and escalates to voice calls 24h after no response
- Timeline of every outreach event per lead
- Manual overrides to mark responses, trigger calls, or log call outcomes
- Upstash Redis storage support with filesystem fallback for local development

## Quick Start

```bash
cd app
npm install
npm run dev
```

Visit `http://localhost:3000` to use the dashboard.

## Environment Variables

Create `.env.local` in `/app` and set any integrations you plan to use:

```env
# Optional: Resend for email delivery
RESEND_API_KEY=your_resend_key
RESEND_FROM_EMAIL="Agentic Outreach <outreach@example.com>"

# Optional: Twilio for automated voice calls
TWILIO_ACCOUNT_SID=ACxxxx
TWILIO_AUTH_TOKEN=xxxxx
TWILIO_CALLER_ID=+15555550123
# Optional if you host your own TwiML
TWILIO_TWIML_URL=https://your-domain/twiml

# Optional: Upstash Redis for persistent storage on Vercel
UPSTASH_REDIS_REST_URL=https://...
UPSTASH_REDIS_REST_TOKEN=...
```

Without credentials the agent simulates deliveries and logs actions so you can verify flows locally.

## Automation

- The UI automatically pings `/api/automation` every 5 minutes to keep the queue up to date.
- For production, add a Vercel Cron job (daily or hourly) hitting `/api/automation` to guarantee follow-ups even if no one has the dashboard open.

## Deployment

1. Run `npm run build` to ensure the project compiles.
2. Deploy via Vercel (`vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-246f081c`).
3. Confirm live status with `curl https://agentic-246f081c.vercel.app`.

## Scripts

- `npm run dev` – local development with Turbopack
- `npm run build` – production build
- `npm start` – run built app
- `npm run lint` – lint via eslint-config-next

## Tech Stack

- Next.js 15 App Router + React 19
- Tailwind CSS v4
- TypeScript + Zod schemas
- Resend (email) & Twilio (voice) adapters with graceful fallbacks
- Upstash Redis REST integration for serverless persistence
