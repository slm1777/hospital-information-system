<<<<<<< HEAD
# hospital-information-system
=======
# Hospital Information System

Course project for Biomedical Information Systems. This repository is the project setup only. Application modules are added in later steps.

## Stack

- Next.js 16 (App Router) and TypeScript
- Tailwind CSS and shadcn/ui
- Prisma ORM with SQLite
- NextAuth (Credentials provider)
- Zod

## Requirements

- Node.js 20 or newer
- npm

## Install and run

1. Install dependencies:

```powershell
npm install
```

2. Create a local environment file from the example. `.env` is gitignored and must stay on your machine.

```powershell
Copy-Item .env.example .env
```

Generate a secret and paste it into `.env` as `NEXTAUTH_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

3. Generate the Prisma client and create the SQLite database:

```powershell
npx prisma generate
npx prisma db push
```

`DATABASE_URL="file:./dev.db"` is resolved from the `prisma` folder, so the database file is `prisma/dev.db`. That file is gitignored.

4. Start the development server:

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The home page should show **Hospital Information System** and **Database: connected**.

## Project layout

```
prisma/                 Prisma schema and the local SQLite database
src/app/                App Router pages and route handlers
src/app/(modules)/      Feature modules (added in later steps)
src/components/         Shared UI, including shadcn/ui components
src/lib/                Prisma client, NextAuth config, and shared helpers
storage/                Local file storage (gitignored; not used yet)
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm run start` | Run the production server |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:push` | Apply the Prisma schema to SQLite |
| `npm run db:studio` | Open Prisma Studio |
>>>>>>> ebc298d (Initial project setup)
