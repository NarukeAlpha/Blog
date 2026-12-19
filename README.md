# Blog

This repository contains my blog, landing page, and local writing studio, with some experimentation around harness steering.

- `apps/site` contains the standalone Vite blog website (`blog.alphadevahjin.com`).
- `apps/home` contains the static homepage for `alphadevahjin.com` and `www.alphadevahjin.com`.
- `apps/studio` contains the Electron writing studio, renderer, and local publishing helpers.
- `packages/shared` contains shared content models, types, text helpers, and base styles.
- `convex` provides the shared backend (public queries + write-key-protected HTTP routes) for all surfaces.
- Local site and studio runs use a hosted `dev` Convex deployment by default (set your dev deployment URL in `.env.local` from `.env.example`). The studio can switch between saved `dev` and `prod` targets in Settings.
