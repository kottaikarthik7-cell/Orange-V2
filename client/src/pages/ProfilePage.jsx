// The user's own profile. Allows editing bio/name/avatar, toggling the
// "Available Now" status, browsing community, notifications, discover,
// leaderboard, and more.

import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext.jsx"
import { api } from "../api.js"
import Avatar from "../components/Avatar.jsx"
import {
  Edit3, LogOut, Bell, Users as UsersIcon, Sparkles, MessageSquare,
  Trophy, Compass, Zap
} from "lucide-react"

export default function ProfilePage() {
  const { user, logout, patch } = useAuth()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user?.name || "")
  const [bio,  setBio]  = useState(user?.bio || "")
  const [saving, setSaving] = useState(false)
  const [available, setAvailable] = useState(false)
  const [statusText, setStatusText] = useState("")
  const [badges, setBadges] = useState([])
  const nav = useNavigate()

  // Load current availability + badges.
  useEffect(() => {
    let dead = false
    ;(async () => {
      try {
        const s = await api.myStatus()
        if (!dead && s) {
          setAvailable(!!s.available)
          setStatusText(s.status || "")
        }
      } catch {}
      try {
        const b = await api.myBadges()
        if (!dead) setBadges(b?.badges || [])
      } catch {}
    })()
    return () => { dead = true }
  }, [])

  const save = async () => {
    setSaving(true)
    try { await patch({ name, bio }); setEditing(false) }
    catch (e) { alert(e.message) } finally { setSaving(false) }
  }

  const toggleAvailable = async () => {
    const next = !available
    setAvailable(next)
    try { await api.updateStatus({ available: next, status: statusText }) }
    catch { setAvailable(!next) }
  }

  const saveStatus = async (text) => {
    setStatusText(text)
    try { await api.updateStatus({ available, status: text }) } catch {}
  }

  if (!user) return null

  return (
    <div>
      <div className="bg-gradient-to-b from-orange-500 to-orange-400 pt-8 pb-16 px-4 text-white">
        <div className="flex items-center gap-4">
          <Avatar user={user} size={72} className="ring-4 ring-white" />
          <div className="flex-1 min-w-0">
            {editing ? (
              <input value={name} onChange={e => setName(e.target.value)}
                     className="w-full bg-white/20 border border-white/40 rounded-lg px-2 py-1 text-white placeholder-white/60 text-lg font-bold" />
            ) : (
              <div className="text-xl font-bold truncate">{user.name}</div>
            )}
            <div className="text-sm opacity-80">@{user.handle}</div>
          </div>
          <button onClick={() => editing ? save() : setEditing(true)}
                  disabled={saving}
                  className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1">
            {editing ? (saving ? "..." : "Save") : (<><Edit3 className="w-3 h-3" /> Edit</>)}
          </button>
        </div>

        {editing ? (
          <textarea value={bio} onChange={e => setBio(e.target.value)} rows={2}
                    className="mt-4 w-full bg-white/15 border border-white/30 rounded-lg p-2 text-sm placeholder-white/60" />
        ) : (
          <p className="mt-4 text-sm opacity-95">
            {user.bio || "No bio yet - tap edit to add one."}
          </p>
        )}
      </div>

      {/* Available-now toggle card */}
      <div className="-mt-8 px-4">
        <div className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-xl grid place-items-center ${available ? "bg-emerald-100 text-emerald-600" : "bg-neutral-100 text-neutral-400"}`}>
                <Zap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm">Available now</div>
                <div className="text-xs text-neutral-500">
                  {available ? "You're visible to nearby people" : "Flip on to appear in People"}
                </div>
              </div>
            </div>
            <button
              onClick={toggleAvailable}
              className={`w-12 h-7 rounded-full relative transition ${available ? "bg-emerald-500" : "bg-neutral-300"}`}
              aria-label="Toggle available"
            >
              <span className={`absolute top-0.5 ${available ? "left-6" : "left-0.5"} w-6 h-6 bg-white rounded-full shadow transition-all`} />
            </button>
          </div>
          {available && (
            <input
              value={statusText}
              onChange={(e) => saveStatus(e.target.value)}
              placeholder="What are you up to? (e.g. coffee at 4?)"
              className="mt-3 w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200"
              maxLength={80}
            />
          )}
        </div>
      </div>

      {/* Badges strip */}
      {badges.length > 0 && (
        <div className="px-4 mt-3">
          <div className="bg-white border border-neutral-200 rounded-2xl p-3">
            <div className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Badges</div>
            <div className="flex gap-2 overflow-x-auto">
              {badges.map((b, i) => (
                <div key={i} className="shrink-0 bg-orange-50 text-orange-700 border border-orange-200 rounded-full px-3 py-1 text-xs font-semibold flex items-center gap-1">
                  <span>{b.emoji || "🏅"}</span>{b.label || b.id}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="px-4 mt-3 space-y-3">
        <Row onClick={() => nav("/discover")}     icon={<Compass className="w-4 h-4" />}       label="Discover"           sub="Categories & trending" />
        <Row onClick={() => nav("/people")}       icon={<UsersIcon className="w-4 h-4" />}     label="People"             sub="Available now & nearby" />
        <Row onClick={() => nav("/leaderboard")}  icon={<Trophy className="w-4 h-4" />}        label="Leaderboard"        sub="Top hosts this week" />
        <Row onClick={() => nav("/ai")}           icon={<Sparkles className="w-4 h-4" />}      label="Orange Assistant"   sub="Ask AI what to do tonight" />
        <Row onClick={() => nav("/feed")}         icon={<MessageSquare className="w-4 h-4" />} label="Community feed"     sub="See recent posts" />
        <Row onClick={() => nav("/notifs")}       icon={<Bell className="w-4 h-4" />}          label="Notifications"      sub="Activity & mentions" />
        <Row onClick={() => nav("/home")}         icon={<UsersIcon className="w-4 h-4" />}     label="Upcoming activities" sub="Things you're going to" />
        <Row onClick={() => nav("/map")}          icon={<Sparkles className="w-4 h-4" />}      label="Nearby on map"       sub="What's happening around you" />
      </div>

      <div className="px-4 mt-4 pb-8">
        <button onClick={() => { if (confirm("Log out?")) logout() }}
                className="w-full bg-white border border-neutral-200 hover:border-red-300 text-red-600 rounded-xl py-3 font-semibold flex items-center justify-center gap-2">
          <LogOut className="w-4 h-4" /> Log out
        </button>
      </div>
    </div>
  )
}

function Row({ icon, label, sub, onClick }) {
  return (
    <button onClick={onClick}
            className="w-full bg-white border border-neutral-200 hover:border-orange-300 rounded-2xl p-4 flex items-center gap-3 text-left transition">
      <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 grid place-items-center">{icon}</div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold">{label}</div>
        <div className="text-xs text-neutral-500">{sub}</div>
      </div>
      <div className="text-neutral-300">›</div>
    </button>
  )
}
