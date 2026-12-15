// Cloudflare Worker: serves Windowsill MCP on https://mcp.yburlabs.com.
// - /mcp and everything else is proxied to the Supabase Edge Function.
// - OAuth Protected Resource metadata and WWW-Authenticate are rewritten so the
//   advertised resource is this host (RFC 9728 requires an exact match).
// - /.well-known/openai-apps-challenge returns the ChatGPT domain token (env var).
const UPSTREAM = "https://alsgrrjdyvaeizrqvxkk.supabase.co/functions/v1";

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const self = url.origin;
    const rewrite = (s) => s.split(UPSTREAM).join(self);

    if (url.pathname === "/.well-known/openai-apps-challenge") {
      return new Response(env.OPENAI_APPS_CHALLENGE || "", {
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
    }

    // RFC 9728 well-known form → the function's own metadata route.
    let path = url.pathname;
    if (path === "/.well-known/oauth-protected-resource/mcp" || path === "/.well-known/oauth-protected-resource") {
      path = "/mcp/oauth-protected-resource";
    }
    if (path === "/" ) {
      return Response.redirect("https://yburlabs.github.io/windowsill/", 302);
    }

    const upstream = await fetch(new Request(UPSTREAM + path + url.search, req));
    const headers = new Headers(upstream.headers);
    const wa = headers.get("www-authenticate");
    if (wa) headers.set("www-authenticate", rewrite(wa));

    if (path.endsWith("/oauth-protected-resource") && upstream.ok) {
      const body = rewrite(await upstream.text());
      headers.delete("content-length");
      return new Response(body, { status: upstream.status, headers });
    }
    return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
  },
};
