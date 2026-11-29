const { randomBytes } = require("node:crypto");
const { credentials, json, orderPattern, paymentPattern, programs, razorpay, sameOriginJson } = require("../server/commerce");
const store = require("../server/guide-store");
const admin = require("../server/admin-session");

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const filterOptions = new Set(["all", "paid", "pending", "refunded", "manual", "blocked"]);
const updates = new Set(["create", "grant", "revoke", "recovery", "block", "unblock"]);

async function buyer(response, readerId) {
  if (typeof readerId !== "string" || !uuid.test(readerId)) return json(response, 400, { error: "invalid_reader" });
  const [[reader], orders, grants, events] = await Promise.all([
    store.query("ap_guide_readers", { id: `eq.${readerId}`, select: "id,email,blocked_at" }),
    store.readerOrders({ id: readerId }),
    store.readerGrants({ id: readerId }),
    store.query("ap_guide_admin_events", {
      reader_id: `eq.${readerId}`, select: "action,program,actor,created_at", order: "id.desc", limit: 10,
    }),
  ]);
  if (!reader) return json(response, 404, { error: "reader_not_found" });
  return json(response, 200, { reader, orders, grants, events });
}

async function updateReader(response, action, body, actor) {
  const creating = action === "create";
  const email = creating ? store.emailAddress(body?.email) : null;
  const readerId = creating ? null : body?.readerId;
  const program = creating || action === "grant" || action === "revoke" ? body?.program : null;
  if (creating ? !email : typeof readerId !== "string" || !uuid.test(readerId)) {
    return json(response, 400, { error: "invalid_reader" });
  }
  if ((creating || action === "grant" || action === "revoke") && !programs.has(program)) {
    return json(response, 400, { error: "invalid_program" });
  }

  const code = creating || action === "recovery" ? randomBytes(24).toString("base64url") : null;
  const [result] = await store.query("rpc/ap_admin_update_reader", {}, {
    method: "POST",
    body: {
      p_action: action, p_reader_id: readerId, p_email: email, p_program: program,
      p_recovery_hash: code ? store.hash(code) : null, p_actor: actor,
    },
  });
  if (result.outcome === "email_exists") return json(response, 409, { error: "email_exists" });
  if (result.outcome === "reader_not_found") return json(response, 404, { error: "reader_not_found" });
  return json(response, 200, { readerId: result.reader_id, ...(code && { code }) });
}

async function refreshPayment(response, orderId) {
  if (typeof orderId !== "string" || !orderPattern.test(orderId)) return json(response, 400, { error: "invalid_order" });
  const [order] = await store.query("ap_guide_orders", { order_id: `eq.${orderId}` });
  if (!order) return json(response, 404, { error: "order_not_found" });
  const auth = credentials();
  if (!auth) return json(response, 503, { error: "payment_unavailable" });

  const payment = paymentPattern.test(order.payment_id || "")
    ? await razorpay(auth, `payments/${order.payment_id}`)
    : (await razorpay(auth, `orders/${orderId}/payments`)).items
      .find((item) => item.captured === true || item.status === "refunded");
  const updated = payment ? await store.recordPayment(orderId, payment) : null;
  return json(response, 200, { status: updated?.status || order.status });
}

module.exports = async function adminPanel(request, response) {
  response.setHeader("Cache-Control", "private, no-store");
  response.setHeader("X-Robots-Tag", "noindex");
  response.setHeader("X-Content-Type-Options", "nosniff");
  const method = request.method;
  if (method !== "GET" && method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    return json(response, 405, { error: "method_not_allowed" });
  }
  if (method === "POST") {
    const invalid = sameOriginJson(request);
    if (invalid || !request.headers.origin) return json(response, invalid || 403, { error: "invalid_request" });
  }
  const settings = admin.config();
  if (!settings) return json(response, 503, { error: "admin_not_configured" });
  if (!store.settings()) return json(response, 503, { error: "admin_unavailable" });

  const query = new URL(request.url, "https://admin.invalid").searchParams;
  const action = query.get("action");
  try {
    if (method === "POST" && action === "login") {
      const result = await admin.login(request, response, settings, request.body);
      if (result === "rate_limited") {
        response.setHeader("Retry-After", "600");
        return json(response, 429, { error: result });
      }
      if (result === "bad_login") return json(response, 401, { error: result });
      return json(response, 200, { username: settings.username });
    }

    const session = await admin.sessionFor(request, settings);
    if (!session) return json(response, 401, { error: "admin_sign_in_required" });
    if (method === "GET") {
      if (action === "buyer") return await buyer(response, query.get("id"));
      if (action === "list") {
        const search = (query.get("q") || "").trim().slice(0, 254);
        const filter = filterOptions.has(query.get("filter")) ? query.get("filter") : "all";
        const page = Math.min(100000, Math.max(0, parseInt(query.get("page"), 10) || 0));
        const rows = await store.query("rpc/ap_admin_readers", {}, {
          method: "POST", body: { p_search: search, p_filter: filter, p_offset: page * 20 },
        });
        return json(response, 200, { readers: rows.slice(0, 20), more: rows.length > 20 });
      }
      if (!action) return json(response, 200, { username: settings.username });
    } else {
      if (action === "logout") {
        await admin.logout(response, session);
        return json(response, 200, { signedOut: true });
      }
      if (updates.has(action)) return await updateReader(response, action, request.body, settings.username);
      if (action === "refresh-payment") return await refreshPayment(response, request.body?.orderId);
    }
    return json(response, 400, { error: "unknown_action" });
  } catch (error) {
    console.error("Store admin request failed", error.message);
    return json(response, 502, { error: "admin_unavailable" });
  }
};
