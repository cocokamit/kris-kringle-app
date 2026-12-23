import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter, Link, RouterProvider } from 'react-router-dom'
import './index.css'
import { isConfigured } from './lib/api'
import { Shell } from './components/ui'
import Home from './pages/Home'
import Join from './pages/Join'
import Me from './pages/Me'
import Admin from './pages/Admin'
import Reveal from './pages/Reveal'
import Guide from './pages/Guide'
import Lost from './pages/Lost'

function NotFound() {
  return (
    <Shell>
      <h1 className="text-4xl font-extrabold">This page doesn’t exist</h1>
      <p className="mt-3 text-paper/80">Check the link you were sent, or start from the home page.</p>
      <Link to="/" className="btn btn-gold mt-6">Go to home page</Link>
    </Shell>
  )
}

function NotConfigured() {
  return (
    <Shell>
      <h1 className="text-4xl font-extrabold">Almost ready</h1>
      <p className="mt-3 text-paper/80">
        This site isn’t connected to its database yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then rebuild. The README has the steps.
      </p>
    </Shell>
  )
}

// Hash routes keep private tokens out of server logs and work on any static host.
const router = createHashRouter([
  { path: '/', element: <Home /> },
  { path: '/join/:eventId', element: <Join /> },
  { path: '/me/:token', element: <Me /> },
  { path: '/admin/:token', element: <Admin /> },
  { path: '/reveal/:eventId', element: <Reveal /> },
  { path: '/guide', element: <Guide /> },
  { path: '/lost/:eventId', element: <Lost /> },
  { path: '*', element: <NotFound /> },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isConfigured ? <RouterProvider router={router} /> : <NotConfigured />}</StrictMode>,
)
