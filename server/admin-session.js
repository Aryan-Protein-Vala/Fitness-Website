const { createHmac, randomBytes, timingSafeEqual } = require("node:crypto");
const { isIP } = require("node:net");
const { hash, query } = require("./guide-store");

const cookieName = "__Host-ap_admin";
const lifetime = 8 * 60 * 60;

function config() {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD;
  return username && password?.length >= 16 && password.length <= 256 ? { username, password } : null;
}

function matches(a, b) {
  return timingSafeEqual(Buffer.from(hash(a), "hex"), Buffer.from(hash(b), "hex"));
}

function tokenHash(settings, purpose, input) {
  return createHmac("sha256", settings.password)
    .update(JSON.stringify([purpose, settings.username, input]))
    .digest("hex");
}

function setCookie(response, value, age) {
  response.setHeader("Set-Cookie", `${cookieName}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${age}`);
}

function readCookie(request) {
  const token = /(?:^|;\s*)__Host-ap_admin=([A-Za-z0-9_-]{43})(?:;|$)/.exec(request.headers.cookie || "")?.[1];
  return token || null;
}

async function login(request, response, settings, body) {
  const forwarded = process.env.VERCEL === "1"
    ? request.headers["x-vercel-forwarded-for"] || request.headers["x-forwarded-for"]
    : request.socket.remoteAddress;
  const address = typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "";
  const clientKey = tokenHash(settings, "login", isIP(address) ? address : "unknown");
  const allowed = await query("rpc/ap_admin_allow_login", {}, { method: "POST", body: { p_client_key: clientKey } });
  if (!allowed) return "rate_limited";

  const username = typeof body?.username === "string" ? body.username : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const sameUsername = matches(username.slice(0, 254), settings.username) && username.length <= 254;
  const samePassword = matches(password.slice(0, 256), settings.password) && password.length <= 256;
  if (!sameUsername || !samePassword) return "bad_login";

  const token = randomBytes(32).toString("base64url");
  await query("ap_admin_sessions", {}, {
    method: "POST",
    body: {
      token_hash: tokenHash(settings, "session", token),
      expires_at: new Date(Date.now() + lifetime * 1000).toISOString(),
    },
  });
  setCookie(response, token, lifetime);
  return "ok";
}

async function sessionFor(request, settings) {
  const token = readCookie(request);
  if (!token) return null;
  const [session] = await query("ap_admin_sessions", {
    token_hash: `eq.${tokenHash(settings, "session", token)}`,
    expires_at: `gt.${new Date().toISOString()}`,
    select: "token_hash",
  });
  return session || null;
}

async function logout(response, session) {
  await query("ap_admin_sessions", { token_hash: `eq.${session.token_hash}` }, { method: "DELETE" });
  setCookie(response, "", 0);
}

module.exports = { config, login, sessionFor, logout };
