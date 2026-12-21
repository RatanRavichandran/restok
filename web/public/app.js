import { appSdk, authSdk, firestoreSdk, messagingSdk } from "./firebase-sdk.js";
import { firebaseConfig, HOUSEHOLD_EMAIL, VAPID_KEY, PEOPLE } from "./config.js";
import { cleanName, slug, planAdd, pushEnabled, usesEmulators } from "./items.js";

const { initializeApp } = appSdk;
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword, onAuthStateChanged, signOut } = authSdk;
const {
  initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, runTransaction, setDoc, updateDoc, deleteDoc,
  serverTimestamp, writeBatch,
} = firestoreSdk;
const { getMessaging, getToken, onMessage, isSupported } = messagingSdk;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// Offline cache: you can still check things off in a shop with no signal; it syncs later.
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
// Local development: a "demo-" project id talks to `firebase emulators:start`.
if (usesEmulators(firebaseConfig.projectId)) {
  connectAuthEmulator(auth, `http://${location.hostname}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, location.hostname, 8080);
}
const itemsCol = collection(db, "items");

const $ = (id) => document.getElementById(id);
let me = localStorage.getItem("person") || "";
let started = false;

/* ---------- helpers ---------- */
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}
function when(ts) {
  if (!ts) return "";
  const d = ts.toDate();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString()
    ? time
    : d.toLocaleDateString([], { day: "numeric", month: "short" }) + ", " + time;
}
function show(which) {
  for (const id of ["login", "who", "app"]) $(id).hidden = id !== which;
}

/* ---------- auth flow ---------- */
onAuthStateChanged(auth, (user) => {
  if (!user) { started = false; show("login"); return; }
  if (!me) { buildWho(); show("who"); return; }
  startApp();
});

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginErr").textContent = "";
  try {
    await signInWithEmailAndPassword(auth, HOUSEHOLD_EMAIL, $("pass").value);
    $("pass").value = "";
  } catch (err) {
    $("loginErr").textContent =
      err.code === "auth/network-request-failed" ? "No connection. Try again." : "Wrong passcode.";
  }
});

function buildWho() {
  $("whoBtns").innerHTML = PEOPLE.map((p) => `<button data-p="${esc(p)}">${esc(p)}</button>`).join("");
}
$("whoBtns").addEventListener("click", (e) => {
  const p = e.target.closest("button")?.dataset.p;
  if (!p) return;
  me = p;
  localStorage.setItem("person", me);
  startApp();
});
$("meChip").addEventListener("click", async () => {
  if (confirm("Switch person? (Cancel keeps you as " + me + ")")) {
    localStorage.removeItem("person"); me = ""; buildWho(); show("who");
  } else if (confirm("Sign out of this phone instead?")) {
    await signOut(auth);
  }
});

/* ---------- main app ---------- */
function startApp() {
  show("app");
  $("meChip").textContent = "👤 " + me;
  if (started) return;
  started = true;
  listen();
  setupPush();
  handleTagTap();
}

let items = [];
function listen() {
  onSnapshot(itemsCol, { includeMetadataChanges: false }, (snap) => {
    items = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));
    render();
  });
}

function render() {
  const open = items.filter((i) => !i.checked).sort((a, b) => (a.addedAt?.seconds || 0) - (b.addedAt?.seconds || 0));
  const done = items.filter((i) => i.checked).sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));
  $("open").innerHTML = open.map((i) => row(i, false)).join("");
  $("done").innerHTML = done.map((i) => row(i, true)).join("");
  $("emptyMsg").hidden = open.length > 0;
  $("doneHead").hidden = $("clearDone").hidden = done.length === 0;
}

function row(i, isDone) {
  const id = esc(i.id);
  const count = Number(i.qty) || 1;
  const qty = isDone
    ? ""
    : `<div class="qty"><button data-act="dec" data-id="${id}" aria-label="less">−</button><span>${count}</span><button data-act="inc" data-id="${id}" aria-label="more">+</button></div>`;
  const meta = `${esc(i.lastBy || i.addedBy || "")} · ${when(i.updatedAt || i.addedAt)}`;
  return `<li class="${isDone ? "done" : ""}">
    <button class="tick" data-act="toggle" data-id="${id}" aria-label="check off">${isDone ? "✓" : ""}</button>
    <div class="body"><div class="name">${esc(i.name)}${isDone && count > 1 ? " ×" + count : ""}</div><div class="meta">${meta}</div></div>
    ${qty}
    <button class="del" data-act="del" data-id="${id}" aria-label="remove">✕</button>
  </li>`;
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const ref = doc(db, "items", b.dataset.id);
  const it = items.find((x) => x.id === b.dataset.id);
  if (!it) return;
  const stamp = { lastBy: me, updatedAt: serverTimestamp() };
  try {
    if (b.dataset.act === "toggle") await updateDoc(ref, { checked: !it.checked, ...stamp });
    else if (b.dataset.act === "inc") await updateDoc(ref, { qty: (it.qty || 1) + 1, ...stamp });
    else if (b.dataset.act === "dec") {
      if ((it.qty || 1) <= 1) await deleteDoc(ref);
      else await updateDoc(ref, { qty: it.qty - 1, ...stamp });
    } else if (b.dataset.act === "del") await deleteDoc(ref);
  } catch (err) { toast("Couldn't save, will retry when online"); }
});

$("clearDone").addEventListener("click", async () => {
  const done = items.filter((i) => i.checked);
  if (!done.length || !confirm(`Remove ${done.length} checked item(s)?`)) return;
  const batch = writeBatch(db);
  done.forEach((i) => batch.delete(doc(db, "items", i.id)));
  await batch.commit();
});

$("addForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("newItem").value;
  $("newItem").value = "";
  await addItem(name);
});

/* ---------- adding items (manual + NFC) ---------- */
// Tap on an existing unchecked item => qty + 1. Tap on a checked item => it's needed again (qty 1).
async function addItem(rawName) {
  const name = cleanName(rawName);
  if (!name) return;
  const ref = doc(db, "items", slug(name));
  try {
    const qty = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const plan = planAdd(snap.exists() ? snap.data() : null, name, me, serverTimestamp());
      tx[plan.type](ref, plan.data);
      return plan.qty;
    });
    toast(qty > 1 ? `${name} ×${qty}` : `Added ${name}`);
  } catch (err) {
    toast("No connection. Try again.");
  }
}

// NFC tags open  https://YOUR-APP/?add=Milk  — process it once, then clean the URL.
async function handleTagTap() {
  const params = new URLSearchParams(location.search);
  const name = params.get("add");
  if (!name) return;
  history.replaceState(null, "", location.pathname);
  // Guard against a double-read of the same tag within 4 seconds.
  const key = "lastTap:" + slug(name);
  const last = Number(localStorage.getItem(key) || 0);
  if (Date.now() - last < 4000) return;
  localStorage.setItem(key, String(Date.now()));
  await addItem(name);
}

/* ---------- push notifications ---------- */
async function setupPush() {
  if (!pushEnabled(VAPID_KEY)) return; // push is optional
  if (!(await isSupported().catch(() => false)) || !("Notification" in window)) return;
  if (Notification.permission === "granted") registerPush();
  else if (Notification.permission === "default") $("bell").hidden = false;
}
$("bell").addEventListener("click", async () => {
  const perm = await Notification.requestPermission();
  if (perm === "granted") { $("bell").hidden = true; registerPush(); toast("Notifications on"); }
  else toast("Notifications blocked in browser settings");
});
async function registerPush() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    if (token) await setDoc(doc(db, "devices", token), { person: me, updatedAt: serverTimestamp() });
    onMessage(messaging, (p) => { if (p.data?.title) toast(p.data.title); });
  } catch (err) { console.warn("push setup failed", err); }
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
