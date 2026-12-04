# Word Alive Sanctuary app development

## Local setup

1. Install Node.js 22 LTS.
2. In `app`, run `npm ci`.
3. Create `app.env` from the approved local environment values. Do not commit it.
4. Start Expo with `npx expo start -c`.

## Before opening a pull request

Run `npm run test:release`. It performs the TypeScript check and the project’s focused content, reading-plan, comments, alerts, editor, prayer and cache checks.

For database changes, add an ordered migration under `supabase/migrations`, document the purpose and rollback approach, test it against a non-production project where possible, and obtain approval before production application.

## App identity

The display name is **Word Alive Sanctuary**. The Expo slug, scheme, iOS bundle identifier and Android package identifier intentionally retain their existing values to preserve continuity for installed apps, push-notification credentials and future store updates. Change those identifiers only as a dedicated release migration.

## Sensitive data

Never commit credentials, access tokens, private member data, production exports, or build credentials. Keep local environment files and generated builds out of Git.
