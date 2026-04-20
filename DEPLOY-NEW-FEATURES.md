# Orange — Deploy the new features

This is the shortest possible path from "local changes" to "live on Render".

---

## 1. Files you need to push to GitHub

### NEW files (upload these via GitHub → Add file → Upload files)
- `server/src/features.js`
- `client/src/pages/OnboardingPage.jsx`
- `client/src/pages/DiscoverPage.jsx`
- `client/src/pages/PeoplePage.jsx`
- `client/src/pages/LeaderboardPage.jsx`

### UPDATED files (replace the existing file in GitHub)
- `server/src/index.js`           (mounts `/f` routes + CORS fix)
- `client/src/api.js`              (new API methods + URL normalization)
- `client/src/socket.js`           (URL normalization)
- `client/src/context/AuthContext.jsx`
- `client/src/App.jsx`             (routes for new pages)
- `client/src/pages/HomePage.jsx`  (10 categories + `?cat=` deep link)
- `client/src/pages/MapPage.jsx`   (Discover / People / AI pills)
- `client/src/pages/ProfilePage.jsx` (Available-Now toggle + Leaderboard link)

GitHub has an "Upload files" button in each folder — that avoids the paste/Unicode bugs you hit earlier.

---

## 2. Render dashboard env vars (CRITICAL — login won't work without these)

Go to https://dashboard.render.com → open each service and set:

**`orange-server`** → Environment:
- `CLIENT_ORIGIN` = `https://orange-client-cohq.onrender.com`
  (comma-separated if you have more than one client origin)

**`orange-client`** → Environment:
- `VITE_API_URL` = `https://orange-server.onrender.com`
- `VITE_SOCKET_URL` = `https://orange-server.onrender.com`

Save → Manual Deploy → Clear build cache & deploy (client must rebuild so Vite bakes the new URLs in).

---

## 3. What you get after deploy

| Feature | URL | What it does |
|---|---|---|
| Onboarding | `/onboarding` | 3 intro slides + 20 interest chips |
| Discover   | `/discover`   | Category grid with live counts + trending |
| People     | `/people`     | Available-now / Nearby / All tabs, live status |
| Leaderboard| `/leaderboard`| Top users by joined + hosted*2, avg stars |
| Available toggle | Profile page | Flip switch → you appear in People |
| Ratings / Reports | hooks in DM & Activity pages | `POST /f/ratings`, `POST /f/reports` |
| Badges     | Profile page | Shown when backend awards them |

All of these talk to the server in real time over Socket.IO — toggling your "Available" status instantly updates everyone else's People page via `user:status` events.

---

## 4. Quick smoke test after deploy

1. Open `https://orange-client-cohq.onrender.com` — landing page loads
2. Sign up / log in — no "Failed to fetch" error
3. Profile → toggle "Available now" — switch goes green
4. Open People page in a second browser / incognito — you appear under "Available now" without refresh
5. Discover → pick any category — Home filters to that category
6. Leaderboard — at least one row showing your account

If step 2 still fails: the env vars in step 2 aren't saved yet, or the client hasn't been redeployed after setting them.
