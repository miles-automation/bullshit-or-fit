import React from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import { App } from './App'
import { ConceptLanding } from './ConceptLanding'
import { ExpDashboard } from './ExpDashboard'
import { LocalRadarView } from './LocalRadarView'
import { MarketFitView } from './MarketFitView'
import { TrendsDashboard } from './TrendsDashboard'
import { JobAnalyzer } from './JobAnalyzer'

function Root(): React.JSX.Element {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path === '/analyze') return <JobAnalyzer />
  if (path === '/you') return <MarketFitView />
  if (path === '/local') return <LocalRadarView />
  if (path === '/trends') return <TrendsDashboard />
  if (path === '/exp') return <ExpDashboard />
  if (path.startsWith('/c/')) return <ConceptLanding slug={path.slice(3)} />
  return <>
    <a className="brief-link" href="/analyze">Freelancing? Try the job analyzer →</a>
    <App />
  </>
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
)
