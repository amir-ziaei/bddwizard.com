# Welcome to BDD Wizard!

BDD Wizard is a [Remix](https://remix.run/docs) app hosted on
[Cloudflare Workers](https://developers.cloudflare.com/workers/).

## Development

```sh
cp .env.example .env   # local secrets, read by `wrangler dev`
pnpm install
pnpm dev               # remix dev + wrangler dev on http://localhost:3000
```

`pnpm build && pnpm start` runs the production build locally in the Workers
runtime.

## Deployment

The worker is configured in [`wrangler.jsonc`](./wrangler.jsonc). Static files
in `public/` (including the Remix client build) are served by
[Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/);
everything else is handled by [`server/worker.ts`](./server/worker.ts).

GitHub Actions deploys pushes to `dev` to the `staging` environment and pushes
to `main` to the `production` environment (`www.bddwizard.com`). It needs the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets.

Each environment needs its `SESSION_SECRET` set once:

```sh
pnpm wrangler secret put SESSION_SECRET --env production
pnpm wrangler secret put SESSION_SECRET --env staging
```

To deploy by hand: `pnpm run deploy` (production) or `pnpm run deploy:staging`.

## Docs

- [Remix Docs](https://remix.run/docs)
- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
