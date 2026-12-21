# Security

Restok is built for a household that trusts each other. Know what that means before you use it.

## The model

- **One shared account.** Everyone signs in with the same passcode. There are no per-person permissions: anyone with the passcode can read, change and delete everything. The name you pick is a label, not an identity.
- **Database rules** allow only the household email, and only `items` and `devices`. A stranger who creates another account in your project gets nothing. Still turn sign-up off.
- **The API key is public by design.** It identifies your project; it does not grant access. The rules and the passcode do.
- **The passcode is the lock.** Make it long. Firebase throttles repeated wrong attempts, but a short passcode is still guessable.

## Known limits

- A link like `/?add=Milk` adds the item on a signed-in phone without asking. That is the feature that makes tags work, so anyone who gets you to open such a link can add an item.
- A lost phone stays signed in until you change the passcode.
- Push tokens and names are stored in your database, visible to the household account.
- Firebase App Check is not set up.

## Change the passcode

In the console: **Authentication → Users**, delete the household user, then **Add user** with the same email and the new passcode. (The console's "Reset password" sends an email, which a placeholder address never receives.)

Phones are asked for the new passcode. An already open session can last up to an hour.

## Report a problem

Please use **Security → Report a vulnerability** on GitHub, not a public issue. This is a hobby project, so fixes are best-effort.
