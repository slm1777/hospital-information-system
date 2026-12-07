# Hospital Information System

Course project for Biomedical Information Systems. Teaching Hospital is the name on the screen. The system covers the chart, laboratory, radiology, images, decision support, pharmacy, appointments, beds, billing, stock, staff, reports, and a public-health map.

| Document | What it is |
| --- | --- |
| [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) | Technical source of truth |
| [docs/report.md](docs/report.md) | Architecture, components, data, workflows, FHIR, security, and limits |
| [docs/user-guide.md](docs/user-guide.md) | What each role does, with the demo logins |
| [docs/demo-script.md](docs/demo-script.md) | A ten-minute walkthrough of one patient |
| [docs/workflows.md](docs/workflows.md) | The care-step diagrams |

## Stack

- Next.js 16 (App Router) and TypeScript
- Tailwind CSS and shadcn/ui
- Prisma ORM 6 with SQLite
- NextAuth 4 (Credentials provider) and bcrypt password hashes
- Zod
- Recharts, Leaflet, and OpenStreetMap
- Vitest and Playwright

## Requirements

- Node.js 20 or newer
- npm

## Install and run

1. Install dependencies:

```powershell
npm install
```

2. Create a local environment file. `.env` is gitignored and stays on your machine.

```powershell
Copy-Item .env.example .env
```

Generate a secret and paste it into `.env` as `NEXTAUTH_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

`NEXTAUTH_URL` must be the address you open in the browser. The example uses `http://localhost:3000`. `FHIR_ACCESS_TOKEN` is the bearer token for the read-only FHIR API. The example value is `course-fhir-demo-token`.

3. Create the database and load the demo clinic:

```powershell
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

`DATABASE_URL="file:./dev.db"` is resolved from the `prisma` folder, so the database file is `prisma/dev.db`. That file is gitignored. The migrations in `prisma/migrations` are committed.

The seed creates one department set, one user for each role, and a fictional clinic of 60 patients when `MRN-000001` is not already there. Every demo password is `Password123!`. The accounts are listed in [docs/user-guide.md](docs/user-guide.md).

4. Start the development server:

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If that port is already in use, start on another port and set `NEXTAUTH_URL` to the same origin before you sign in:

```powershell
npm run dev -- -p 3001
```

Sign in as `receptionist@hospital.test` with `Password123!`. The sidebar shows only that role’s modules.

## Reset the demo

Stop the app first. The database file cannot be replaced while the server has it open.

```powershell
npm run db:reset-demo
```

This deletes the local image files under `storage/pacs`, drops the SQLite database, reapplies the migrations, and seeds the clinic again. Running `npm run db:seed` a second time does not wipe patients who are already there, and it does not reset stock quantities or HR salary, licence, or training rows.

`node scripts/backup.mjs` copies `prisma/dev.db` and `storage/pacs` into `backups/`. Those copies are gitignored.

## Tests

```powershell
npm test
npm run test:e2e
```

`npm test` runs the Vitest checks for decision support, laboratory flags, invoice totals, payroll, workflow steps, and permissions.

`npm run test:e2e` copies the database, extends that copy’s clinic hours through 23:00, and runs two browser journeys on port 3010: a clinic visit through payment, and an admission through discharge. The copy is gitignored. Run the browser tests before 23:00, while a same-day slot still exists. Install the Playwright browser once if the run asks for it:

```powershell
npx playwright install chromium
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm run start` | Run the production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run the unit tests |
| `npm run test:e2e` | Run the browser journeys |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:migrate` | Create and apply a migration in development |
| `npm run db:seed` | Load departments, users, and the clinic when it is missing |
| `npm run db:reset-demo` | Wipe the database and images, then seed the clinic again |
| `npm run db:studio` | Open Prisma Studio |

## Project layout

```
prisma/                 Schema, migrations, seed, and the local SQLite database
src/app/                App Router pages and route handlers
src/app/(workspace)/    Signed-in shell and the modules
src/lib/                Auth, audit, permissions, decision support, and workflows
docs/                   Report, user guide, demo script, and workflow diagrams
tests/unit/             Vitest tests
e2e/                    Playwright journeys
storage/pacs/           Local images (gitignored)
```
