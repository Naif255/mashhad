import { useEffect, useState } from 'react'
import { call } from './api.js'
import { useStore } from './store.js'
import Home from './Home.jsx'
import Session from './Session.jsx'
import Settings from './Settings.jsx'

export default function App() {
  const { pass } = useStore()
  const [status, setStatus] = useState({})
  const [view, setView] = useState({ name: 'home' })

  const refresh = () => call('status').then(setStatus, () => setStatus({}))
  useEffect(() => void refresh(), [pass])
  useEffect(() => void window.scrollTo(0, 0), [view])

  const ai = { gemini: !!(status.ok && status.gemini), voice: !!(status.ok && (status.gemini || status.azure)) }
  const home = () => setView({ name: 'home' })

  if (view.name === 'session') return <Session key={view.lesson.id} lessonId={view.lesson.id} ai={ai} onExit={home} />
  if (view.name === 'settings') return <Settings status={status} onBack={home} />
  return (
    <Home
      ai={ai}
      onStart={(lesson) => setView({ name: 'session', lesson })}
      onSettings={() => setView({ name: 'settings' })}
    />
  )
}
