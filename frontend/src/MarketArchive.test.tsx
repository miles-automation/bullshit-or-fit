import { afterEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MarketArchive, Navigation, SnapshotSite } from './MarketArchive'

const fixture = {
  asOf: '2026-12-02',
  trend: {
    months: ['2026-11', '2026-12'],
    series: [{ keyword: 'python', shares: [16, 84] }, { keyword: 'go', shares: [9, 7] }],
  },
  skills: { total_roles: 100, skills: [{ keyword: 'python', share: 12, roles_matched: 12 }] },
  'skills/comp': { skills: [] },
  local: { metros: [{ metro: 'Denver', n_roles: 49 }] },
  companies: { top: [{ company_name: 'Demo', company_token: 'demo', open_roles: 4 }] },
  wages: {
    US: { areas: [{ code: 'CO', name: 'Colorado' }], area: null },
    CO: { area: { area_name: 'Colorado', median_usd: 91000, p25_usd: 81000, p75_usd: 101000 } },
  },
}

function serve(value: unknown): void {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(value)))
}

afterEach(() => vi.unstubAllGlobals())

it('labels the snapshot, omits the partial month and changes series', async () => {
  serve(fixture)
  render(<MarketArchive page="/trends"/>)
  expect(await screen.findByText('16%')).toBeVisible()
  expect(screen.getByText(/Snapshot · December 2/)).toBeVisible()
  expect(screen.queryByText('84%')).toBeNull()
  fireEvent.change(screen.getByLabelText('Keyword'), { target: { value: 'go' } })
  expect(screen.getByText('9%')).toBeVisible()
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('keeps skill selections local', async () => {
  serve(fixture)
  render(<MarketArchive page="/you"/>)
  expect(await screen.findByText('12%')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Python' }))
  expect(screen.getByText(/Select a skill/)).toBeVisible()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledWith('/market.json', expect.objectContaining({ credentials: 'omit' }))
})

it('filters cities and switches wage areas', async () => {
  serve(fixture)
  render(<MarketArchive page="/local"/>)
  expect(await screen.findByText('Denver')).toBeVisible()
  fireEvent.change(screen.getByLabelText('Find a metro area'), { target: { value: 'Boston' } })
  expect(screen.queryByText('Denver')).toBeNull()
  fireEvent.change(screen.getByLabelText('Wage area'), { target: { value: 'CO' } })
  expect(screen.getByText('$91,000')).toBeVisible()
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('rejects mismatched dates and keeps the analyzer accessible', async () => {
  serve({ ...fixture, asOf: '2026-12-03' })
  render(<MarketArchive page="/trends" hasAnalyzer/>)
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Try the job analyzer' })).toHaveAttribute('href', '/analyze')
})

it('links the four tools and identifies the active route', () => {
  render(<Navigation page="/local" hasAnalyzer/>)
  expect(screen.getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['/analyze','/trends','/you','/local'])
  expect(screen.getByText('Local')).toHaveAttribute('aria-current', 'page')
})

it('keeps the analyzer independent of the market file', () => {
  vi.stubGlobal('fetch', vi.fn())
  const view = render(<SnapshotSite path="/" analyzer={<h1>Analyzer</h1>}/>)
  expect(screen.getByRole('heading')).toHaveTextContent('Analyzer')
  view.rerender(<SnapshotSite path="/analyze/" analyzer={<h1>Analyzer</h1>}/>)
  expect(screen.getByRole('heading')).toHaveTextContent('Analyzer')
  expect(fetch).not.toHaveBeenCalled()
})

it.each(['/trends/', '/local/', '/you/'])('loads a market page at %s', async path => {
  serve(fixture)
  render(<SnapshotSite path={path} analyzer={<h1>Analyzer</h1>}/>)
  expect(await screen.findByRole('heading', { level: 1 })).not.toHaveTextContent('Analyzer')
  expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute('href', path.slice(0, -1))
})

it('opens the archive without linking an unavailable tool', async () => {
  serve(fixture)
  render(<SnapshotSite path="/"/>)
  expect(await screen.findByText('16%')).toBeVisible()
  expect(screen.queryByText('Job analyzer')).toBeNull()
  expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute('href', '/trends')
})
