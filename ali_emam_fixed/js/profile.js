import {
  getOrdersForUser,
  getUserProfile,
  hasAdminRole,
  saveUserProfile,
  signOutCurrentUser,
  watchAuthState
} from "./firebase-config.js";

const PROFILE_STATUS_DEFAULT = "Your profile details are synced with your account.";
const MAX_PHOTO_FILE_SIZE = 10 * 1024 * 1024;
const PROFILE_ORDER_LIMIT = 4;
const PHOTO_TARGET_BYTES = 900 * 1024;

let activeUser = null;
let activeProfile = null;
let activeOrders = [];
let currentEditField = "";
let ordersExpanded = false;

const EDIT_FIELDS = {
  name: {
    label: "Full Name",
    placeholder: "Your full name",
    type: "text",
    required: true
  },
  phone: {
    label: "Phone Number",
    placeholder: "+8801XXXXXXXXX",
    type: "tel"
  },
  address: {
    label: "Address",
    placeholder: "Street, area, city",
    type: "textarea"
  },
  country: {
    label: "Country",
    placeholder: "Bangladesh",
    type: "text"
  }
};

function showToast(message, type = "success") {
  if (window.UI?.toast) {
    window.UI.toast(message, type);
  } else if (window.showToast) {
    window.showToast(message, type);
  } else {
    console[type === "error" ? "error" : "log"](message);
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatMoney(value) {
  return `${window.CURRENCY || "\u09f3"}${Number(value || 0).toLocaleString()}`;
}

function formatDate(value) {
  if (!value) return "Recently";
  const date = new Date(Number(value));
  return Number.isNaN(date.getTime()) ? "Recently" : date.toLocaleString();
}

function getInitials(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "AE";
}

function getProfileRole(user, profile) {
  return hasAdminRole(user, profile) ? "admin" : "customer";
}

function setProfileStatus(message, state = "") {
  const statusEl = document.getElementById("profile-form-status");
  if (!statusEl) return;
  statusEl.textContent = message || PROFILE_STATUS_DEFAULT;
  statusEl.classList.remove("is-success", "is-error", "is-muted");
  if (state) statusEl.classList.add(state);
}

function setSaveButtonState(isSaving, label = "Save") {
  const saveBtn = document.getElementById("profile-save-btn");
  if (!saveBtn) return;
  saveBtn.disabled = isSaving;
  saveBtn.textContent = isSaving ? "Saving..." : label;
}

function setAvatarLoading(isLoading) {
  const avatarButton = document.getElementById("profile-avatar-edit");
  if (!avatarButton) return;
  avatarButton.classList.toggle("is-loading", Boolean(isLoading));
}

function applyAvatar(name, photoURL) {
  const avatarEl = document.getElementById("profile-avatar");
  if (!avatarEl) return;

  avatarEl.innerHTML = photoURL
    ? `<img src="${escapeHtml(photoURL)}" alt="${escapeHtml(name)}" class="profile-avatar-img">`
    : `<span class="profile-avatar-fallback">${escapeHtml(getInitials(name))}</span>`;
}

function getProfilePayload(overrides = {}) {
  return {
    name: activeProfile?.name || activeUser?.displayName || activeUser?.email?.split("@")[0] || "Ali Emam Customer",
    phone: activeProfile?.phone || "",
    address: activeProfile?.address || "",
    country: activeProfile?.country || "",
    photoURL: activeProfile?.photoURL || activeUser?.photoURL || "",
    city: "",
    postalCode: "",
    gender: "",
    bio: "",
    ...overrides
  };
}

function updateFieldValue(field, value) {
  const valueMap = {
    name: "profile-name",
    phone: "profile-phone",
    address: "profile-address",
    country: "profile-country"
  };
  const element = document.getElementById(valueMap[field]);
  if (!element) return;
  element.textContent = value || (field === "name" ? "Ali Emam Customer" : "Not added yet");
}

function renderOrders(orders) {
  const list = document.getElementById("profile-orders");
  const empty = document.getElementById("profile-orders-empty");
  const toggle = document.getElementById("profile-orders-toggle");
  if (!list || !empty) return;

  if (!orders.length) {
    list.innerHTML = "";
    empty.style.display = "block";
    if (toggle) toggle.style.display = "none";
    return;
  }

  const visibleOrders = ordersExpanded ? orders : orders.slice(0, PROFILE_ORDER_LIMIT);

  empty.style.display = "none";
  list.innerHTML = visibleOrders.map((order) => {
    const products = (order.products || []).slice(0, 3);
    return `
      <article class="profile-order-card">
        <div class="profile-order-head">
          <div>
            <div class="profile-order-id">${escapeHtml(order.orderId || order.id)}</div>
            <div class="profile-order-date">${escapeHtml(formatDate(order.createdAtMs))}</div>
          </div>
          <span class="profile-order-status">${escapeHtml(order.status || "pending")}</span>
        </div>
        <div class="profile-order-items">
          ${products.map((item) => `
            <div class="profile-order-line">
              <span>${escapeHtml(item.name)} x${Number(item.quantity || 0)}</span>
              <strong>${escapeHtml(formatMoney((item.price || 0) * (item.quantity || 0)))}</strong>
            </div>
          `).join("")}
        </div>
        <div class="profile-order-total">
          <span>Total</span>
          <strong>${escapeHtml(formatMoney(order.total))}</strong>
        </div>
      </article>
    `;
  }).join("");

  if (toggle) {
    toggle.style.display = orders.length > PROFILE_ORDER_LIMIT ? "inline-flex" : "none";
    toggle.textContent = ordersExpanded ? "Show Less" : "See More";
  }
}

function renderProfile(user, profile, orders) {
  const name = profile?.name || user.displayName || user.email?.split("@")[0] || "Ali Emam Customer";
  const avatar = profile?.photoURL || user.photoURL || "";
  const role = getProfileRole(user, profile);
  const totalSpent = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);

  const emailEl = document.getElementById("profile-email");
  const roleEl = document.getElementById("profile-role");
  const ordersCountEl = document.getElementById("profile-orders-count");
  const totalSpentEl = document.getElementById("profile-total-spent");
  const createdAtEl = document.getElementById("profile-created-at");
  const lastLoginEl = document.getElementById("profile-last-login");
  const adminLink = document.getElementById("profile-admin-link");

  updateFieldValue("name", name);
  updateFieldValue("phone", profile?.phone || "");
  updateFieldValue("address", profile?.address || "");
  updateFieldValue("country", profile?.country || "");

  if (emailEl) emailEl.textContent = user.email || profile?.email || "";
  if (roleEl) roleEl.textContent = role === "admin" ? "Admin account" : "Customer account";
  if (ordersCountEl) ordersCountEl.textContent = String(orders.length);
  if (totalSpentEl) totalSpentEl.textContent = formatMoney(totalSpent);
  if (createdAtEl) createdAtEl.textContent = formatDate(profile?.createdAtMs);
  if (lastLoginEl) lastLoginEl.textContent = formatDate(profile?.lastLoginAt);
  if (adminLink) adminLink.style.display = role === "admin" ? "inline-flex" : "none";

  applyAvatar(name, avatar);
  renderOrders(orders);
}

function openEditModal(field) {
  const config = EDIT_FIELDS[field];
  const modal = document.getElementById("profile-edit-modal");
  const title = document.getElementById("profile-edit-title");
  const fieldWrap = document.getElementById("profile-edit-field");
  if (!config || !modal || !title || !fieldWrap) return;

  currentEditField = field;
  const currentValue = getProfilePayload()[field] || "";
  title.textContent = `Edit ${config.label}`;
  fieldWrap.innerHTML = `
    <span class="form-label">${escapeHtml(config.label)}</span>
    ${config.type === "textarea"
      ? `<textarea class="form-input profile-inline-input" name="profileValue" placeholder="${escapeHtml(config.placeholder)}">${escapeHtml(currentValue)}</textarea>`
      : `<input class="form-input profile-inline-input" type="${escapeHtml(config.type)}" name="profileValue" placeholder="${escapeHtml(config.placeholder)}" value="${escapeHtml(currentValue)}" ${config.required ? "required" : ""}>`}
  `;

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("profile-modal-open");
  setProfileStatus(PROFILE_STATUS_DEFAULT);
  window.setTimeout(() => fieldWrap.querySelector(".profile-inline-input")?.focus(), 80);
}

function closeEditModal() {
  const modal = document.getElementById("profile-edit-modal");
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("profile-modal-open");
  currentEditField = "";
}

async function saveProfileChanges(overrides, successMessage = "Profile updated successfully") {
  if (!activeUser) return null;

  const payload = getProfilePayload(overrides);
  if (!payload.name || payload.name.trim().length < 2) {
    throw new Error("Please enter your full name.");
  }

  const updatedProfile = await saveUserProfile(activeUser.uid, payload);
  activeProfile = updatedProfile || payload;
  renderProfile(activeUser, activeProfile, activeOrders);
  showToast(updatedProfile?._authPhotoURLSkipped ? "Profile image updated locally" : successMessage, "success");
  return updatedProfile;
}

async function handleEditSubmit(event) {
  event.preventDefault();
  if (!currentEditField) return;

  const input = event.currentTarget.elements.profileValue;
  const value = input?.value?.trim() || "";

  try {
    setSaveButtonState(true);
    setProfileStatus("Saving your profile changes...", "is-muted");
    await saveProfileChanges({ [currentEditField]: value });
    closeEditModal();
  } catch (error) {
    console.error("Profile save failed:", error);
    setProfileStatus(error.message || "Could not save your profile right now.", "is-error");
    showToast(error.message || "Could not save your profile", "warning");
  } finally {
    setSaveButtonState(false);
  }
}

function loadImageFromDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not preview that image."));
    image.src = dataUrl;
  });
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read the image file."));
    reader.readAsDataURL(file);
  });
}

async function compressProfileImage(file) {
  const rawDataUrl = await readFileAsDataURL(file);
  const image = await loadImageFromDataUrl(rawDataUrl);
  const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));

  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  let quality = 0.86;
  let output = canvas.toDataURL("image/jpeg", quality);
  while (output.length > PHOTO_TARGET_BYTES && quality > 0.48) {
    quality -= 0.08;
    output = canvas.toDataURL("image/jpeg", quality);
  }

  return output;
}

async function handlePhotoUploadChange(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    event.target.value = "";
    showToast("Please choose a JPG, PNG, or WebP image.", "warning");
    return;
  }

  if (file.size > MAX_PHOTO_FILE_SIZE) {
    event.target.value = "";
    showToast("Profile photo must be 10MB or smaller.", "warning");
    return;
  }

  try {
    setAvatarLoading(true);
    setProfileStatus("Preparing your profile image...", "is-muted");
    const photoURL = await compressProfileImage(file);
    const previewName = getProfilePayload().name;

    applyAvatar(previewName, photoURL);
    await saveProfileChanges({ photoURL }, "Profile image updated successfully");
    setProfileStatus(PROFILE_STATUS_DEFAULT);
  } catch (error) {
    console.error("Photo upload preview failed:", error);
    showToast(error.message || "Could not update that image.", "error");
  } finally {
    setAvatarLoading(false);
    event.target.value = "";
  }
}

function bindProfileEvents() {
  const logoutBtn = document.getElementById("profile-logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      try {
        await signOutCurrentUser();
        showToast("Logged out successfully", "success");
        window.location.href = "login.html";
      } catch (error) {
        console.error("Profile logout failed:", error);
        showToast("Could not log out right now", "warning");
      }
    });
  }

  document.querySelectorAll("[data-profile-edit]").forEach((button) => {
    button.addEventListener("click", () => openEditModal(button.dataset.profileEdit));
  });

  document.querySelectorAll("[data-profile-close]").forEach((button) => {
    button.addEventListener("click", closeEditModal);
  });

  const editForm = document.getElementById("profile-edit-form");
  if (editForm) editForm.addEventListener("submit", handleEditSubmit);

  const avatarButton = document.getElementById("profile-avatar-edit");
  const fileInput = document.getElementById("profile-input-photo-file");
  if (avatarButton && fileInput) {
    avatarButton.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", handlePhotoUploadChange);
  }

  const ordersToggle = document.getElementById("profile-orders-toggle");
  if (ordersToggle) {
    ordersToggle.addEventListener("click", () => {
      ordersExpanded = !ordersExpanded;
      renderOrders(activeOrders);
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeEditModal();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  bindProfileEvents();

  watchAuthState(async (user) => {
    if (!user) {
      const redirect = encodeURIComponent("profile.html");
      window.location.href = `login.html?redirect=${redirect}`;
      return;
    }

    activeUser = user;
    setProfileStatus("Loading your profile...", "is-muted");

    try {
      const [profile, orders] = await Promise.all([
        getUserProfile(user.uid),
        getOrdersForUser(user)
      ]);

      activeProfile = profile || {};
      activeOrders = orders || [];
      ordersExpanded = false;
      renderProfile(user, activeProfile, activeOrders);
      setProfileStatus(PROFILE_STATUS_DEFAULT);
    } catch (error) {
      console.error("Profile load failed:", error);
      setProfileStatus("Could not load your profile right now.", "is-error");
      showToast("Could not load your profile", "warning");
    }
  });
});
