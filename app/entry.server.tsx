import { type HandleDocumentRequestFunction } from "@remix-run/cloudflare";
import { RemixServer } from "@remix-run/react";
import isbot from "isbot";
import { renderToReadableStream } from "react-dom/server";
import { NonceProvider } from "./utils/nonce-provider.ts";
import { getEnv, init } from "./utils/env.server.ts";

const ABORT_DELAY = 5000;

type DocRequestArgs = Parameters<HandleDocumentRequestFunction>;

export default async function handleRequest(...args: DocRequestArgs) {
  const [
    request,
    responseStatusCode,
    responseHeaders,
    remixContext,
    loadContext,
  ] = args;

  // On Cloudflare Workers, vars and secrets are only available on
  // `process.env` once a request is being handled, not at module evaluation.
  init();
  globalThis.ENV = getEnv();

  const nonce = loadContext.cspNonce ? String(loadContext.cspNonce) : "";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ABORT_DELAY);

  let didError = false;
  const body = await renderToReadableStream(
    <NonceProvider value={nonce}>
      <RemixServer context={remixContext} url={request.url} />
    </NonceProvider>,
    {
      nonce,
      signal: controller.signal,
      onError(error: unknown) {
        didError = true;
        console.error(error);
      },
    },
  );

  // bots and crawlers get the fully rendered document instead of a stream
  if (isbot(request.headers.get("user-agent"))) {
    await body.allReady;
  }
  body.allReady.finally(() => clearTimeout(timeout));

  responseHeaders.set("Content-Type", "text/html");
  return new Response(body, {
    headers: responseHeaders,
    status: didError ? 500 : responseStatusCode,
  });
}
