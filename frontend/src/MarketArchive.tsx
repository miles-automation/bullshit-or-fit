import { useEffect, useState, type JSX } from 'react'
import type { SkillsResponse, SkillCompResponse, TrendResponse, WagesResponse, CompaniesResponse } from './api'
import './marketArchive.css'

type Metro = { metro: string; n_roles: number; by_source: { ats: number; usajobs: number } }
export type Snapshot = {
  asOf: string
  trend: TrendResponse
  skills: SkillsResponse
  'skills/comp': SkillCompResponse
  local: { metros: Metro[] }
  companies: CompaniesResponse
  wages: Record<string, WagesResponse>
}

const labels = { '/analyze': 'Job analyzer', '/trends': 'Trends', '/you': 'Your skills', '/local': 'Local' }
export type Page = keyof typeof labels

export function Navigation({ page, hasAnalyzer }: { page: Page; hasAnalyzer: boolean }): JSX.Element {
  return <nav className="market-nav" aria-label="Tools">
    {Object.entries(labels).filter(([url]) => hasAnalyzer || url !== '/analyze').map(([url, name]) =>
      <a key={url} href={url} aria-current={page === url ? 'page' : undefined}>{name}</a>)}
  </nav>
}

const count = (n: number): string => n.toLocaleString('en-US')
const sourceNames: Record<string, string> = {
  ats: 'Company boards', hn: 'Hacker News', usajobs: 'USAJOBS', remote_board: 'Remote boards',
}
const display = (term: string): string => ({
  python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript', cpp: 'C++', openai: 'OpenAI',
  nextjs: 'Next.js', llm: 'LLM', mcp: 'MCP', gcp: 'GCP', aws: 'AWS', fastapi: 'FastAPI', rag: 'RAG',
} as Record<string, string>)[term] ?? term.slice(0, 1).toUpperCase() + term.slice(1)

function Trends({ data }: { data: Snapshot }): JSX.Element {
  const [term, select] = useState('python')
  const series = data.trend.series.find(s => s.keyword === term) ?? data.trend.series[0]
  const months = data.trend.months.map((month, i) => ({ month, share: series.shares[i] }))
    .filter(m => m.month < data.asOf.slice(0, 7)).slice(-12)
  const peak = Math.max(1, ...months.map(m => m.share ?? 0))
  return <>
    <h1>What’s in demand?</h1>
    <p>Explore the share of Hacker News hiring posts that mentioned a skill. The chart skips the partial month.</p>
    <div className="market-grid">
      <section>
        <label>Keyword
          <select value={series.keyword} onChange={e => select(e.target.value)}>
            {data.trend.series.map(s => <option key={s.keyword} value={s.keyword}>{display(s.keyword)}</option>)}
          </select>
        </label>
        <h2>Share of hiring posts</h2>
        {months.map(({ month, share }) => <div className="market-bar" key={month}>
          <time>{month}</time>
          <svg viewBox="0 0 100 5" preserveAspectRatio="none" aria-hidden="true">
            <rect width={(share ?? 0) * 100 / peak} height="5" rx="1"/>
          </svg>
          <b>{share == null ? '—' : share + '%'}</b>
        </div>)}
      </section>
      <section>
        <h2>Company job boards</h2>
        <p>Selected employers and listings marked open on the snapshot date. Check with the company for current openings.</p>
        {data.companies.top.slice(0, 10).map(c => <div className="market-line" key={c.company_token}>
          <span>{c.company_name}</span><b>{count(c.open_roles)}</b>
        </div>)}
      </section>
    </div>
  </>
}

function Skills({ data }: { data: Snapshot }): JSX.Element {
  const [selected, setSelected] = useState(['python'])
  const board = data.skills
  const chosen = board.skills.filter(s => selected.includes(s.keyword))
  function toggle(term: string): void {
    setSelected(prev => prev.includes(term) ? prev.filter(t => t !== term) : [...prev, term])
  }
  return <>
    <h1>How do your skills compare?</h1>
    <p>Choose terms to compare across {count(board.total_roles)} listings from company, remote and federal boards. Your selections stay in this browser.</p>
    <section className="market-picks" aria-label="Skills">
      {board.skills.map(s => <button key={s.keyword} aria-pressed={selected.includes(s.keyword)}
        onClick={() => toggle(s.keyword)}>{display(s.keyword)}</button>)}
    </section>
    {!chosen.length && <p role="status">Select a skill to see demand and reported pay.</p>}
    <div className="market-grid">
      {chosen.map(s => {
        const pay = data['skills/comp'].skills.find(row => row.keyword === s.keyword)
        return <section key={s.keyword}>
          <h2>{display(s.keyword)}</h2>
          <strong>{s.share}%</strong>
          <p>{count(s.roles_matched)} listings mentioned this term. A single listing can mention multiple skills.</p>
          <h3>Median advertised pay in USD</h3>
          {pay ? Object.entries(pay.by_source).map(([key, band]) =>
            <div className="market-line" key={key}>
              <span>{sourceNames[key]} · {count(band.n_with_comp)} samples</span><b>${count(band.median_usd)}</b>
            </div>) : <p>Too few disclosed salaries.</p>}
          <p>Based on salary range midpoints where available. Hacker News is a separate sample.</p>
        </section>
      })}
    </div>
  </>
}

function Local({ data }: { data: Snapshot }): JSX.Element {
  const [area, setArea] = useState('US')
  const wages = data.wages[area]
  const [search, setSearch] = useState('')
  const metros = data.local.metros.filter(m => m.metro.toLowerCase().includes(search.trim().toLowerCase()))
  return <>
    <h1>Compare local markets</h1>
    <p>Look up listings in a metro area, then compare annual software developer wages by state.</p>
    <div className="market-grid">
      <section>
        <label>Find a metro area
          <input type="search" placeholder="Search by city" value={search} onChange={e => setSearch(e.target.value)}/>
        </label>
        <h2>Listings by metro</h2>
        <p>Company boards and USAJOBS. Only listings matched to tracked metro areas are counted.</p>
        {!metros.length && <p role="status">No tracked city matches that search.</p>}
        {metros.map(row => <div className="market-line" key={row.metro}>
          <span>{row.metro}</span><b>{count(row.n_roles)}</b>
        </div>)}
      </section>
      <section>
        <label>Wage area
          <select value={area} onChange={e => setArea(e.target.value)}>
            <option value="US">United States</option>
            {data.wages.US.areas.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}
          </select>
        </label>
        <h2>Software developers</h2>
        {wages?.area ? <>
          <strong>${count(wages.area.median_usd)}</strong>
          <p>Median annual wage in {wages.area.area_name}</p>
          <div className="market-line"><span>25th percentile</span><b>${count(wages.area.p25_usd)}</b></div>
          <div className="market-line"><span>75th percentile</span><b>${count(wages.area.p75_usd)}</b></div>
        </> : <p>No wage report available for this area.</p>}
        <p>The U.S. Bureau of Labor Statistics provides these wage estimates via O*NET. Survey dates can predate the listing snapshot.</p>
      </section>
    </div>
  </>
}

export function MarketArchive({ page, hasAnalyzer = false }: { page: Exclude<Page, '/analyze'>; hasAnalyzer?: boolean }): JSX.Element {
  const [data, setData] = useState<Snapshot | null>()
  useEffect(() => {
    document.title = labels[page] + ' · Bullshit or Fit'
    const task = new AbortController()
    async function load(): Promise<void> {
      try {
        const response = await fetch('/market.json', { signal: task.signal, credentials: 'omit' })
        if (!response.ok) throw new Error()
        const result: Snapshot = await response.json()
        const lists = [result.trend.months, result.trend.series, result.skills.skills, result.wages.US.areas,
          result.local.metros, result.companies.top, result['skills/comp'].skills]
        if (result.asOf !== '2026-12-02' || !lists.every(Array.isArray) || !result.trend.series.length ||
          !result.trend.months.length || !result.skills.skills.length || !result.local.metros.length) throw new Error()
        if (!task.signal.aborted) setData(result)
      } catch {
        if (!task.signal.aborted) setData(null)
      }
    }
    void load()
    return () => task.abort()
  }, [page])
  const View = page === '/local' ? Local : page === '/you' ? Skills : Trends
  return <main className="market">
    <a href="/">Bullshit or Fit</a>
    <div className="market-stamp">Snapshot · December 2, 2026</div>
    <p>Live collection is paused. These figures describe the boards we tracked at the time.</p>
    {data ? <View data={data}/> : data === null ?
      <p role="alert">Market report unavailable. {hasAnalyzer ? <a href="/analyze">Try the job analyzer</a> : <a href="/">Try again</a>}</p> :
      <p role="status">Loading market report…</p>}
    <footer>Market information only. Not career, financial or legal advice.</footer>
  </main>
}

export function SnapshotSite({ path, analyzer }: { path: string; analyzer?: JSX.Element }): JSX.Element {
  const url = path.replace(/\/+$/, '')
  const page = url === '/trends' || url === '/you' || url === '/local' ? url
    : analyzer && (url === '' || url === '/analyze') ? '/analyze' : '/trends'
  return <>
    <Navigation page={page} hasAnalyzer={!!analyzer}/>
    {page === '/analyze' ? analyzer : <MarketArchive page={page} hasAnalyzer={!!analyzer}/>}
  </>
}
