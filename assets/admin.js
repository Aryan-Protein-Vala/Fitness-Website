(() => {
  const status = document.querySelector(".admin-status");
  const login = document.querySelector(".admin-login");
  const signout = document.querySelector(".admin-signout");
  const workspace = document.querySelector(".admin-workspace");
  const create = document.querySelector(".admin-create");
  const search = document.querySelector(".admin-search");
  const listStatus = document.querySelector(".admin-list-status");
  const results = document.querySelector(".admin-results");
  const pagination = document.querySelector(".admin-pagination");
  const previous = pagination.querySelector(".admin-previous");
  const next = pagination.querySelector(".admin-next");
  const buyer = document.querySelector(".admin-buyer");
  const grantForm = buyer.querySelector(".admin-grant");
  const codePanel = buyer.querySelector(".admin-credentials");
  const codeInput = codePanel.querySelector("input");
  const grantOptions = document.querySelector("#admin-programs").content;
  const programs = Object.fromEntries([...grantOptions.querySelectorAll("option")].map((option) => [option.value, option.textContent]));
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
  const states = { captured: "Paid", pending: "Pending", refunded: "Refunded" };
  const events = { create: "Created library", grant: "Granted access", revoke: "Removed manual access", block: "Blocked library", unblock: "Unblocked library", recovery: "Replaced recovery code" };
  const messages = {
    admin_not_configured: "Admin sign-in is waiting for the Vercel credentials to be configured.",
    admin_sign_in_required: "Sign in to continue.",
    bad_login: "That username and password don’t match.",
    rate_limited: "Too many sign-in attempts. Try again in a few minutes.",
    email_exists: "A library already uses that email. Search for the buyer and grant access from their record.",
    invalid_reader: "Check the buyer email or select the buyer again.",
    payment_unavailable: "Razorpay is unavailable right now.",
  };
  let page = 0;
  let selected;
  let listRequest = 0;
  let buyerRequest = 0;

  for (const select of [grantForm.elements.program, create.querySelector("select")]) {
    select.append(grantOptions.cloneNode(true));
  }

  function text(tag, value, className) {
    const element = document.createElement(tag);
    element.textContent = value;
    if (className) element.className = className;
    return element;
  }

  function actionButton(label, action, value) {
    const button = text("button", label, "admin-button");
    button.type = "button";
    button.dataset.action = action;
    button.dataset.value = value;
    return button;
  }

  function showLogin() {
    listRequest += 1;
    buyerRequest += 1;
    selected = undefined;
    workspace.hidden = true;
    buyer.hidden = true;
    codeInput.value = "";
    codePanel.hidden = true;
    results.replaceChildren();
    signout.hidden = true;
    login.reset();
    login.hidden = false;
  }

  async function request(action, { values = {}, body } = {}) {
    const query = new URLSearchParams({ ...values, ...(action && { action }) });
    const response = await fetch(`/api/admin?${query}`, {
      ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      cache: "no-store",
      signal: AbortSignal.timeout(18000),
    });
    const data = await response.json();
    if (!response.ok) {
      if (data.error === "admin_sign_in_required") showLogin();
      throw new Error(data.error);
    }
    return data;
  }

  async function perform(control, work) {
    control.disabled = true;
    status.textContent = "";
    try {
      await work();
    } catch (error) {
      status.textContent = messages[error.message] || "Something went wrong. Try again.";
    } finally {
      control.disabled = false;
    }
  }

  function markSelection() {
    for (const button of results.querySelectorAll("button")) {
      if (button.dataset.reader === selected) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    }
  }

  async function loadList() {
    const sequence = ++listRequest;
    listStatus.textContent = "Loading buyers…";
    try {
      const values = { ...Object.fromEntries(new FormData(search)), page };
      const data = await request("list", { values });
      if (sequence !== listRequest) return;
      const rows = data.readers.map((reader) => {
        const counts = [
          reader.blocked_at && "Blocked", reader.paid && `${reader.paid} paid`,
          reader.pending && `${reader.pending} pending`, reader.refunded && `${reader.refunded} refunded`,
          reader.manual && `${reader.manual} manual`,
        ].filter(Boolean);
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.reader = reader.id;
        const reference = reader.id.slice(0, 8);
        button.append(text("strong", reader.email), text("span", `${counts.join(" · ") || "No orders"} · Library ${reference}`));
        button.addEventListener("click", () => void perform(button, () => loadBuyer(reader.id, { focus: true })));
        item.append(button);
        return item;
      });
      results.replaceChildren(...rows);
      markSelection();
      listStatus.textContent = rows.length ? "" : "No matching buyers.";
      previous.disabled = page === 0;
      next.disabled = !data.more;
      pagination.querySelector(".admin-page-number").textContent = `Page ${page + 1}`;
      pagination.hidden = page === 0 && !data.more;
    } catch (error) {
      listStatus.textContent = "Couldn’t load buyers.";
      throw error;
    }
  }

  function paymentRow(order) {
    const item = document.createElement("li");
    item.className = "admin-order";
    const top = document.createElement("div");
    top.className = "admin-order-top";
    top.append(text("strong", programs[order.program]), text("span", `${states[order.status]} · ${money.format(order.amount / 100)}`));
    item.append(top, text("p", date.format(new Date(order.created_at))), text("p", `Order ${order.order_id}`));
    if (order.payment_id) item.append(text("p", `Payment ${order.payment_id}`));
    item.append(actionButton("Check Razorpay", "refresh-payment", order.order_id));
    return item;
  }

  async function loadBuyer(id, { focus = false, code } = {}) {
    const sequence = ++buyerRequest;
    if (selected !== id) {
      codePanel.hidden = true;
      codeInput.value = "";
    }
    const data = await request("buyer", { values: { id } });
    if (sequence !== buyerRequest) return;
    selected = id;
    markSelection();
    const title = buyer.querySelector("h2");
    title.textContent = data.reader.email;
    const blocked = Boolean(data.reader.blocked_at);
    const state = buyer.querySelector(".admin-buyer-state");
    state.toggleAttribute("data-blocked", blocked);
    state.textContent = `${blocked ? "Library blocked" : "Library active"} · ${id.slice(0, 8)}`;
    const blockButton = buyer.querySelector(".admin-block-button");
    blockButton.dataset.action = blocked ? "unblock" : "block";
    blockButton.textContent = blocked ? "Unblock library" : "Block library";
    buyer.querySelector(".admin-orders").replaceChildren(...(data.orders.length ? data.orders.map(paymentRow) : [text("li", "No Razorpay orders.")]));
    const grants = data.grants.map((grant) => {
      const item = text("li", programs[grant.program]);
      item.append(actionButton("Remove", "revoke", grant.program));
      return item;
    });
    buyer.querySelector(".admin-grants").replaceChildren(...grants);
    const activity = buyer.querySelector(".admin-activity");
    activity.hidden = !data.events.length;
    activity.querySelector("ul").replaceChildren(...data.events.map((event) => text("li",
      `${events[event.action]}${event.program ? ` · ${programs[event.program]}` : ""} · ${event.actor} · ${date.format(new Date(event.created_at))}`)));
    if (code) {
      codeInput.value = code;
      codePanel.hidden = false;
    }
    buyer.hidden = false;
    if (focus) title.focus();
  }

  async function showDashboard() {
    login.reset();
    login.hidden = true;
    workspace.hidden = false;
    signout.hidden = false;
    page = 0;
    await loadList();
  }

  login.addEventListener("submit", (event) => {
    event.preventDefault();
    void perform(login.querySelector("button"), async () => {
      await request("login", { body: Object.fromEntries(new FormData(login)) });
      await showDashboard();
    });
  });
  signout.addEventListener("click", () => void perform(signout, async () => {
    await request("logout", { body: {} });
    showLogin();
    login.elements.username.focus();
  }));
  search.addEventListener("submit", (event) => {
    event.preventDefault();
    page = 0;
    void perform(search.querySelector("button"), loadList);
  });
  previous.addEventListener("click", () => {
    page = Math.max(0, page - 1);
    void loadList().catch(() => {});
  });
  next.addEventListener("click", () => {
    page += 1;
    void loadList().catch(() => {});
  });
  create.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    void perform(form.querySelector("button"), async () => {
      const result = await request("create", { body });
      form.reset();
      create.open = false;
      search.elements.q.value = body.email;
      search.elements.filter.value = "all";
      page = 0;
      await Promise.all([loadList(), loadBuyer(result.readerId, { focus: true, code: result.code })]);
      status.textContent = "Library created.";
    });
  });
  grantForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const id = selected;
    void perform(grantForm.querySelector("button"), async () => {
      await request("grant", { body: { readerId: id, program: grantForm.elements.program.value } });
      if (selected === id) await loadBuyer(id);
      await loadList();
      status.textContent = "Guide access granted.";
    });
  });
  buyer.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const { action, value } = button.dataset;
    if (action === "block" && !confirm("Block this buyer’s library? Their guides will stop opening until you unblock it.")) return;
    if (action === "recovery" && !confirm("Replace the recovery code? The buyer’s previous code will stop working.")) return;
    const id = selected;
    void perform(button, async () => {
      const body = action === "refresh-payment" ? { orderId: value } : { readerId: id, program: value };
      const result = await request(action, { body });
      if (selected === id) await loadBuyer(id, { code: result.code });
      await loadList();
      status.textContent = result.status ? `Payment status: ${states[result.status]}.` : `${events[action]}.`;
    });
  });
  codePanel.querySelector("button").addEventListener("click", () => {
    codeInput.select();
    navigator.clipboard?.writeText(codeInput.value).then(() => {
      status.textContent = "Recovery code copied.";
    }).catch(() => codeInput.focus());
  });

  window.addEventListener("pagehide", () => { workspace.hidden = true; });
  window.addEventListener("pageshow", (event) => { if (event.persisted) location.reload(); });

  request().then(showDashboard).catch((error) => {
    if (error.message !== "admin_sign_in_required") status.textContent = messages[error.message] || "Admin is unavailable right now.";
    if (error.message === "admin_not_configured") {
      login.hidden = true;
    }
  });
})();
