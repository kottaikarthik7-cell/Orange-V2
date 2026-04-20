// Onboarding: 3-slide intro then interests picker. Shown to fresh signups.
// Writes the chosen interests to the user's profile via PATCH /auth/me.

import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { api } from "../api.js"
import { useAuth } from "../context/AuthContext.jsx"
import { ArrowRight, MapPin, Users, Sparkles, Check } from "lucide-react"

const SLIDES = [
  {
    icon: <Users className="w-16 h-16" />,
    title: "Find people near you",
    body: "Real humans, right now. See who is free and what they are up to within a few blocks of where you are.",
  },
  {
    icon: <MapPin className="w-16 h-16" />,
    title: "Join activities in one tap",
    body: "Football at 6, photo walk at 8, a quick coffee. Tap a pin on the map and you are in.",
  },
  {
    icon: <Sparkles className="w-16 h-16" />,
    title: "Meet, not scroll",
    body: "Orange is the app you open when you are free. Less feed, more life.",
  },
]

const INTERESTS = [
  "Sports", "Fitness", "Food", "Coffee", "Music",
  "Art", "Outdoors", "Hiking", "Yoga", "Gaming",
  "Books", "Movies", "Photography", "Tech", "Travel",
  "Dancing", "Cycling", "Running", "Pets", "Cooking",
]

export default function OnboardingPage() {
  const { user, patch } = useAuth()
  const [step, setStep] = useState(0)       // 0..2 slides, 3 interests
  const [picked, setPicked] = useState([])
  const [saving, setSaving] = useState(false)
  const nav = useNavigate()

  const next = () => (step < 3 ? setStep(step + 1) : finish())
  const skip = () => finish()
  const toggle = (k) => setPicked(p => p.includes(k) ? p.filter(x => x !== k) : [...p, k])

  const finish = async () => {
    setSaving(true)
    try {
      if (picked.length) await api.updateMe({ interests: picked })
      // Mark as "onboarded" client-side (server flag optional).
      localStorage.setItem("orange.onboarded", "1")
      nav("/home", { replace: true })
    } catch (e) {
      console.warn(e)
      nav("/home", { replace: true })
    } finally { setSaving(false) }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-500 to-orange-600 text-white flex flex-col">
      <header className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-white text-orange-500 rounded-xl grid place-items-center text-2xl font-black">🍊</div>
          <span className="font-bold">Orange</span>
        </div>
        {step < 3 && (
          <button onClick={skip} className="text-xs opacity-80 hover:opacity-100">Skip</button>
        )}
      </header>

      <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
        {step < 3 && (
          <>
            <div className="w-32 h-32 rounded-3xl bg-white/15 grid place-items-center backdrop-blur-sm">
              {SLIDES[step].icon}
            </div>
            <h1 className="mt-8 text-2xl font-black">{SLIDES[step].title}</h1>
            <p className="mt-3 text-sm opacity-90 max-w-sm">{SLIDES[step].body}</p>
          </>
        )}

        {step === 3 && (
          <div className="w-full max-w-md text-left">
            <h1 className="text-2xl font-black text-center">Pick a few interests</h1>
            <p className="text-sm opacity-90 text-center mt-1">We will use these to suggest activities you will love.</p>
            <div className="mt-6 bg-white text-neutral-900 rounded-2xl p-3 flex flex-wrap gap-2 max-h-80 overflow-y-auto">
              {INTERESTS.map(tag => {
                const on = picked.includes(tag)
                return (
                  <button
                    key={tag}
                    onClick={() => toggle(tag)}
                    className={`text-sm px-3 py-1.5 rounded-full border transition flex items-center gap-1 ${
                      on ? "bg-orange-500 border-orange-500 text-white" : "bg-white border-neutral-200 text-neutral-700"
                    }`}
                  >
                    {on && <Check className="w-3 h-3" />}{tag}
                  </button>
                )
              })}
            </div>
            <div className="text-center mt-3 text-xs opacity-80">{picked.length} selected</div>
          </div>
        )}
      </div>

      <div className="p-5 space-y-3">
        <div className="flex justify-center gap-2">
          {[0, 1, 2, 3].map(i => (
            <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-8 bg-white" : "w-2 bg-white/40"}`} />
          ))}
        </div>
        <button
          onClick={next}
          disabled={saving}
          className="w-full bg-white text-orange-600 rounded-xl py-3 font-bold flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {step < 3 ? <>Next <ArrowRight className="w-4 h-4" /></> : (saving ? "Saving…" : "Start using Orange")}
        </button>
      </div>
    </div>
  )
}
