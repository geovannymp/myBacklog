# Backlog

A personal web tracker for games and books. Vue 3 with no build step, GitHub Pages for hosting, Firebase for sign-in and data.

## 1. Firebase (free, no credit card)

Menu names may vary slightly.

1. Go to https://console.firebase.google.com and create a project. You don't need Google Analytics. Stay on the **Spark** plan.
2. **Authentication**: click Get started, choose **Google** and enable it.
3. **Firestore Database**: click Create database, Standard edition, **production mode**. You can't change the location later.
4. In Firestore, open **Rules**, replace everything with the contents of `firestore.rules`, change `YOUR_EMAIL@gmail.com` to your email in lowercase, and click **Publish**.
5. **Project settings**, Your apps: add a **Web** app (`</>`) without Firebase Hosting. Copy the `firebaseConfig` values into `js/config.js`.

## 2. GitHub Pages

1. Create a **public** repository, for example `backlog`.
2. Upload the **contents** of this folder, so that `index.html` is at the root.
3. In **Settings > Pages**, choose Deploy from a branch, `main`, `/ (root)`.
4. In Firebase, **Authentication > Settings > Authorized domains**, add `YOUR_USER.github.io`, without `https://` or the repository name.
5. Open `https://YOUR_USER.github.io/backlog/` and sign in.

## 3. iPhone

In Safari: Share > Add to Home Screen. If Google sign-in fails from the icon, delete it and add it again with "Open as Web App" turned off.

## 4. RAWG key

The app asks for your key the first time you add a game. You can change it later in Account. Don't put it in any file in the repository.

## What is public and what is private

- Public: the code, the sign-in screen and `js/config.js`. The `firebaseConfig` values identify your project; they don't give access to your data. If GitHub warns you about a "Google API key", this is it.
- Private: your games, your books and your RAWG key. They live in Firestore, protected by the rules from step 1.4.

To check, sign in with a different Google account. It should say that the account does not have access.

## Run it on your computer

    python3 -m http.server 8000

Then open http://localhost:8000. Double-clicking `index.html` doesn't work, because browsers don't load modules that way.

## Files

| File | Purpose |
|---|---|
| `js/config.js` | Your settings, search fields and platforms |
| `js/datos.js` | Sign-in, Firestore and test mode |
| `js/buscador.js` | RAWG (games) and Open Library (books) |
| `js/consolas.js` | Color of each console family |
| `js/csv.js` | Excel import and export |
| `js/app.js` | Vue logic |
| `index.html`, `css/styles.css` | Interface |
| `vendor/` | Bundled Vue and Firebase; do not edit |
