// Discover: dedicated category grid with live counts. Tapping a category
// filters Home to just that category. Also surfaces trending activities.

import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { api } from "../api.js"
import { ArrowLeft, Search, Users, MapPin, Clock } from "lucide-react"

const CATS = [
  { id: "sports",   label: "Sports",    emoji: "⚽", color: "#3b82f6" },
  { id: "fitness",  label: "Fitness",   emoji: "🧘", color: "#10b981" },
  { id: "food",     label: "Food",      emoji: "🍕", color: "#f59e0b" },
  { id: "social",   label: "Social",    emoji: "☕", color: "#f97316" },
  { id: "arts",     label: "Arts",      emoji: "🎨", color: "#a855f7" },
  { id: "outdoors", label: "Outdoors",  emoji: "🥾", color: "#84cc16" },
  { id: "music",    label: "Music",     emoji: "🎵", color: "#ec4899" },
  { id: "movies",   label: "Movies",    emoji: "🎬", color: "#6366f1" },
  { id: "gaming",   label: "Gaming",    emoji: "🎮", color: "#14b8a6" },
  { id: "study",    label: "Study",     emoji: "📚", color: "#0ea5e9" },
]

export default function DiscoverPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState("")
  const nav = useNavigate()

  useEffect(() => {
    let dead = false
    async function go() {
      try {
        const { activities } = await api.listActivities()
        if (!dead) setItems(activities || [])
      } catch {} finally { if (!dead) setLoading(false) }
    }
    go()
    return () => { dead = true }
  }, [])

  const counts = useMemo(() => {
    const m = {}
    items.forEach(a => { m[a.category] = (m[a.category] || 0) + 1 })
    return m
  }, [items])

  const trending = useMemo(() => {
    return [...items].sort((a, b) => (b.memberCount || 0) - (a.memberCount || 0)).slice(0, 6)
  }, [items])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return null
    return items.filter(a =>
      a.title.toLowerCase().includes(q) ||
      a.location?.toLowerCase().includes(q) ||
      a.description?.toLowerCase().includes(q) ||
      a.category?.toLowerCase().includes(q)
    )
  }, [query, items])

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-white border-b border-neutral-100 px-3 py-3 flex items-center gap-2 sticky top-0 z-10">
        <button onClick={() => nav(-1)} className="w-9 h-9 rounded-full hover:bg-neutral-100 grid place-items-center">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-neutral-400 absolute top-2.5 left-3" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search activities, places, categories..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-100 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-orange-200"
          />
        </div>
      </header>

      {!filtered && (
        <>
          <section className="p-4">
            <h2 className="font-bold text-base mb-3">Categories</h2>
            <div className="grid grid-cols-2 gap-3">
              {CATS.map(c => (
                <button
                  key={c.id}
                  onClick={() => nav(`/home?cat=${c.id}`)}
                  className="bg-white border border-neutral-200 hover:border-orange-300 rounded-2xl p-4 text-left transition"
                >
                  <div
                    className="w-11 h-11 rounded-xl grid place-items-center text-2xl mb-2"
                    style={{ background: c.color + "22", color: c.color }}
                  >
                    {c.emoji}
                  </div>
                  <div className="font-semibold text-sm">{c.label}</div>
                  <div className="text-xs text-neutral-500">{counts[c.id] || 0} happening</div>
                </button>
              ))}
            </div>
          </section>

          <section className="p-4 pt-0">
            <h2 className="font-bold text-base mb-3">Trending now</h2>
            {loading && <div className="text-sm text-neutral-500">Loading...</div>}
            {!loading && trending.length === 0 && (
              <div className="text-sm text-neutral-500">Nothing trending yet. Be the first to post!</div>
            )}
            <div className="space-y-2">
              {trending.map(a => <ActivityRow key={a.id} a={a} onClick={() => nav(`/a/${a.id}`)} />)}
            </div>
          </section>
        </>
      )}

      {filtered && (
        <section className="p-4">
          <h2 className="font-bold text-base mb-3">{filtered.length} result{filtered.length === 1 ? "" : "s"}</h2>
          {filtered.length === 0 && (
            <div className="text-center py-16 text-sm text-neutral-500">
              <div className="text-4xl mb-2">🔍</div>Nothing matches "{query}".
            </div>
          )}
          <div className="space-y-2">
            {filtered.map(a => <ActivityRow key={a.id} a={a} onClick={() => nav(`/a/${a.id}`)} />)}
          </div>
        </section>
      )}
    </div>
  )
}

function ActivityRow({ a, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left bg-white border border-neutral-200 hover:border-orange-300 rounded-2xl p-3 flex items-start gap-3 transition"
    >
      <div
        className="w-11 h-11 rounded-2xl grid place-items-center text-xl shrink-0"
        style={{ background: (a.color || "#f97316") + "22", color: a.color || "#f97316" }}
      >
        {a.emoji}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-sm truncate">{a.title}</div>
        <div className="text-xs text-neutral-500 truncate flex items-center gap-1">
          <MapPin className="w-3 h-3" />{a.location}
        </div>
        <div className="text-xs text-neutral-500 mt-0.5 flex items-center gap-3">
          <span className="flex items-center gap-1"><Users className="w-3 h-3" />{a.memberCount || 1}</span>
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{rel(a.startAt)}</span>
        </div>
      </div>
    </button>
  )
}

function rel(unix) {
  if (!unix) return "-"
  const d = unix - Math.floor(Date.now() / 1000)
  if (d < 0) return "live"
  const h = Math.round(d / 3600)
  if (h < 1) return `in ${Math.max(1, Math.round(d / 60))}m`
  if (h < 24) return `in ${h}h`
  return `in ${Math.round(h / 24)}d`
}
