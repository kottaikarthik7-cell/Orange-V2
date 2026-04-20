// Leaderboard: top people by activity participation (joined + hosted*2) with
// average star rating. Surfaces gamification without being aggressive.

import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { api } from "../api.js"
import Avatar from "../components/Avatar.jsx"
import { ArrowLeft, Trophy, Star } from "lucide-react"

export default function LeaderboardPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const nav = useNavigate()

  useEffect(() => {
    let dead = false
    ;(async () => {
      try {
        const { leaders } = await api.leaderboard()
        if (!dead) setRows(leaders || [])
      } catch {} finally { if (!dead) setLoading(false) }
    })()
    return () => { dead = true }
  }, [])

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-white border-b border-neutral-100 px-3 py-3 flex items-center gap-2 sticky top-0 z-10">
        <button onClick={() => nav(-1)} className="w-9 h-9 rounded-full hover:bg-neutral-100 grid place-items-center">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-orange-500" />
          <span className="font-semibold">Leaderboard</span>
        </div>
      </header>

      <div className="p-3 space-y-2">
        {loading && <div className="text-center text-sm text-neutral-400 py-8">Loading...</div>}
        {!loading && rows.length === 0 && (
          <div className="text-center py-16 text-sm text-neutral-500">
            <div className="text-4xl mb-2">🏆</div>No one on the board yet.
          </div>
        )}
        {!loading && rows.map(r => (
          <button
            key={r.id}
            onClick={() => nav(`/u/${r.id}`)}
            className="w-full text-left bg-white border border-neutral-200 hover:border-orange-300 rounded-2xl p-3 flex items-center gap-3 transition"
          >
            <div className={`w-9 h-9 rounded-xl grid place-items-center text-sm font-black shrink-0 ${
              r.rank === 1 ? "bg-yellow-100 text-yellow-700" :
              r.rank === 2 ? "bg-neutral-200 text-neutral-700" :
              r.rank === 3 ? "bg-amber-100 text-amber-700" :
                             "bg-orange-50 text-orange-600"
            }`}>
              {r.rank}
            </div>
            <Avatar user={{ name: r.name, avatarColor: r.avatarColor, avatarEmoji: r.avatarEmoji }} size={40} />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm truncate">{r.name}</div>
              <div className="text-xs text-neutral-500">@{r.handle}</div>
            </div>
            <div className="text-right text-xs text-neutral-600 shrink-0 space-y-0.5">
              <div><span className="font-bold text-orange-600">{r.score}</span> pts</div>
              {r.avgStars && (
                <div className="flex items-center justify-end gap-0.5">
                  <Star className="w-3 h-3 text-amber-500 fill-amber-500" />{r.avgStars}
                </div>
              )}
              <div className="text-[10px] text-neutral-400">{r.joined} joined · {r.hosted} hosted</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
