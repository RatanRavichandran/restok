// The one place the Firebase web SDK version is set.
const VERSION = "10.14.1";
const load = (name) => import(`https://www.gstatic.com/firebasejs/${VERSION}/firebase-${name}.js`);

export const [appSdk, authSdk, firestoreSdk, messagingSdk] =
  await Promise.all(["app", "auth", "firestore", "messaging"].map(load));
