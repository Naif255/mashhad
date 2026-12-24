import { useEffect, useState } from 'react'
import { call } from './api.js'
import { allLessons, useStore } from './store.js'
import Home from './Home.jsx'
import Live from './Live.jsx'
import Session from './Session.jsx'
import Settings from './Settings.jsx'

export default function App() {
  const s = useStore()
  const [status, setStatus] = useState({})
  const [view, setView] = useState({ name: 'home' })

  useEffect(() => void call('status').then(setStatus, () => setStatus({})), [s.pass])
  useEffect(() => void window.scrollTo(0, 0), [view])

  const ai = { gemini: !!(status.ok && status.gemini), voice: !!(status.ok && (status.gemini || status.azure)) }
  const home = () => setView({ name: 'home' })

  if (view.name === 'lesson') {
    const lesson = allLessons(s).find((l) => l.id === view.id)
    if (ai.gemini && !view.steps) return <Live key={lesson.id} lesson={lesson} onSteps={() => setView({ ...view, steps: true })} onExit={home} />
    return <Session lesson={lesson} color={lesson.color} ai={ai} onExit={home} />
  }
  if (view.name === 'review') return <Session items={view.items} color={view.items[0].lesson.color} ai={ai} onExit={home} />
  if (view.name === 'settings') return <Settings status={status} onBack={home} />
  return (
    <Home
      ai={ai}
      onOpen={(l) => setView({ name: 'lesson', id: l.id })}
      onReview={(items) => setView({ name: 'review', items })}
      onSettings={() => setView({ name: 'settings' })}
    />
  )
}
