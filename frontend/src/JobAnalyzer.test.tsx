import { afterEach, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { analyzeJob, type Analysis } from './analyzeJob'
import { available, review } from './jobReview'

afterEach(() => vi.unstubAllGlobals())

it('checks the scope against both time and price', () => {
  const job = 'Build a Stripe webhook with tests. Budget: $1,800. Due in 2 weeks.'
  expect(analyzeJob(job, 75, 15)).toMatchObject({
    budget: '$1,800 fixed', hours: [10, 20], timeline: '2 weeks', verdict: 'Bid',
  })
  expect(analyzeJob(job, 100, 15).verdict).toBe('Clarify')
  expect(analyzeJob(job, 190, 15).verdict).toBe('Pass')
  expect(analyzeJob(job, 75, 4).verdict).toBe('Pass')
})

it('honors stated effort and flags ambiguous pricing and scale', () => {
  const job = 'Build a React prototype in two weeks. Budget $1,000.'
  expect(analyzeJob(job + ' Estimated 60 hours.', 75, 15))
    .toMatchObject({ hours: [60, 60], verdict: 'Pass' })
  expect(analyzeJob(job + ' Estimated 0 hours.', 75, 15).verdict).toBe('Clarify')
  expect(analyzeJob('Add CSV export. Up to $800 pending approval. Five working days would be ideal.', 75, 15))
    .toMatchObject({ budget: 'Up to $800 pending approval', timeline: 'Five working days would be ideal', verdict: 'Clarify' })
  expect(analyzeJob('Add CSV export. $800 fixed. Due in five working days.', 75, 8).verdict).toBe('Bid')
  expect(analyzeJob('Write 120 articles in 4 weeks. Budget $900.', 75, 15).verdict).toBe('Clarify')
  expect(analyzeJob(job.replace('1,000', '100 (placeholder)'), 75, 15).verdict).toBe('Clarify')
})

it('holds uncertain prices and effort for clarification', () => {
  for (const terms of ['Budget $1000 / month', 'Budget $45/hr – $90/hr', 'Budget $1000. Estimated 100+ hours', 'Budget $1000. 15 hrs/wk for 8 weeks']) {
    expect(analyzeJob('Build a prototype in 2 weeks. ' + terms, 75, 15).verdict).toBe('Clarify')
  }
  expect(analyzeJob('Write a proposal. $90/hr. 20 hours weekly', 75, 15).verdict).toBe('Pass')
})

it('preserves price conditions with an explicit currency', () => {
  const check = (terms: string): Analysis => analyzeJob('Build a prototype in 2 weeks. ' + terms, 75, 15)
  expect(check('Up to USD 1200').verdict).toBe('Clarify')
  expect(check('Budget $1200 USD per month').budget).toBe('Not stated')
  expect(check('Budget $1200 USD/week').verdict).toBe('Clarify')
  expect(check('Budget $90 USD/hr')).toMatchObject({ budget: '$90/hr', verdict: 'Bid' })
})

it('distinguishes ranges and weekly commitments from a project fee', () => {
  const job = 'Review a React application. $50–$80/hr for 12 to 18 hours per week.'
  expect(analyzeJob(job, 40, 20)).toMatchObject({ budget: '$50–$80/hr', verdict: 'Bid' })
  expect(analyzeJob(job, 70, 20).verdict).toBe('Clarify')
  expect(analyzeJob(job, 40, 15).verdict).toBe('Clarify')
  expect(analyzeJob(job, 40, 10).verdict).toBe('Pass')
  expect(analyzeJob(job, 100, 20).verdict).toBe('Pass')
})

it('keeps unscoped work, unrelated revenue and other currencies uncertain', () => {
  const data = analyzeJob('Company with $2k in sales. Budget: CAD $200. ASAP.', 75, 10)
  expect(data).toMatchObject({ hours: [0, 0], budget: 'Not stated', verdict: 'Clarify' })
  expect(data.risks[0].evidence).toBe('ASAP')
  expect(analyzeJob('Edit the copy by Friday. We require a free trial. Budget $1k.', 75, 40)
    .risks[0].title).toBe('Unpaid work')
})

it('opens /analyze/ directly and checks jobs offline', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  history.replaceState(null, '', '/analyze/')
  const node = document.body.appendChild(document.createElement('div'))
  node.id = 'root'
  await act(async () => { await import('./snapshotMain') })
  expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute('href', '/analyze')
  expect(screen.getByRole('link', { name: 'Trends' })).toHaveAttribute('href', '/trends')
  expect(screen.getByText('Worth a bid')).toBeVisible()
  fireEvent.change(screen.getByLabelText('Target rate'), { target: { value: '300' } })
  expect(screen.getByText('Pass for now')).toBeVisible()
  fireEvent.change(screen.getByLabelText('Load example'), { target: { value: '1' } })
  expect(screen.getByText('Ask first')).toBeVisible()
  fireEvent.click(screen.getByText('Clear'))
  expect(screen.queryByText('Ask first')).toBeNull()
  fireEvent.click(screen.getByText('Analyze job'))
  expect(screen.getByRole('alert')).toBeVisible()
  fireEvent.change(screen.getByLabelText('Job post'), {
    target: { value: 'Fix a Python script. Budget $3,000. Delivery in 1 week.' },
  })
  fireEvent.click(screen.getByText('Analyze job'))
  expect(screen.getByText('Python')).toBeVisible()
  expect(screen.getByText('Worth a bid')).toBeVisible()
  fireEvent.change(screen.getByLabelText('Job post'), { target: { value: 'x'.repeat(20001) } })
  fireEvent.click(screen.getByText('Analyze job'))
  expect(screen.getByRole('alert')).toHaveTextContent('20,000')
  expect(screen.queryByText('Worth a bid')).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
  node.remove()
  history.replaceState(null, '', '/')
})

it('requires installed AI, checks quoted evidence and releases sessions', async () => {
  const destroy = vi.fn()
  const text = 'Build an API'
  const data = { goal: text, requirements: ['API'], evidence: 'API', risk: 'Scope', question: 'Which endpoints?' }
  const prompt = vi.fn().mockResolvedValueOnce(JSON.stringify(data))
    .mockResolvedValueOnce(JSON.stringify({ ...data, evidence: 'Fabricated' }))
  const create = vi.fn().mockResolvedValue({ prompt, destroy })
  const signal = new AbortController().signal
  vi.stubGlobal('LanguageModel', { availability: async () => 'downloadable', create })
  expect(await available()).toBe(false)
  await expect(review(text, signal)).rejects.toThrow()
  expect(create).not.toHaveBeenCalled()
  vi.stubGlobal('LanguageModel', { availability: async () => 'available', create })
  await expect(review(text, signal)).resolves.toEqual(data)
  await expect(review(text, signal)).rejects.toThrow()
  expect(destroy).toHaveBeenCalledTimes(2)
})
