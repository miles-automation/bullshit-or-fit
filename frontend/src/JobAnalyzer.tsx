import { useEffect, useRef, useState, type JSX } from 'react'
import { analyzeJob, type Analysis } from './analyzeJob'
import { available, review, type Review } from './jobReview'
import './analyzer.css'

const examples = [
  ['Payment integration', `Build a webhook for our Stripe payments. Our Python API runs on FastAPI and PostgreSQL.

Store each event once, even if Stripe retries. Include tests and a short setup guide.

Fixed budget: $1,800
Delivery in 2 weeks`],
  ['Sales dashboard', `Build a dashboard for our online shop with React and the Shopify API. We need real-time sales charts, filters and a CSV export. We may want more features later.`],
  ['Rush project', `Build and deploy a real-time dashboard for our delivery service. We want authentication, a map, and a mobile UI with unlimited revisions.

Fixed budget: $250
Deadline: 2 days`],
]

const paths = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  check: 'M5 12l5 5L20 6',
  down: 'm6 9 6 6 6-6',
  copy: 'M9 9h11v12H9zM15 5V3H4v12h1',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8Q12 12 12 14m0 3v.2',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v1',
  close: 'M6 6l12 12M6 18 18 6',
  doc: 'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4',
}

function Icon({ name }: { name: keyof typeof paths }): JSX.Element {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
}

function Illustration(): JSX.Element {
  return <svg className="brief-art" viewBox="0 0 247 132" fill="none" stroke="currentColor"
    strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M19 116h199m-188 6h47m120 0h11"/>
    <g transform="rotate(-11 106 73)">
      <path fill="#b5a5fe" d="M59 23h85v88H59z"/>
      <path fill="white" d="M67 14h69l15 15v82H67z"/>
      <path fill="#ded8ff" d="M136 14v16h15z"/>
      <path d="M80 29h32M80 36h21" strokeWidth="4"/>
      <path d="M80 51h55M80 59h45M80 67h52M80 75h32M80 83h48M80 91h22"/>
    </g>
    <path strokeWidth="18" d="m163 88 28 26"/>
    <path stroke="#b5a5fe" strokeWidth="12" d="m166 91 24 22"/>
    <circle fill="#171a1c" cx="143" cy="71" r="34"/>
    <circle fill="white" cx="140" cy="68" r="34"/>
    <circle fill="#c6f665" cx="140" cy="68" r="27"/>
    <path d="m127 68 10 9 16-19" strokeWidth="6"/>
    <path d="m186 22-5 10m20 3-11 7m17 8-11 2M32 57l-6-6m4 19-12-1"/>
    <path fill="#c6f665" d="M41 78q2 11 12 13-10 2-12 13-2-11-12-13 10-2 12-13Z"/>
    <path fill="#b5a5fe" d="M210 65q2 9 10 10-8 2-10 11-2-9-10-11 8-1 10-10Z"/>
  </svg>
}

function SecondLook({ text }: { text: string }): JSX.Element | null {
  const [ready, setReady] = useState(false)
  const [result, setResult] = useState<Review | 'working' | 'failed'>()
  const job = useRef<AbortController | null>(null)
  useEffect(() => {
    void available().then(setReady)
    return () => job.current?.abort()
  }, [])
  if (!ready) return null
  async function run(): Promise<void> {
    const task = new AbortController()
    job.current = task
    const timer = setTimeout(() => task.abort(), 30000)
    setResult('working')
    try {
      setResult(await review(text, task.signal))
    } catch {
      setResult('failed')
    } finally {
      clearTimeout(timer)
    }
  }
  return <div className="brief-ai" aria-live="polite">
    {typeof result === 'object' ? <>
      <h3>On-device AI review</h3>
      <p>{result.goal}</p>
      <ul>{result.requirements.map((r, i) => <li key={i}>{r}</li>)}</ul>
      <p>{result.risk} <q>{result.evidence}</q></p>
      <strong>{result.question}</strong>
    </> : <>
      {result === 'failed' && <p>Couldn’t verify the AI review. Your rule-based estimate is unchanged.</p>}
      <button disabled={result === 'working'} onClick={run}>
        {result === 'working' ? 'Reviewing on device…' : 'Get an on-device AI review'}
      </button>
    </>}
  </div>
}

const verdicts = { Bid: 'Worth a bid', Clarify: 'Ask first', Pass: 'Pass for now' }
const money = (n: number): string => '$' + n.toLocaleString('en-US')

function Report({ data, rate, weekly, text }: {
  data: Analysis; rate: number; weekly: number; text: string
}): JSX.Element {
  const [low, high] = data.hours
  const [copied, setCopied] = useState('')
  const { budget, timeline, verdict, reason, skills, complexity, goal, drivers, risks } = data
  const cost = high ? (low === high ? '' : money(low * rate) + '–') + money(high * rate) : 'Unknown'
  const effort = high ? (low === high ? '' : low + '–') + high + ' hrs' : 'Unclear'
  const weeks = Math.ceil(high / weekly)
  const schedule = high ? 'Allow up to ' + weeks + (weeks === 1 ? ' week' : ' weeks') + ' at ' + weekly + ' hrs/week.' : 'Ask for a defined deliverable.'
  const questions = risks.length ? risks : [{
    title: 'Acceptance criteria', evidence: '',
    question: 'What should I demonstrate for you to sign off on the first delivery?',
  }]
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText([
        verdicts[verdict], reason, goal, skills.join(', '), 'Budget · ' + budget, 'Timeline · ' + timeline,
        complexity + ' complexity', drivers.join(', '),
        effort + ' · ' + cost + ' at ' + money(rate) + '/hr', schedule,
        ...questions.map(q => q.title + ' · ' + q.question),
      ].filter(Boolean).join('\n'))
      setCopied('Copied')
    } catch {
      setCopied('Select the report to copy it manually.')
    }
  }
  return <>
    <div className={'brief-banner ' + verdict}>
      <svg viewBox="0 0 180 155" aria-hidden="true">
        {Array.from({ length: 22 }, (_, i) => <path key={i} transform={'translate(' + i * 6 + ' 0)'}
          d="M-20 160C100 96 16 46 164 -6"/>)}
      </svg>
      <div className="brief-row">
        <span className="brief-kicker">Verdict</span>
        <button onClick={copy}><Icon name="copy"/>{copied === 'Copied' ? copied : 'Copy report'}</button>
      </div>
      <h2><span><Icon name={verdict === 'Bid' ? 'check' : verdict === 'Pass' ? 'close' : 'help'}/></span>{verdicts[verdict]}</h2>
      <p>{reason}</p>
      <small role="status">{copied !== 'Copied' && copied}</small>
    </div>
    <div className="brief-body">
      <dl className="brief-facts">
        <div><dt>Posted budget</dt><dd>{budget}</dd></div>
        <div><dt>Timeline</dt><dd>{timeline}</dd></div>
        <div><dt>Complexity</dt><dd>{complexity}</dd></div>
      </dl>
      <h3>Client goal</h3>
      <p>{goal}</p>
      <h3>Skills & tools</h3>
      {skills.length ? <div className="brief-tags">{skills.map(s => <span key={s}>{s}</span>)}</div> : <p>No familiar tools detected.</p>}
      <details>
        <summary>Your estimate <strong>{high ? effort + '  ·  ' + cost : 'Scope unclear'}</strong><Icon name="down"/></summary>
        <p>{schedule} {high ? 'Based on ' + drivers.join(', ').toLowerCase() + '. Costs use your rate before fees.' : ''}</p>
      </details>
      <details open>
        <summary>{risks.length ? 'Risks & questions (' + risks.length + ')' : 'Before you bid'}<Icon name="down"/></summary>
        {questions.map(q => <div className="brief-risk" key={q.title}>
          <b>{q.title}</b>{q.evidence && ' · ' + q.evidence}
          <p>{q.question}</p>
        </div>)}
      </details>
      <SecondLook text={text}/>
    </div>
  </>
}

export function JobAnalyzer(): JSX.Element {
  const [post, setPost] = useState(examples[0][1])
  const [checked, setChecked] = useState(post)
  const [rate, setRate] = useState('75')
  const [weekly, setWeekly] = useState('15')
  const [error, setError] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  const help = useRef<HTMLDialogElement>(null)
  const report = useRef<HTMLElement>(null)
  const valid = +rate >= 1 && +rate <= 10000 && +weekly >= 1 && +weekly <= 168
    && Number.isInteger(+weekly) && Number.isInteger(+rate)
  const show = post.trim() === checked && !!checked && valid
  useEffect(() => { document.title = 'Freelance job analyzer · Bullshit or Fit' }, [])
  function analyze(value: string): void {
    setError('')
    const text = value.trim()
    if (text.length < 30 || !/[a-z]/i.test(text)) {
      setError('Add a little more detail. Use at least 30 characters.')
      input.current?.focus()
      return
    }
    if (text.length > 20000) {
      setError('Shorten the job post to 20,000 characters.')
      return
    }
    setChecked(text)
    requestAnimationFrame(() => {
      report.current?.focus({ preventScroll: true })
      report.current?.scrollIntoView?.({ block: 'nearest' })
    })
  }
  return <div className="brief">
    <header><div className="brief-row">
      <div className="brief-logo"><span><Icon name="check"/></span>Bullshit or Fit</div>
      <button onClick={() => help.current?.showModal()}><Icon name="help"/> How it works</button>
    </div></header>
    <main>
      <div className="brief-row brief-intro">
        <div>
          <div className="brief-kicker">Freelance job analyzer</div>
          <h1>Is this job <em>worth it?</em></h1>
          <p>Paste the job, budget and deadline to check the scope, price and risks.</p>
        </div>
        <Illustration/>
      </div>
      <div className="brief-layout">
        <form onSubmit={e => { e.preventDefault(); analyze(post) }}>
          <div className="brief-row">
            <h2><Icon name="doc"/><label htmlFor="post">Job post</label></h2>
            <label className="brief-example">Load example <Icon name="down"/>
              <select aria-label="Load example" value="" onChange={e => {
                const sample = examples[+e.target.value][1]
                setPost(sample)
                setChecked(sample)
                setError('')
              }}>
                <option value="" disabled>Choose a job</option>
                {examples.map(([name], index) => <option key={name} value={index}>{name}</option>)}
              </select>
            </label>
          </div>
          <div className="brief-editor">
            <textarea id="post" ref={input} rows={9} value={post} placeholder="Paste the full job description here…"
              spellCheck={false} onChange={e => { setPost(e.target.value); setError('') }}/>
            <div className="brief-row">
              <small>{post.length.toLocaleString('en-US')} / 20,000</small>
              <button type="button" disabled={!post} onClick={() => {
                setPost('')
                setError('')
                input.current?.focus()
              }}>Clear</button>
            </div>
          </div>
          <div className="brief-settings">
            <label>Target rate
              <span>$<input type="number" value={rate} min="1" max="10000" required
                aria-label="Target rate" onChange={e => setRate(e.target.value)}/>/hr</span>
            </label>
            <label>Availability
              <span><input type="number" value={weekly} min="1" max="168" required
                aria-label="Hours per week" onChange={e => setWeekly(e.target.value)}/>hrs/wk</span>
            </label>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="brief-action">Analyze job<Icon name="arrow"/></button>
          <small className="brief-local"><Icon name="lock"/>Your job post stays on this device.</small>
        </form>
        <section tabIndex={-1} aria-label="Job analysis" aria-live="polite" ref={report}>
          {show ? <Report key={JSON.stringify([checked, rate, weekly])}
            data={analyzeJob(checked, +rate, +weekly)} rate={+rate} weekly={+weekly} text={checked}/>
            : <div className="brief-empty">
              <Icon name="doc"/>
              <h2>{!valid ? 'Check your numbers' : 'Your report will appear here'}</h2>
              <p>{!valid ? 'Use a whole dollar rate from 1 to 10,000 and 1–168 hours per week.'
                : 'Paste a job post and select Analyze job, or load an example.'}</p>
            </div>}
        </section>
      </div>
      <footer>Rule-based estimates for planning. Not career, financial or legal advice.</footer>
    </main>
    <dialog ref={help} aria-label="How it works">
      <div className="brief-row">
        <h2>How it works</h2>
        <button aria-label="Close" onClick={() => help.current?.close()}><Icon name="close"/></button>
      </div>
      <p>Paste an English job post, including the budget in USD. Adjust your hourly rate and available hours to see what changes.</p>
      <p>We use stated effort when recognized. Otherwise, rules match phrases to common tasks and double the base hours for the high estimate. Confirm the scope before quoting.</p>
      <p>A bid means the numbers look workable. Ask first when terms are unclear. Pass when the fee or schedule falls short. Check your own skill fit separately.</p>
      <p>Nothing is uploaded. Browsers with an available local language model can also run an optional AI review. Check its claims against the original post.</p>
    </dialog>
  </div>
}
