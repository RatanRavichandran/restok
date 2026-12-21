// Creates the household user in the local Auth emulator. The passcode is for the emulator only.
const url = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-restok";
const res = await fetch(url, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "household@example.com", password: "restok-demo" }),
});
const body = await res.json();
if (!res.ok && body.error?.message !== "EMAIL_EXISTS") throw new Error(body.error?.message);
console.log("Emulator user ready. Passcode: restok-demo");
