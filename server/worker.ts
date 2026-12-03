import {
  createRequestHandler,
  logDevReady,
  type ServerBuild,
} from "@remix-run/cloudflare";
// @ts-ignore - this file may not exist if you haven't built yet, but it will
// definitely exist by the time wrangler bundles the worker.
import * as remixBuild from "../build/index.js";

export interface Env {
  /** Secret used to sign the theme session cookie. */
  SESSION_SECRET: string;
  /**
   * When set (e.g. `www.bddwizard.com`), requests coming in on any other
   * host are permanently redirected to it.
   */
  CANONICAL_HOST?: string;
}

const build = remixBuild as unknown as ServerBuild;
const MODE = build.mode;

if (MODE === "development") {
  logDevReady(build);
}

const handleRemixRequest = createRequestHandler(build, MODE);

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    // Static files in ./public (including the fingerprinted /build assets)
    // are served by Workers Static Assets before this worker is invoked, so
    // everything that reaches this point is handled by Remix.
    const url = new URL(request.url);

    // in prod, use only the canonical (www.) host for SEO reasons
    if (env.CANONICAL_HOST && url.host !== env.CANONICAL_HOST) {
      url.port = "";
      url.host = env.CANONICAL_HOST;
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }

    // no ending slashes for SEO reasons
    // https://github.com/epicweb-dev/epic-stack/discussions/108
    if (url.pathname.endsWith("/") && url.pathname.length > 1) {
      const safepath = url.pathname.slice(0, -1).replace(/\/+/g, "/");
      return new Response(null, {
        status: 301,
        headers: { Location: safepath + url.search },
      });
    }

    const cspNonce = createNonce();
    const response = await handleRemixRequest(request, {
      cspNonce,
      env,
      waitUntil: ctx.waitUntil.bind(ctx),
    });

    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(getSecurityHeaders(cspNonce))) {
      headers.set(name, value);
    }

    console.log(
      `${request.method} ${decodeURIComponent(url.pathname)} ${
        response.status
      }`,
    );

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
} satisfies ExportedHandler<Env>;

function createNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The same security headers `helmet` used to set in the old Express server.
 */
function getSecurityHeaders(nonce: string): Record<string, string> {
  const csp: Record<string, Array<string | null>> = {
    "default-src": ["'self'"],
    "base-uri": ["'self'"],
    "connect-src": [MODE === "development" ? "ws:" : null, "'self'"],
    "font-src": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'self'"],
    "frame-src": ["'self'"],
    "img-src": ["'self'", "data:"],
    "object-src": ["'none'"],
    "script-src": ["'strict-dynamic'", "'self'", `'nonce-${nonce}'`],
    "script-src-attr": [`'nonce-${nonce}'`],
    "style-src": ["'self'", "https:", "'unsafe-inline'"],
  };

  return {
    "Content-Security-Policy": Object.entries(csp)
      .map(([key, values]) => `${key} ${values.filter(Boolean).join(" ")}`)
      .join(";"),
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Origin-Agent-Cluster": "?1",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=15552000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    "X-DNS-Prefetch-Control": "off",
    "X-Download-Options": "noopen",
    "X-Frame-Options": "SAMEORIGIN",
    "X-Permitted-Cross-Domain-Policies": "none",
    "X-XSS-Protection": "0",
  };
}
