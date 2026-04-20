// Additional routes for Phase-2 / Phase-3 features: available-now status,
// nearby-people discovery, ratings, reports.
// Adds its own tables on boot (idempotent), then exposes REST routes.
//
// Mounted in index.js as app.use("/f", featuresRoutes(io))

import { Router } from "express"
import { nanoid } from "nanoid"
import { db, stmts, publicUser } from "./db.js"
import { authRequired } from "./middleware/authRequired.js"

// ---- Schema additions (idempotent) ----------------------------------------
db.exec(`
  -- Extend users table with availability + location + points (added only if missing)
  CREATE TABLE IF NOT EXISTS user_status (
    user_id       TEXT PRIMARY KEY,
    available_now INTEGER DEFAULT 0,
    status_text   TEXT DEFAULT '',
    last_lat      REAL,
    last_lng      REAL,
    updated_at    INTEGER DEFAULT (unixepoch()),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS ratings (
    id         TEXT PRIMARY KEY,
    activity_id TEXT,
    rater_id   TEXT NOT NULL,
    ratee_id   TEXT NOT NULL,
    stars      INTEGER NOT NULL,     -- 1..5
    comment    TEXT DEFAULT '',
    created_at INTEGER DEFAULT (unixepoch()),
    FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE SET NULL,
    FOREIGN KEY (rater_id)    REFERENCES users(id)      ON DELETE CASCADE,
    FOREIGN KEY (ratee_id)    REFERENCES users(id)      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reports (
    id         TEXT PRIMARY KEY,
    reporter_id TEXT NOT NULL,
    target_kind TEXT NOT NULL,       -- "user" | "activity" | "message"
    target_id   TEXT NOT NULL,
    reason      TEXT NOT NULL,
    note        TEXT DEFAULT '',
    status      TEXT DEFAULT 'open', -- open | resolved | dismissed
    created_at  INTEGER DEFAULT (unixepoch()),
    FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS badges (
    user_id    TEXT NOT NULL,
    badge      TEXT NOT NULL,   -- e.g. "first_activity", "host_5", "rated_5"
    awarded_at INTEGER DEFAULT (unixepoch()),
    PRIMARY KEY (user_id, badge),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_ratings_ratee ON ratings(ratee_id);
  CREATE INDEX IF NOT EXISTS idx_user_status_available ON user_status(available_now);
`)

// Prepared statements
const s = {
  getStatus: db.prepare("SELECT * FROM user_status WHERE user_id = ?"),
  upsertStatus: db.prepare(`
    INSERT INTO user_status (user_id, available_now, status_text, last_lat, last_lng, updated_at)
    VALUES (@user_id, @available_now, @status_text, @last_lat, @last_lng, unixepoch())
    ON CONFLICT(user_id) DO UPDATE SET
      available_now = excluded.available_now,
      status_text   = excluded.status_text,
      last_lat      = COALESCE(excluded.last_lat,  user_status.last_lat),
      last_lng      = COALESCE(excluded.last_lng,  user_status.last_lng),
      updated_at    = unixepoch()
  `),
  listAvailable: db.prepare(`
    SELECT u.id, u.name, u.handle, u.avatar_color, u.avatar_emoji, u.bio, u.interests,
           us.status_text, us.last_lat, us.last_lng, us.updated_at
    FROM user_status us JOIN users u ON u.id = us.user_id
    WHERE us.available_now = 1 AND u.id != ?
    ORDER BY us.updated_at DESC LIMIT 100
  `),
  listNearbyUsers: db.prepare(`
    SELECT u.id, u.name, u.handle, u.avatar_color, u.avatar_emoji, u.bio, u.interests,
           us.status_text, us.last_lat, us.last_lng, us.available_now, us.updated_at
    FROM user_status us JOIN users u ON u.id = us.user_id
    WHERE u.id != ? AND us.last_lat IS NOT NULL AND us.last_lng IS NOT NULL
    ORDER BY us.updated_at DESC LIMIT 200
  `),
  listAllUsers: db.prepare(`
    SELECT u.id, u.name, u.handle, u.avatar_color, u.avatar_emoji, u.bio, u.interests,
           us.status_text, us.available_now, us.last_lat, us.last_lng, us.updated_at
    FROM users u LEFT JOIN user_status us ON us.user_id = u.id
    WHERE u.id != ?
    ORDER BY COALESCE(us.updated_at, 0) DESC LIMIT 200
  `),

  insertRating: db.prepare(`
    INSERT INTO ratings (id, activity_id, rater_id, ratee_id, stars, comment)
    VALUES (@id, @activity_id, @rater_id, @ratee_id, @stars, @comment)
  `),
  ratingsForUser: db.prepare(`
    SELECT r.*, rater.name AS rater_name, rater.avatar_color AS rater_color, rater.handle AS rater_handle
    FROM ratings r JOIN users rater ON rater.id = r.rater_id
    WHERE r.ratee_id = ? ORDER BY r.created_at DESC LIMIT 50
  `),
  avgRating: db.prepare(`
    SELECT AVG(stars) AS avg, COUNT(*) AS count FROM ratings WHERE ratee_id = ?
  `),

  insertReport: db.prepare(`
    INSERT INTO reports (id, reporter_id, target_kind, target_id, reason, note)
    VALUES (@id, @reporter_id, @target_kind, @target_id, @reason, @note)
  `),

  listBadges: db.prepare("SELECT badge, awarded_at FROM badges WHERE user_id = ?"),
  leaderboard: db.prepare(`
    SELECT u.id, u.name, u.handle, u.avatar_color, u.avatar_emoji,
           (SELECT COUNT(*) FROM activity_members m WHERE m.user_id = u.id) AS joined,
           (SELECT COUNT(*) FROM activities a WHERE a.host_id = u.id)      AS hosted,
           (SELECT ROUND(AVG(stars), 2) FROM ratings WHERE ratee_id = u.id) AS avg_stars,
           (SELECT COUNT(*) FROM ratings WHERE ratee_id = u.id)              AS rating_count
    FROM users u ORDER BY (joined + hosted * 2) DESC LIMIT 50
  `),
}

function shapePerson(row) {
  if (!row) return null
  let interests = []
  try { interests = JSON.parse(row.interests || "[]") } catch {}
  return {
    id: row.id,
    name: row.name,
    handle: row.handle,
    avatarColor: row.avatar_color,
    avatarEmoji: row.avatar_emoji,
    bio: row.bio || "",
    interests,
    status: row.status_text || "",
    available: !!row.available_now,
    lat: row.last_lat ?? null,
    lng: row.last_lng ?? null,
    updatedAt: row.updated_at || null,
  }
}

export default function featuresRoutes(io) {
  const router = Router()

  // GET /f/me/status — my current status
  router.get("/me/status", authRequired, (req, res) => {
    const st = s.getStatus.get(req.user.id) || { available_now: 0, status_text: "", last_lat: null, last_lng: null }
    res.json({
      available: !!st.available_now,
      status: st.status_text || "",
      lat: st.last_lat ?? null,
      lng: st.last_lng ?? null,
    })
  })

  // PUT /f/me/status { available?, status?, lat?, lng? }
  router.put("/me/status", authRequired, (req, res) => {
    const existing = s.getStatus.get(req.user.id) || {}
    const body = req.body || {}
    s.upsertStatus.run({
      user_id: req.user.id,
      available_now: body.available !== undefined ? (body.available ? 1 : 0) : (existing.available_now || 0),
      status_text: body.status !== undefined ? String(body.status).slice(0, 120) : (existing.status_text || ""),
      last_lat: body.lat !== undefined ? Number(body.lat) : null,
      last_lng: body.lng !== undefined ? Number(body.lng) : null,
    })
    // Broadcast so People page updates live.
    io.to("global").emit("user:status", {
      userId: req.user.id,
      available: body.available !== undefined ? !!body.available : undefined,
      status: body.status,
    })
    res.json({ ok: true })
  })

  // GET /f/people?tab=available|nearby|all[&lat=..&lng=..]
  router.get("/people", authRequired, (req, res) => {
    const tab = (req.query.tab || "all").toString()
    let rows = []
    if (tab === "available") {
      rows = s.listAvailable.all(req.user.id)
    } else if (tab === "nearby") {
      rows = s.listNearbyUsers.all(req.user.id)
    } else {
      rows = s.listAllUsers.all(req.user.id)
    }
    let people = rows.map(shapePerson)
    // Optional distance sort when lat/lng present
    const lat = parseFloat(req.query.lat), lng = parseFloat(req.query.lng)
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      people.forEach(p => { p.distanceKm = haversine(lat, lng, p.lat, p.lng) })
      people.sort((a, b) => (a.distanceKm ?? 9e9) - (b.distanceKm ?? 9e9))
    }
    res.json({ people })
  })

  // POST /f/ratings { activityId?, rateeId, stars, comment? }
  router.post("/ratings", authRequired, (req, res) => {
    const { activityId = null, rateeId, stars, comment = "" } = req.body || {}
    const n = Math.max(1, Math.min(5, Number(stars) || 0))
    if (!rateeId || !n) return res.status(400).json({ error: "invalid_input" })
    if (rateeId === req.user.id) return res.status(400).json({ error: "cannot_rate_self" })
    const id = "r_" + nanoid(10)
    s.insertRating.run({
      id, activity_id: activityId, rater_id: req.user.id,
      ratee_id: rateeId, stars: n, comment: String(comment).slice(0, 400),
    })
    res.json({ ok: true, id })
  })

  // GET /f/users/:id/ratings — list of ratings received + summary
  router.get("/users/:id/ratings", authRequired, (req, res) => {
    const rows = s.ratingsForUser.all(req.params.id)
    const summary = s.avgRating.get(req.params.id)
    res.json({
      average: summary?.avg ? Number(summary.avg).toFixed(2) : null,
      count: summary?.count || 0,
      ratings: rows.map(r => ({
        id: r.id,
        stars: r.stars,
        comment: r.comment,
        activityId: r.activity_id,
        createdAt: r.created_at,
        rater: {
          id: r.rater_id,
          name: r.rater_name,
          handle: r.rater_handle,
          avatarColor: r.rater_color,
        },
      })),
    })
  })

  // POST /f/reports { targetKind, targetId, reason, note? }
  router.post("/reports", authRequired, (req, res) => {
    const { targetKind, targetId, reason, note = "" } = req.body || {}
    if (!targetKind || !targetId || !reason) return res.status(400).json({ error: "invalid_input" })
    const id = "rep_" + nanoid(10)
    s.insertReport.run({
      id, reporter_id: req.user.id,
      target_kind: String(targetKind), target_id: String(targetId),
      reason: String(reason).slice(0, 120), note: String(note).slice(0, 400),
    })
    res.json({ ok: true, id })
  })

  // GET /f/leaderboard — top people by activity participation
  router.get("/leaderboard", authRequired, (_req, res) => {
    const rows = s.leaderboard.all()
    res.json({
      leaders: rows.map((r, i) => ({
        rank: i + 1,
        id: r.id,
        name: r.name,
        handle: r.handle,
        avatarColor: r.avatar_color,
        avatarEmoji: r.avatar_emoji,
        joined: r.joined,
        hosted: r.hosted,
        avgStars: r.avg_stars,
        ratingCount: r.rating_count,
        score: r.joined + r.hosted * 2,
      })),
    })
  })

  // GET /f/me/badges — badges for current user
  router.get("/me/badges", authRequired, (req, res) => {
    const rows = s.listBadges.all(req.user.id)
    res.json({ badges: rows })
  })

  return router
}

function haversine(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some(v => v == null || Number.isNaN(v))) return null
  const toRad = (v) => (v * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1)
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return +(2 * R * Math.asin(Math.sqrt(s))).toFixed(2)
}
