# Hospital Information System

Course project for Biomedical Information Systems. This repository is the project setup only. Application modules are added in later steps.

The living project description is in [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).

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

3. Apply the database migrations:

```powershell
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

The seed creates demo departments and one user for each role. Every demo password is `Password123!`. These accounts are for the course database only.

`DATABASE_URL="file:./dev.db"` is resolved from the `prisma` folder, so the database file is `prisma/dev.db`. That file is gitignored. The files in `prisma/migrations` are committed.

4. Start the development server:

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The home page should show **Hospital Information System** and **Database: connected**.

## Project layout

```
prisma/                 Prisma schema, migrations, and the local SQLite database
src/app/                App Router pages and route handlers
src/app/(modules)/      Feature modules (added in later steps)
src/components/         Shared UI, including shadcn/ui components
src/lib/                Prisma client, NextAuth config, audit helper, and shared helpers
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
| `npm run db:migrate` | Create and apply a Prisma migration in development |
| `npm run db:push` | Push the schema without a migration |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:seed` | Load demo departments and one user per role |
