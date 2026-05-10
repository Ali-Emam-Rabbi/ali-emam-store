import {
  getAdminDashboardData,
  hasAdminRole,
  watchAuthState
} from "./firebase-config.js";

const ADMIN_TABLE_LIMIT = 6;
const tableState = {
  orders: false,
  users: false,
  messages: false
};

let dashboardCache = {
  users: [],
  orders: [],
  messages: []
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatMoney(value) {
  return `${window.CURRENCY || "\u09f3"}${Number(value || 0).toLocaleString(undefined, {
    maximumFractionDigits: 2
  })}`;
}

function formatDate(value) {
  if (!value) return "Recently";
  const date = new Date(Number(value));
  return Number.isNaN(date.getTime()) ? "Recently" : date.toLocaleString();
}

function getProfileDate(profile) {
  return profile.createdAtMs ||
    (profile.createdAt?.seconds ? profile.createdAt.seconds * 1000 : null) ||
    (profile.updatedAt?.seconds ? profile.updatedAt.seconds * 1000 : null);
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = String(value);
}

function renderTableRows(id, rows, emptyMessage) {
  const target = document.getElementById(id);
  if (!target) return;

  target.innerHTML = rows.length ? rows.join("") : `
    <tr>
      <td colspan="4" class="admin-empty-row">${escapeHtml(emptyMessage)}</td>
    </tr>
  `;
}

function syncToggle(type, total) {
  const button = document.querySelector(`[data-admin-toggle="${type}"]`);
  if (!button) return;
  button.style.display = total > ADMIN_TABLE_LIMIT ? "inline-flex" : "none";
  button.textContent = tableState[type] ? "Show Less" : "See More";
}

function renderAdminTables() {
  const orders = tableState.orders ? dashboardCache.orders : dashboardCache.orders.slice(0, ADMIN_TABLE_LIMIT);
  const users = tableState.users ? dashboardCache.users : dashboardCache.users.slice(0, ADMIN_TABLE_LIMIT);
  const messages = tableState.messages ? dashboardCache.messages : dashboardCache.messages.slice(0, ADMIN_TABLE_LIMIT);

  renderTableRows(
    "admin-orders-table",
    orders.map((order) => `
      <tr>
        <td><span class="admin-order-id">${escapeHtml(order.orderId || order.id)}</span></td>
        <td>${escapeHtml(order.email || "Guest")}</td>
        <td><strong class="admin-money">${escapeHtml(formatMoney(order.total))}</strong></td>
        <td>${escapeHtml(formatDate(order.createdAtMs))}</td>
      </tr>
    `),
    "No orders found yet."
  );

  renderTableRows(
    "admin-users-table",
    users.map((profile) => `
      <tr>
        <td>${escapeHtml(profile.name || "Customer")}</td>
        <td>${escapeHtml(profile.email || "-")}</td>
        <td><span class="admin-role-badge ${profile.role === "admin" ? "is-admin" : ""}">${escapeHtml(profile.role || "customer")}</span></td>
        <td>${escapeHtml(formatDate(getProfileDate(profile)))}</td>
      </tr>
    `),
    "No users found yet."
  );

  renderTableRows(
    "admin-messages-table",
    messages.map((message) => `
      <tr>
        <td>${escapeHtml(message.name || "Unknown")}</td>
        <td>${escapeHtml(message.subject || "General")}</td>
        <td>${escapeHtml(message.email || "-")}</td>
        <td>${escapeHtml(formatDate(message.createdAtMs))}</td>
      </tr>
    `),
    "No messages found yet."
  );

  syncToggle("orders", dashboardCache.orders.length);
  syncToggle("users", dashboardCache.users.length);
  syncToggle("messages", dashboardCache.messages.length);
}

function bindAdminToggles() {
  document.querySelectorAll("[data-admin-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const type = button.dataset.adminToggle;
      if (!type || !(type in tableState)) return;
      tableState[type] = !tableState[type];
      renderAdminTables();
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  bindAdminToggles();

  watchAuthState(async (user, profile) => {
    if (!user) {
      const redirect = encodeURIComponent("admin.html");
      window.location.href = `login.html?redirect=${redirect}`;
      return;
    }

    if (!hasAdminRole(user, profile)) {
      window.location.href = "profile.html";
      return;
    }

    try {
      dashboardCache = await getAdminDashboardData();
      const { users, orders, messages } = dashboardCache;
      const revenue = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);

      setText("admin-users-count", users.length);
      setText("admin-orders-count", orders.length);
      setText("admin-messages-count", messages.length);
      setText("admin-revenue-total", formatMoney(revenue));

      tableState.orders = false;
      tableState.users = false;
      tableState.messages = false;
      renderAdminTables();
    } catch (error) {
      console.error("Admin dashboard load failed:", error);
      if (window.UI?.toast) {
        window.UI.toast("Could not load admin dashboard", "warning");
      }
    }
  });
});
