import {
  auth,
  hasAdminRole,
  signOutCurrentUser,
  watchAuthState,
  saveContactMessage
} from "./firebase-config.js";

const DEFAULT_AVATAR = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'%3E%3Crect width='80' height='80' rx='40' fill='%23c8692a'/%3E%3Ctext x='50%25' y='54%25' text-anchor='middle' fill='white' font-size='28' font-family='Arial'%3EAE%3C/text%3E%3C/svg%3E";

function getPageName() {
  return (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
}

function getRedirectUrl() {
  const page = getPageName();
  return page && page !== "login.html" && page !== "signup.html" ? page : "index.html";
}

function getInitials(name) {
  return String(name || "AE")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || "")
    .join("") || "AE";
}

function getUserDisplayName(user, profile) {
  return profile?.name || user?.displayName || user?.email?.split("@")[0] || "My Profile";
}

function getUserAvatar(user, profile) {
  return profile?.photoURL || user?.photoURL || "";
}

function setLoggedOutNav() {
  document.querySelectorAll('.nav-icon-btn[aria-label="Account"]').forEach(link => {
    link.setAttribute("href", "login.html");
    link.setAttribute("aria-label", "Account");
    link.innerHTML = '<i class="fa-regular fa-user" aria-hidden="true"></i>';
    link.classList.remove("user-ready");
  });

  document.querySelectorAll("[data-auth-link]").forEach(link => {
    link.style.display = "";
  });

  document.querySelectorAll("[data-logout-link], [data-profile-link], [data-admin-link]").forEach(link => {
    link.remove();
  });
}

function buildMenuItem({ href = "#", label, icon = "", dataset = {}, className = "" }) {
  const li = document.createElement("li");
  const a = document.createElement("a");
  a.href = href;
  a.className = className;
  a.innerHTML = `${icon}${label}`;
  Object.entries(dataset).forEach(([key, value]) => {
    a.dataset[key] = value;
  });
  li.appendChild(a);
  return li;
}

function ensureMobileAuthLinks(user, profile) {
  const menuLists = document.querySelectorAll(".mobile-nav-links");
  const isAdmin = hasAdminRole(user, profile);

  menuLists.forEach(list => {
    list.querySelectorAll("[data-profile-link], [data-logout-link], [data-admin-link]").forEach(node => node.remove());

    const loginLink = list.querySelector('a[href="login.html"]')?.closest("li");
    const signupLink = list.querySelector('a[href="signup.html"]')?.closest("li");

    if (!user) {
      if (loginLink) loginLink.style.display = "";
      if (signupLink) signupLink.style.display = "";
      return;
    }

    if (loginLink) loginLink.style.display = "none";
    if (signupLink) signupLink.style.display = "none";

    const profileNode = buildMenuItem({
      href: "profile.html",
      label: "Profile",
      icon: '<i class="fa-regular fa-user" aria-hidden="true"></i> ',
      dataset: { profileLink: "true" }
    });

    const logoutNode = buildMenuItem({
      href: "#",
      label: "Logout",
      icon: '<i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i> ',
      dataset: { logoutLink: "true" }
    });

    list.appendChild(profileNode);

    if (isAdmin) {
      list.appendChild(buildMenuItem({
        href: "admin.html",
        label: "Admin Panel",
        icon: '<i class="fa-solid fa-shield-halved" aria-hidden="true"></i> ',
        dataset: { adminLink: "true" }
      }));
    }

    list.appendChild(logoutNode);
  });
}

function ensureFooterAuthLinks(user, profile) {
  document.querySelectorAll(".footer-links").forEach(list => {
    const loginAnchor = list.querySelector('a[href="login.html"]');
    const signupAnchor = list.querySelector('a[href="signup.html"]');
    if (!loginAnchor && !signupAnchor) return;

    const loginItem = loginAnchor?.closest("li");
    const signupItem = signupAnchor?.closest("li");

    list.querySelectorAll("[data-footer-profile], [data-footer-logout], [data-footer-admin]").forEach(node => node.remove());

    if (!user) {
      if (loginItem) loginItem.style.display = "";
      if (signupItem) signupItem.style.display = "";
      return;
    }

    if (loginItem) loginItem.style.display = "none";
    if (signupItem) signupItem.style.display = "none";

    const profileItem = buildMenuItem({
      href: "profile.html",
      label: "My Profile",
      dataset: { footerProfile: "true" }
    });
    const logoutItem = buildMenuItem({
      href: "#",
      label: "Logout",
      dataset: { footerLogout: "true", logoutLink: "true" }
    });

    list.appendChild(profileItem);
    if (hasAdminRole(user, profile)) {
      list.appendChild(buildMenuItem({
        href: "admin.html",
        label: "Admin Panel",
        dataset: { footerAdmin: "true" }
      }));
    }
    list.appendChild(logoutItem);
  });
}

function setLoggedInNav(user, profile) {
  const displayName = getUserDisplayName(user, profile);
  const avatar = getUserAvatar(user, profile);
  const initials = getInitials(displayName);

  document.querySelectorAll('.nav-icon-btn[aria-label="Account"]').forEach(link => {
    link.setAttribute("href", "profile.html");
    link.setAttribute("aria-label", `${displayName} profile`);
    link.classList.add("user-ready");
    link.innerHTML = avatar
      ? `<img src="${avatar}" alt="${displayName}" class="nav-avatar">`
      : `<span class="nav-avatar-fallback">${initials}</span>`;
  });
}

function showToast(message, type = "success") {
  if (window.UI?.toast) {
    window.UI.toast(message, type);
  } else if (window.showToast) {
    window.showToast(message, type);
  } else {
    console[type === "error" ? "error" : "log"](message);
  }
}

function validateContactForm(form) {
  const fields = [
    { id: "contact-name", message: "Name is required" },
    { id: "contact-email", message: "Valid email is required", validator: value => /\S+@\S+\.\S+/.test(value) },
    { id: "contact-message", message: "Message must be at least 15 characters", validator: value => String(value).trim().length >= 15 }
  ];

  let hasError = false;
  fields.forEach(({ id, message, validator }) => {
    const input = form.querySelector(`#${id}`);
    const error = input?.closest(".form-group")?.querySelector(".form-error");
    if (!input || !error) return;
    const value = input.value.trim();
    const isValid = validator ? validator(value) : Boolean(value);
    error.textContent = isValid ? "" : message;
    error.classList.toggle("show", !isValid);
    input.classList.toggle("error", !isValid);
    if (!isValid) hasError = true;
  });

  return !hasError;
}

function setupContactForm() {
  const form = document.getElementById("contact-form");
  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!validateContactForm(form)) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    const previous = submitBtn?.innerHTML || "";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Sending...';
    }

    try {
      await saveContactMessage({
        name: form.querySelector("#contact-name")?.value.trim(),
        phone: form.querySelector("#contact-phone")?.value.trim(),
        email: form.querySelector("#contact-email")?.value.trim(),
        subject: form.querySelector("#contact-subject")?.value.trim(),
        message: form.querySelector("#contact-message")?.value.trim()
      }, auth.currentUser);

      form.reset();
      form.querySelectorAll(".form-error").forEach(error => {
        error.textContent = "";
        error.classList.remove("show");
      });
      form.querySelectorAll(".form-input").forEach(input => input.classList.remove("error"));
      showToast("Message sent successfully", "success");
    } catch (error) {
      console.error("Contact form save failed:", error);
      showToast(error.message || "Could not send message right now", "warning");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = previous;
      }
    }
  });
}

function setupLogout() {
  document.addEventListener("click", async (event) => {
    const trigger = event.target.closest("[data-logout-link]");
    if (!trigger) return;
    event.preventDefault();

    try {
      await signOutCurrentUser();
      showToast("Logged out successfully", "success");
      const page = getPageName();
      if (page === "profile.html" || page === "admin.html") {
        window.location.href = "login.html";
      }
    } catch (error) {
      console.error("Logout failed:", error);
      showToast("Logout failed. Please try again.", "warning");
    }
  });
}

function syncAuthUi(user, profile) {
  if (!user) {
    document.documentElement.removeAttribute("data-user-auth");
    window.AliEmamCurrentProfile = null;
    setLoggedOutNav();
    ensureMobileAuthLinks(null, null);
    ensureFooterAuthLinks(null, null);
    return;
  }

  document.documentElement.setAttribute("data-user-auth", "true");
  window.AliEmamCurrentProfile = profile || {};
  setLoggedInNav(user, profile);
  ensureMobileAuthLinks(user, profile);
  ensureFooterAuthLinks(user, profile);
}

document.addEventListener("DOMContentLoaded", () => {
  setupLogout();
  setupContactForm();
  watchAuthState((user, profile) => {
    syncAuthUi(user, profile);
  });
});
