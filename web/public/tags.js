// Tag programmer: builds the link for a product and writes it to an NFC tag using Web NFC (Chrome on Android).
const $ = (id) => document.getElementById(id);
const SUGGESTIONS = ["Milk", "Eggs", "Bread", "Butter", "Coffee", "Onions", "Tomatoes", "Potatoes", "Rice", "Bananas"];

let ctl = null; // AbortController for the current NFC operation

function linkFor(name) {
  return `${location.origin}/?add=${encodeURIComponent(name.trim())}`;
}
function setStatus(msg, cls = "") { const s = $("status"); s.textContent = msg; s.className = "status " + cls; }
function refresh() {
  const n = $("name").value.trim();
  $("url").textContent = n ? linkFor(n) : "Type a product name above";
}
function busy(on) {
  $("write").disabled = $("read").disabled = on;
  $("cancel").hidden = !on;
}

$("suggest").innerHTML = SUGGESTIONS.map((s) => `<button class="chip" data-s="${s}">${s}</button>`).join("");
$("suggest").addEventListener("click", (e) => {
  const s = e.target.dataset.s;
  if (s) { $("name").value = s; refresh(); }
});
$("name").addEventListener("input", refresh);
refresh();

if (!("NDEFReader" in window)) $("noNfc").hidden = false;

$("copy").addEventListener("click", async () => {
  const n = $("name").value.trim();
  if (!n) return setStatus("Type a product name first.", "bad");
  await navigator.clipboard.writeText(linkFor(n));
  setStatus("Link copied.", "ok");
});

$("cancel").addEventListener("click", () => ctl && ctl.abort());

$("write").addEventListener("click", async () => {
  const n = $("name").value.trim();
  if (!n) return setStatus("Type a product name first.", "bad");
  if (!("NDEFReader" in window)) return setStatus("Web NFC not supported in this browser.", "bad");
  ctl = new AbortController();
  busy(true);
  setStatus(`Hold the phone against the tag for "${n}"…`);
  try {
    const ndef = new NDEFReader();
    await ndef.write({ records: [{ recordType: "url", data: linkFor(n) }] }, { overwrite: true, signal: ctl.signal });
    setStatus(`✓ Written: ${n}. Label this tag "${n}" now.`, "ok");
    navigator.vibrate && navigator.vibrate(150);
  } catch (err) {
    setStatus(err.name === "AbortError" ? "Cancelled." : `Failed: ${err.message}`, "bad");
  } finally { busy(false); }
});

$("read").addEventListener("click", async () => {
  if (!("NDEFReader" in window)) return setStatus("Web NFC not supported in this browser.", "bad");
  ctl = new AbortController();
  busy(true);
  setStatus("Hold the phone against a tag to read it…");
  try {
    const ndef = new NDEFReader();
    await ndef.scan({ signal: ctl.signal });
    ndef.addEventListener("reading", ({ message }) => {
      const dec = new TextDecoder();
      const rec = message.records.find((r) => r.recordType === "url" || r.recordType === "text");
      const val = rec ? dec.decode(rec.data) : "(empty tag)";
      let label = val;
      try { label = new URL(val).searchParams.get("add") || val; } catch (_) {}
      setStatus(`Tag says: "${label}"  —  ${val}`, "ok");
      ctl.abort();
      busy(false);
    }, { once: true });
    ndef.addEventListener("readingerror", () => setStatus("Couldn't read that tag. Try again.", "bad"));
  } catch (err) {
    setStatus(err.name === "AbortError" ? "Cancelled." : `Failed: ${err.message}`, "bad");
    busy(false);
  }
});
