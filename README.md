# Prisma Design Academy

A concept website and learning portal for a fictional online design academy. Portfolio project, not a real school.

Portuguese version: [prisma-faculdade-ead](https://github.com/LeonardoBrumB/prisma-faculdade-ead)

## What it has

- Public site: course catalog, how it works, enrollment request form, light and dark theme
- Student portal: watch lessons (YouTube embeds), like, rate, comment
- Teacher portal: create, edit, publish and delete lessons, see likes, ratings and comments
- Admin dashboard: users, courses, lessons, comments, enrollment requests, security log
- Account page and password reset with a 6-digit code

## Security

- Passwords hashed with scrypt, session tokens stored hashed, `__Host-` HttpOnly cookie
- CSP, HSTS and other security headers
- Server-side validation, HTML and link blocking, ownership checks on every action
- Security log with a 24 h alert counter in the admin dashboard
- Cron endpoint protected by a secret, compared in constant time

## Stack

Next.js 16 (App Router, Server Actions), React 19, Tailwind 4, TypeScript, libSQL (Turso).

## Run locally

```bash
npm install
npm run dev
```

Without `TURSO_DATABASE_URL` it uses a local SQLite file in `data/`.

## Environment variables (production)

- `TURSO_DATABASE_URL`
- `TURSO_AUTH_TOKEN`
- `CRON_SECRET` (a daily cron calls `/api/reset` to restore the demo data)

Optional: `RESEND_API_KEY` and `RESET_FROM` to send reset codes by e-mail.

## Demo accounts

Password for all: `demo1234`

- `student@prisma.demo`
- `teacher@prisma.demo`
- `admin@prisma.demo`
