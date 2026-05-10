import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  addDoc,
  collection,
  serverTimestamp,
  query,
  where,
  getDocs,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAGqTX-ucr_JzpBC0b1YGv6vjGCtyR_arY",
  authDomain: "ali-emam-store.firebaseapp.com",
  projectId: "ali-emam-store",
  storageBucket: "ali-emam-store.firebasestorage.app",
  messagingSenderId: "1088373563122",
  appId: "1:1088373563122:web:f328acb306d3b49185fa6b",
  measurementId: "G-TVEPV7GKRV"
};

const ADMIN_EMAILS = [
  "rabbboy226@gmail.com",
  "rabbi863612@gmail.com"
];
const AUTH_PHOTO_URL_SAFE_LIMIT = 1800;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
const db = getFirestore(app);

googleProvider.setCustomParameters({ prompt: "select_account" });

function isAdminEmail(email) {
  return ADMIN_EMAILS.includes(String(email || "").trim().toLowerCase());
}

function getResolvedRole(user, profile = {}) {
  const savedRole = String(profile?.role || "").trim().toLowerCase();
  if (savedRole === "admin" || savedRole === "customer") {
    return savedRole;
  }
  return isAdminEmail(user?.email) ? "admin" : "customer";
}

function hasAdminRole(user, profile = {}) {
  return getResolvedRole(user, profile) === "admin";
}

function parseAuthDate(value) {
  const ms = Date.parse(value || "");
  return Number.isFinite(ms) ? ms : null;
}

function normalizeProfileData(input = {}, existing = {}) {
  return {
    phone: String(input.phone ?? existing.phone ?? "").trim(),
    address: String(input.address ?? existing.address ?? "").trim(),
    country: String(input.country ?? existing.country ?? "").trim(),
    city: String(input.city ?? existing.city ?? "").trim(),
    postalCode: String(input.postalCode ?? existing.postalCode ?? "").trim(),
    gender: String(input.gender ?? existing.gender ?? "").trim(),
    bio: String(input.bio ?? existing.bio ?? "").trim(),
    photoURL: String(input.photoURL ?? existing.photoURL ?? "").trim()
  };
}

function getSafeAuthPhotoURL(photoURL) {
  const normalized = String(photoURL || "").trim();
  if (!normalized) return null;
  if (normalized.length > AUTH_PHOTO_URL_SAFE_LIMIT) return null;
  if (!/^https?:\/\//i.test(normalized)) return null;
  return normalized;
}

async function upsertUserProfile(user, extra = {}) {
  if (!user?.uid) return null;

  const ref = doc(db, "users", user.uid);
  const existing = await getDoc(ref);
  const existingData = existing.data() || {};
  const createdAtMs = existingData.createdAtMs || parseAuthDate(user.metadata?.creationTime) || Date.now();
  const lastLoginAt = parseAuthDate(user.metadata?.lastSignInTime) || existingData.lastLoginAt || Date.now();
  const normalizedProfile = normalizeProfileData(extra, existingData);
  const profileData = {
    uid: user.uid,
    name: extra.name || user.displayName || extra.displayName || "Ali Emam Customer",
    email: user.email || extra.email || "",
    photoURL: normalizedProfile.photoURL || user.photoURL || "",
    phone: normalizedProfile.phone,
    address: normalizedProfile.address,
    country: normalizedProfile.country,
    city: normalizedProfile.city,
    postalCode: normalizedProfile.postalCode,
    gender: normalizedProfile.gender,
    bio: normalizedProfile.bio,
    provider: extra.provider || user.providerData?.[0]?.providerId || "password",
    role: existingData.role || (isAdminEmail(user.email) ? "admin" : "customer"),
    createdAtMs,
    lastLoginAt,
    updatedAt: serverTimestamp()
  };

  if (!existing.exists()) {
    profileData.createdAt = serverTimestamp();
  }

  await setDoc(ref, profileData, { merge: true });
  const snapshot = await getDoc(ref);
  return { id: snapshot.id, ...snapshot.data() };
}

async function signUpWithEmail({ name, email, password }) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  if (name) {
    await updateProfile(credential.user, { displayName: name });
  }

  const profile = await upsertUserProfile(credential.user, {
    name,
    email,
    provider: "password"
  });

  return { user: credential.user, profile };
}

async function signInWithEmail({ email, password, remember = true }) {
  await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const profile = await upsertUserProfile(credential.user, {
    provider: credential.user.providerData?.[0]?.providerId || "password"
  });

  return { user: credential.user, profile };
}

async function signInWithGoogle() {
  await setPersistence(auth, browserLocalPersistence);
  const credential = await signInWithPopup(auth, googleProvider);
  const profile = await upsertUserProfile(credential.user, {
    name: credential.user.displayName,
    email: credential.user.email,
    photoURL: credential.user.photoURL,
    provider: "google.com"
  });

  return { user: credential.user, profile };
}

async function signOutCurrentUser() {
  await signOut(auth);
}

async function getUserProfile(uid) {
  if (!uid) return null;
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

async function saveUserProfile(uid, profileInput = {}) {
  const user = auth.currentUser;
  if (!uid || !user || user.uid !== uid) {
    throw new Error("You must be signed in to update this profile.");
  }

  const currentProfile = await getUserProfile(uid);
  const nextName = String(profileInput.name || currentProfile?.name || user.displayName || "").trim();
  const normalizedProfile = normalizeProfileData(profileInput, currentProfile || {});

  await setDoc(doc(db, "users", uid), {
    uid,
    name: nextName || "Ali Emam Customer",
    email: user.email || currentProfile?.email || "",
    ...normalizedProfile,
    provider: currentProfile?.provider || user.providerData?.[0]?.providerId || "password",
    role: currentProfile?.role || (isAdminEmail(user.email) ? "admin" : "customer"),
    createdAtMs: currentProfile?.createdAtMs || parseAuthDate(user.metadata?.creationTime) || Date.now(),
    lastLoginAt: currentProfile?.lastLoginAt || parseAuthDate(user.metadata?.lastSignInTime) || Date.now(),
    updatedAt: serverTimestamp()
  }, { merge: true });

  const safeAuthPhotoURL = getSafeAuthPhotoURL(normalizedProfile.photoURL);
  const shouldUpdateAuthName = nextName !== (user.displayName || "");
  const shouldUpdateAuthPhoto = safeAuthPhotoURL !== (user.photoURL || "");

  if (shouldUpdateAuthName || shouldUpdateAuthPhoto) {
    await updateProfile(user, {
      displayName: nextName || user.displayName || "Ali Emam Customer",
      photoURL: shouldUpdateAuthPhoto ? safeAuthPhotoURL : user.photoURL || null
    });
  }

  const profile = await getUserProfile(uid);
  return {
    ...profile,
    _authPhotoURLSkipped: Boolean(normalizedProfile.photoURL) && !safeAuthPhotoURL
  };
}

function watchAuthState(callback) {
  return onAuthStateChanged(auth, async (user) => {
    const profile = user ? await upsertUserProfile(user) : null;
    callback(user, profile);
  });
}

async function saveOrder(orderInput, user = auth.currentUser) {
  const createdAtMs = Date.now();
  const orderId = `AES-${createdAtMs.toString(36).toUpperCase()}`;
  const payload = {
    orderId,
    userId: user?.uid || null,
    name: orderInput.name,
    email: orderInput.email || user?.email || "",
    phone: orderInput.phone || "",
    address: orderInput.address || "",
    products: orderInput.products || [],
    subtotal: Number(orderInput.subtotal || 0),
    shipping: Number(orderInput.shipping || 0),
    tax: Number(orderInput.tax || 0),
    total: Number(orderInput.total || 0),
    status: "pending",
    createdAtMs,
    createdAt: serverTimestamp()
  };

  const docRef = await addDoc(collection(db, "orders"), payload);
  return { id: docRef.id, ...payload };
}

async function saveContactMessage(messageInput, user = auth.currentUser) {
  const payload = {
    userId: user?.uid || null,
    name: messageInput.name,
    email: messageInput.email || user?.email || "",
    phone: messageInput.phone || "",
    subject: messageInput.subject || "",
    message: messageInput.message,
    status: "new",
    createdAtMs: Date.now(),
    createdAt: serverTimestamp()
  };

  const docRef = await addDoc(collection(db, "contactMessages"), payload);
  return { id: docRef.id, ...payload };
}

async function getOrdersForUser(user) {
  if (!user?.email) return [];
  const seen = new Set();
  const orders = [];

  if (user.uid) {
    const byUid = await getDocs(query(collection(db, "orders"), where("userId", "==", user.uid)));
    byUid.forEach((docSnap) => {
      seen.add(docSnap.id);
      orders.push({ id: docSnap.id, ...docSnap.data() });
    });
  }

  const byEmail = await getDocs(query(collection(db, "orders"), where("email", "==", user.email)));
  byEmail.forEach((docSnap) => {
    if (seen.has(docSnap.id)) return;
    orders.push({ id: docSnap.id, ...docSnap.data() });
  });

  return orders.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
}

async function getAdminDashboardData() {
  const [usersSnap, ordersSnap, messagesSnap] = await Promise.all([
    getDocs(collection(db, "users")),
    getDocs(query(collection(db, "orders"))),
    getDocs(query(collection(db, "contactMessages")))
  ]);

  const users = usersSnap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  const orders = ordersSnap.docs
    .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
    .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
  const messages = messagesSnap.docs
    .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
    .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));

  return { users, orders, messages };
}

async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email);
}

const firebaseApi = {
  app,
  auth,
  db,
  googleProvider,
  ADMIN_EMAILS,
  isAdminEmail,
  getResolvedRole,
  hasAdminRole,
  upsertUserProfile,
  signUpWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutCurrentUser,
  getUserProfile,
  saveUserProfile,
  watchAuthState,
  saveOrder,
  saveContactMessage,
  getOrdersForUser,
  getAdminDashboardData,
  resetPassword
};

window.AliEmamFirebase = firebaseApi;
window.AliEmamFirebaseReady = Promise.resolve(firebaseApi);

export {
  ADMIN_EMAILS,
  app,
  auth,
  db,
  googleProvider,
  isAdminEmail,
  getResolvedRole,
  hasAdminRole,
  upsertUserProfile,
  signUpWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutCurrentUser,
  getUserProfile,
  saveUserProfile,
  watchAuthState,
  saveOrder,
  saveContactMessage,
  getOrdersForUser,
  getAdminDashboardData,
  resetPassword
};
