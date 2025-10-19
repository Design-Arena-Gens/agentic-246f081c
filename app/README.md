# Agentic Coal Demand Outreach (App)

Dashboard and automation endpoints for the coal demand outreach agent. Built with Next.js App Router and Tailwind CSS.

## Development

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` to access the UI.

## Production Build

```bash
npm run build
npm start
```

## Key Environment Variables

Refer to `../README.md` for the full list. At minimum, configure:

```
RESEND_API_KEY=...
RESEND_FROM_EMAIL=Agentic Outreach <outreach@example.com>
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...
TWILIO_CALLER_ID=...
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

## Automation Endpoint

- `POST /api/automation` – runs the outreach workflow (email sends + call escalations).
- Hook it up to a [Vercel Cron](https://vercel.com/docs/cron-jobs) to ensure daily execution even without active sessions.

## Scripts

- `npm run dev` – development server with Turbopack
- `npm run build` – production build
- `npm start` – serve production build
- `npm run lint` – run ESLint with Next.js config
