# Naruke Alpha Workspace

The public blog, home page, and Electron writing studio live in separate app directories while sharing the same Convex backend and shared package.

## Layout

- `apps/site/` - standalone Vite blog website (`blog.alphadevahjin.com`).
- `apps/home/` - static personal homepage (`alphadevahjin.com`) with Cloudflare `_redirects` for `/blog`.
- `apps/studio/` - Electron app, studio renderer, and local publishing helpers.
- `packages/shared/` - shared types, text helpers, content utilities, and base styling.
- `convex/` - shared backend functions, Effect-based mutations/actions, HTTP routes, and schema.
- `docs/deploy-site-on-cloudflare.md` - Cloudflare hosting notes for the public site.
- `docs/distribute-electron-studio.md` - Electron studio packaging and release checklist.

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and fill in your hosted `dev` Convex deployment URL and write key (dev deployment URLs are kept out of git).
3. Install the OpenCode CLI and configure a model/provider if you want automatic bookmark enrichment on that machine.
4. Set `STUDIO_WRITE_KEY` inside each hosted Convex deployment that the studio should manage.
5. In the Electron studio Settings screen, choose `dev` or `prod`, then save the matching Convex cloud URL, Convex action URL, public site URL, and write key for that target.
6. Only run `npm run dev:convex` when you explicitly want to test against a local Convex backend instead of the hosted `dev` deployment.

## Scripts

- `npm run dev:site` - blog website dev server on `127.0.0.1:5173`.
- `npm run dev:home` - home page dev server on `127.0.0.1:5175`.
- `npm run dev:studio` - studio renderer on `127.0.0.1:5174` plus Electron.
- `npm run dev:all` - run the site and studio together.
- `npm run build:site` - blog website bundle in `dist/site/`.
- `npm run build:home` - home page bundle in `dist/home/`.
- `npm run build:studio` - studio renderer plus Electron bundles in `dist/studio/`.
- `npm run build` - build site, home, and studio bundles.
- `npm run package:studio` - build macOS and Windows installers into `release/studio/`.
- `npm run check` - typecheck, build all three apps, and verify required docs/build outputs.
- `npm test` - Vitest suite with coverage across shared utilities, Convex backend, HTTP routes, site, and studio.

## Publishing & Management Flows

### Environments

- Local site and studio runs use a hosted `dev` Convex deployment configured in `.env.local` (or saved in Studio Settings).
- The Electron studio keeps separate saved targets for hosted `dev` and `prod` Convex deployments.
- Cloudflare production (`blog.alphadevahjin.com`) points at `https://ardent-firefly-400.convex.cloud` (HTTP actions at `https://ardent-firefly-400.convex.site`).

### Posts

1. Write, edit, or delete posts in the Electron studio (`Posts` / `⌘2`).
2. Changes hit `/studio/posts`, `/studio/posts/list`, `/studio/posts/update`, and `/studio/posts/delete` with `x-studio-write-key`.
3. The blog website updates live from the same deployment (`#post/<slug>`).

### AI Research

1. Create, edit, or delete AI research markdown files in the Electron studio (`AI Research` / `⌘4`).
2. Changes hit `/studio/ai-research`, `/studio/ai-research/list`, `/studio/ai-research/update`, and `/studio/ai-research/delete` with `x-studio-write-key`.
3. The public website renders the article body under Unfiltered Thoughts (`#thoughts/<slug>`). Old `#research/<slug>` links still work. The public Convex query still returns the prompt, so do not store sensitive content in it.

### Projects

The Cloudflare Worker serves `/api/projects` from the public GitHub repositories selected in `apps/site/projects.ts`. It caches successful results for six hours. Activity counts default-branch commits in the last 30 days. Repositories with recent commits show as Active, older ones as Quiet, empty ones as New, and archived ones as Archived. Local Vite proxies this read-only endpoint to the public site.

### Bookmarks & X Sync

The public site no longer displays the reading list. Its old `#bookmarks` link opens Projects. Studio and Convex still retain the bookmarks.

1. Submit a URL in the Electron studio (`Bookmarks` / `⌘3`).
2. Choose manual entry to save a title and description without OpenCode, or let OpenCode extract metadata from the link.
3. Convex stores the bookmark and thumbnail in storage (`/studio/bookmarks`), and Studio can list (`/studio/bookmarks/list`), edit (`/studio/bookmarks/update`), and delete (`/studio/bookmarks/delete`, also deleting the stored thumbnail).
4. External X/Twitter bookmark sync posts directly to `POST /studio/bookmarks/x-sync` (authenticated with `x-studio-write-key`), resolving `t.co` links and saving metadata automatically.

If Convex is misconfigured, the app fails loudly instead of pretending the content was published. Bookmark enrichment via OpenCode is optional and can stay disabled on machines without OpenCode.
