// People: nearby / available-now / suggested. Lets you follow, DM, or rate.
// Live-updates on "user:status" socket events.

import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { api } from "../api.js"
import { useAuth } from "../context/AuthContext.jsx"
import Avatar from "../components/Avatar.jsx"
import { ArrowLeft, Search, MessageCircle, UserPlus } from "lucide-react"

const TABS = [
  { id: "available", label: "Available now" },
  { id: "nearby",    label: "Nearby" },
  { id: "all",       label: "All" },
]

export default function PeoplePage() {
  const { user, socket } = useAuth()
  const [tab, setTab]       = useState("available")
  const [items, setItems]   = useState([])
  const [query, setQuery]   = useState("")
  const [loading, setLoad]  = useState(true)
  const [coords, setCoords] = useState(null)
  const nav = useNavigate()

  // Ask for coords once so backend can rank by distance.
  useEffect(() => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
      { enableHighAccuracy: false, maximumAge: 60000, timeout: 8000 }
    )
  }, [])

  const load = async () => {
    setLoad(true)
    try {
      const { people } = await api.listPeople(tab, coords || {})
      setItems(people || [])
    } catch (e) {
      console.warn(e)
    } finally { setLoad(false) }
  }
  useEffect(() => { load() /* eslint-disable-next-line */ }, [tab, coords])

  // Live: update availability when others toggle.
  useEffect(() => {
    if (!socket) return
    const onStatus = (e) => {
      setItems(prev => prev.map(p =>
        p.id === e.userId
          ? { ...p, available: e.available ?? p.available, status: e.status ?? p.status }
          : p
      ))
    }
    socket.on("user:status", onStatus)
    return () => socket.off("user:status", onStatus)
  }, [socket])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.handle.toLowerCase().includes(q) ||
      (p.bio || "").toLowerCase().includes(q)
    )
  }, [items, query])

  const follow = async (id, e) => {
    e.stopPropagation()
    try { await api.follow(id) } catch {}
  }
  const dm = (id, e) => { e.stopPropagation(); nav(`/dm/${id}`) }

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-white border-b border-neutral-100 px-3 py-3 sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <button onClick={() => nav(-1)} className="w-9 h-9 rounded-full hover:bg-neutral-100 grid place-items-center">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-neutral-400 absolute top-2.5 left-3" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search people..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-100 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-orange-200"
            />
          </div>
        </div>
        <div className="flex gap-1 bg-neutral-100 rounded-xl p-1 mt-2">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === t.id ? "bg-white text-orange-600 shadow" : "text-neutral-500"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <div className="p-3 space-y-2">
        {loading && <div className="text-center text-sm text-neutral-400 py-8">Loading...</div>}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-16 text-sm text-neutral-500">
            <div className="text-4xl mb-2">👥</div>
            {tab === "available"
              ? "Nobody is available right now. Flip your status on to show up here!"
              : "No matching people."}
          </div>
        )}
        {!loading && filtered.map(p => (
          <button
            key={p.id}
            onClick={() => nav(`/u/${p.id}`)}
            className="w-full text-left bg-white border border-neutral-200 hover:border-orange-300 rounded-2xl p-3 flex items-center gap-3 transition"
          >
            <div className="relative shrink-0">
              <Avatar user={{ name: p.name, avatarColor: p.avatarColor, avatarEmoji: p.avatarEmoji }} size={44} />
              {p.available && (
                <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="font-semibold text-sm truncate">{p.name}</div>
                {p.available && (
                  <span className="text-[10px] bg-emerald-100 text-emerald-700 font-bold uppercase tracking-wide px-1.5 py-0.5 rounded">
                    Available
                  </span>
                )}
              </div>
              <div className="text-xs text-neutral-500 truncate">
                @{p.handle}{p.status ? ` · ${p.status}` : (p.bio ? ` · ${p.bio}` : "")}
              </div>
              <div className="text-[11px] text-neutral-400 mt-0.5">
                {p.distanceKm != null && <>{p.distanceKm < 1 ? `${Math.round(p.distanceKm * 1000)} m` : `${p.distanceKm} km`} away · </>}
                {p.interests?.slice(0, 3).join(" · ")}
              </div>
            </div>
            <div className="flex gap-1 shrink-0">
              <button onClick={(e) => dm(p.id, e)}     title="Message"
                      className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-orange-100 text-neutral-600 hover:text-orange-600 grid place-items-center">
                <MessageCircle className="w-4 h-4" />
              </button>
              <button onClick={(e) => follow(p.id, e)} title="Follow"
                      className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-orange-100 text-neutral-600 hover:text-orange-600 grid place-items-center">
                <UserPlus className="w-4 h-4" />
              </button>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
