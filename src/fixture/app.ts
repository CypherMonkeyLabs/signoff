import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { FixtureFault } from "../types.ts";

/**
 * The bundled fixture app: an invented login and a contact form.
 * It is the only thing SignOff v1 will test. Demo credentials are fake.
 */
export const DEMO_USER = "demo";
export const DEMO_PASS = "correct-horse";

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const shell = (title: string, body: string): string => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
 body{font:16px/1.5 system-ui,sans-serif;max-width:30rem;margin:2rem auto;padding:0 1rem;color:#1b1b1f;background:#fff}
 h1{font-size:1.5rem} label{display:block;margin:.75rem 0 .25rem;font-weight:600}
 input,textarea{width:100%;padding:.5rem;font:inherit;border:1px solid #555;border-radius:4px;box-sizing:border-box}
 button{margin-top:1rem;padding:.55rem 1.1rem;font:inherit;background:#1d4ed8;color:#fff;border:0;border-radius:4px;cursor:pointer}
 .err{margin-top:1rem;padding:.6rem;border:2px solid #b00020;color:#7a0016;background:#fdecef;border-radius:4px}
 .lab{font-size:.8rem;color:#555}
</style></head><body>
<p class="lab">Fixture app (invented, for SignOff LAB demos)</p>
${body}</body></html>`;

function loginPage(error?: string): string {
  return shell("Sign in", `<h1>Sign in</h1>
<form method="post" action="/login" novalidate>
 ${error ? `<div class="err" role="alert">${esc(error)}</div>` : ""}
 <label for="u">Username</label><input id="u" name="username" autocomplete="off">
 <label for="p">Password</label><input id="p" name="password" type="password" autocomplete="off">
 <button type="submit">Sign in</button>
</form>`);
}

function contactPage(error?: string): string {
  return shell("Contact", `<h1>Contact us</h1>
<form method="post" action="/contact" novalidate>
 ${error ? `<div class="err" role="alert">${esc(error)}</div>` : ""}
 <label for="n">Name</label><input id="n" name="name" autocomplete="off">
 <label for="e">Email</label><input id="e" name="email" autocomplete="off">
 <label for="m">Message</label><textarea id="m" name="message" rows="3"></textarea>
 <button type="submit">Send message</button>
</form>`);
}

const welcomePage = (): string => shell("Welcome", `<h1>Welcome, Demo</h1>
<p>You are signed in.</p>
<p style="display:none">Account locked</p>
<form method="post" action="/logout"><button type="submit">Sign out</button></form>`);

const thanksPage = (name: string): string => shell("Thanks", `<h1>Thank you, ${esc(name)}</h1>
<p>We received your message.</p>`);

function readBody(req: IncomingMessage): Promise<URLSearchParams> {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c: Buffer) => { data += c.toString("utf8"); if (data.length > 20_000) req.destroy(); });
    req.on("end", () => resolve(new URLSearchParams(data)));
    req.on("error", () => resolve(new URLSearchParams()));
  });
}

function send(res: ServerResponse, status: number, body: string, headers: Record<string, string> = {}): void {
  res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...headers });
  res.end(body);
}
const redirect = (res: ServerResponse, to: string, headers: Record<string, string> = {}): void =>
  send(res, 303, "", { location: to, ...headers });

export interface Fixture {
  origin: string;
  close(): Promise<void>;
}

export async function startFixture(fault: FixtureFault = "none"): Promise<Fixture> {
  const server: Server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://fixture.local");
    const signedIn = (req.headers.cookie ?? "").includes("session=demo");
    try {
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/login")) return send(res, 200, loginPage());
      if (req.method === "GET" && url.pathname === "/welcome") {
        return signedIn ? send(res, 200, welcomePage()) : redirect(res, "/login");
      }
      if (req.method === "GET" && url.pathname === "/contact") return send(res, 200, contactPage());
      if (req.method === "GET" && url.pathname === "/thanks") {
        return send(res, 200, thanksPage(url.searchParams.get("name") ?? "friend"));
      }
      if (req.method === "POST" && url.pathname === "/login") {
        const f = await readBody(req);
        const ok = f.get("username") === DEMO_USER && f.get("password") === DEMO_PASS;
        // Injected fault: valid credentials are rejected.
        if (ok && fault !== "login-broken") return redirect(res, "/welcome", { "set-cookie": "session=demo; Path=/; HttpOnly" });
        return send(res, 200, loginPage("Invalid username or password"));
      }
      if (req.method === "POST" && url.pathname === "/logout") {
        return redirect(res, "/login", { "set-cookie": "session=; Path=/; Max-Age=0" });
      }
      if (req.method === "POST" && url.pathname === "/contact") {
        const f = await readBody(req);
        const name = (f.get("name") ?? "").trim();
        // Injected fault: server errors on every submission and skips validation.
        if (fault === "form-broken") return send(res, 500, contactPage("Something went wrong. Try again later."));
        if (name === "") return send(res, 200, contactPage("Name is required"));
        return redirect(res, `/thanks?name=${encodeURIComponent(name)}`);
      }
      send(res, 404, shell("Not found", "<h1>Not found</h1>"));
    } catch {
      send(res, 500, shell("Error", "<h1>Error</h1>"));
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((r) => { server.closeAllConnections?.(); server.close(() => r()); }),
  };
}
