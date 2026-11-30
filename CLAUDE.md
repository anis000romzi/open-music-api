# open-music-api

## Commands
- Dev server with reload: `npm run start:dev`
- Typecheck: `npx tsc --noEmit`
- Lint: `npm run lint`
- All tests: `npm test`
- One test file: `npm test -- path/to/file.test.ts`
- Build: `npm run build` (`npm start` runs the built `dist/`, so build first)

## Database
- Apply migrations: `npm run migrate -- up`
- Apply migrations to the test database: `npm run migrate:test -- up`
- New migration: `npm run migrate -- create <name>`
- Create and seed: `npm run db:create`, `npm run db:seed`

Database migrations are handled with node-pg-migrate/pg. ORM handled with Prisma ORM

## Before saying a task is done
Run the typecheck, lint, and the related tests, then show the commands and their output.

## Gotchas
- Don't run `test:watch` or `test:watch:change`. They stay open and never finish.
- `npm test` loads `.env` through dotenv. Don't assume it points at a test database. Ask if unsure.
- Ask before running `db:create`, `db:seed`, or a migration `down` or `redo`.

Prioritize easy to read code for better maintainability, and only add comments for complex process or ambiguous code/configs.