export type Analysis = {
  goal: string
  skills: string[]
  complexity: 'Low' | 'Medium' | 'High'
  drivers: string[]
  budget: string
  timeline: string
  hours: [number, number]
  risks: { title: string; evidence: string; question: string }[]
  verdict: 'Bid' | 'Clarify' | 'Pass'
  reason: string
}

const stack = 'Python|FastAPI|Django|Flask|React Native|React|Next.js|TypeScript|JavaScript|Node.js|Vue|HTML|CSS|PHP|Java|Go|Ruby|Rust|Swift|iOS|Android|Docker|AWS|GCP|SQLite|PostgreSQL|Postgres|MySQL|SQL|Supabase|Stripe|Shopify|OpenAI|Claude|Codex|LLM|LLMs|Prompt engineering|MCP|REST|API|Webhook|Webhooks|Zapier|n8n|Figma|WordPress|Excel|Google Sheets|SEO|Photoshop|Copywriting|Illustrator|Canva|QuickBooks|Power BI|Tableau|Salesforce'.split('|')
type Task = [pattern: RegExp, label: string, hours: number]
const tasks: Task[] = [
  [/\b(fix|debug|troubleshoot|repair)\b/i, 'Troubleshooting', 3],
  [/\b(audit|review|analy[sz]e|research)\b/i, 'Investigation', 4],
  [/\b(write|design|edit|translate|illustrate|format|proofread|draft)\b/i, 'Content or design', 4],
  [/\b(build|building|create|implement|develop|automate|add|set up|install|connect|integrate|launch|configure)\b/i, 'Implementation', 4],
]
const extras: Task[] = [
  [/\b(APIs?|integrat\w+|webhooks?|OAuth)\b/i, 'Integration', 4],
  [/\b(dashboard|charts?|front[ -]?end|UI)\b/i, 'Interface', 6],
  [/\b(migrat\w+|deploy\w+|production)\b/i, 'Rollout', 6],
  [/\b(?:build|create|develop|launch)\b[^.\n]{0,48}\b(?:apps?|application|SaaS|platform|MVP)\b/i, 'Product build', 20],
  [/\b(real[ -]?time|auth|authentication|streaming|multi[ -]?tenant)\b/i, 'System design', 8],
  [/\b(tests?|testing|documentation|setup guide)\b/i, 'Tests or handoff', 2],
]
const flags: [RegExp, string, string][] = [
  [/\b(unpaid|free (test|sample|trial)|equity only)\b/i, 'Unpaid work', 'Can we agree on a paid first milestone?'],
  [/\b(unlimited|as many as|until satisfied|more features|as needed)\b/i, 'Open scope', 'Which features and revisions are included in the first delivery?'],
  [/\b(ASAP|urgent(?:ly)?|today|tomorrow|immediately|within \d{1,3} hours?)\b/i, 'Rush request', 'Which deliverable is due first and when?'],
  [/\b(placeholder|negotiable|TBD|up to (?:\$|USD)\s*|pending approval|would be ideal)\b/i, 'Tentative terms', 'What budget and deadline can you commit to?'],
  [/\b(?:full[ -]stack|MVP|from scratch|end[ -]to[ -]end)\b/i, 'Broad deliverable', 'What is the minimum scope for launch?'],
  [/\b(LLMs?|OpenAI|generative AI)\b/i, 'Model quality', 'How will you evaluate the model output?'],
  [/\b(production|live data|customer data)\b/i, 'Live access', 'Can we test in a sandbox with sample data first?'],
]

function usd(value: number): string {
  return '$' + value.toLocaleString('en-US')
}

function price(text: string): { low: number; high: number; hourly: boolean; label: string } | undefined {
  const amounts = /(?:\$\s*|\bUSD\s*)(\d+(?:,\d{3})*(?:\.\d+)?k?)\b(?:\s*(?:[-–—]|to)\s*(?:(?:\$|USD)\s*)?(\d+(?:,\d{3})*(?:\.\d+)?k?)\b)?/gi
  const parse = (s: string): number => Number(s.replace(/,/g, '').replace(/k$/i, '')) * (/k$/i.test(s) ? 1000 : 1)
  for (const m of text.matchAll(amounts)) {
    const i = m.index!, end = i + m[0].length
    const before = text.slice(Math.max(0, i - 40), i)
    const after = text.slice(end, end + 36).replace(/^\s*USD\b/i, '')
    if (/\b(?:CAD|AUD|NZD|HKD|SGD)\s*$/i.test(before) || /\b(?:C|A|CA|AU|NZ|HK|S)$/.test(before)) continue
    if (/^\s*\/(?!\s*(?:h|hrs?|hours?)\b)/i.test(after)) continue
    if (/^\s*(?:CAD|AUD|NZD|per (?!h)|(?:a )?(?:month|year|week)(?:ly)?|spent|in (sales|revenue))\b/i.test(after)) continue
    if (/\b(?:spent|revenue|ad budget|monthly|costs?|worth)[ :]*$/i.test(before)) continue
    const hourly = /hourly( rate)?[ :\-]*$/i.test(before) || /^\s*(?:(?:\/|per |an )\s*(?:h|hrs?|hours?)|hourly)\b/i.test(after)
    if (hourly && /^\s*\/\s*h\w*\s*(?:[-–—]|to)\s*\$/i.test(after)) return
    if (!hourly && !/\b(?:budget|fixed(?:[ -]price)?|pay|paying|offer|up to|rate)(?: is| of)?[ :\-]*(?:US)?$/i.test(before)
      && !/^\s*(fixed|budget|flat|project|total(?! spent)|for (?:this|the) (?:project|job|task))\b/i.test(after)
      && !(/(?:^|\n)\s*$/.test(before) && /^\s*(?:$|\n)/.test(after))) continue
    const low = parse(m[1])
    const high = m[2] ? parse(m[2]) : low
    if (high >= low && high <= Number.MAX_SAFE_INTEGER) {
      const cap = /up to\s*$/i.test(before)
      const pending = /^\s*pending approval/i.test(after)
      const unit = hourly ? '/hr' : cap || pending ? '' : ' fixed'
      return { low, high, hourly, label: (cap ? 'Up to ' : '') + usd(low) + (high > low ? '–' + usd(high) : '') + unit + (pending ? ' pending approval' : '') }
    }
  }
}

export function analyzeJob(text: string, rate: number, weekly: number): Analysis {
  text = text.replace(/[^\S\n]+/g, ' ')
  const lines = text.trim().split(/\n+|(?<=[.!?])\s+/).map((s: string): string => s.trim()).filter(Boolean)
  const aim = lines.find((s: string): boolean => /^(?:the )?(?:goal|objective|idea|deliverable|project scope)\b/i.test(s))
    || lines.find((s: string): boolean => /\b(need|want|love to|looking for|build|fix|create|design|implement|review|deliver|help|write|develop|integrate|automate)\b/i.test(s)) || lines[0] || ''
  const goal = aim.length > 210 ? aim.slice(0, 207).trimEnd() + '…' : aim
  const skills = stack.filter((s: string): boolean => new RegExp('\\b' + s.replace('.', '\\.') + '\\b', s === 'Go' ? '' : 'i').test(text))
  const matches = ([rx]: Task): boolean => rx.test(text)
  const scope = tasks.filter(matches)
  const work = scope.concat(extras.filter(matches))
  const stated = text.match(/\b(?:estimated?|effort|requires?|takes?|about|roughly|expect)\s*(?:(?:of|:|is)\s*)?(\d{1,4})(?:\s*(?:[-–]|to)\s*(\d{1,4}))?\s*(?:hours?|hrs?)\b(?!\s*(?:\/|per|a week|weekly))/i)
  const amount = price(text)
  const load = text.match(/\b(\d{1,3})(?:\s*(?:[-–]|to)\s*(\d{1,3}))?\s*(?:h|hrs?|hours?)\s*(?:\/\s*|per |a )?(?:wk|week|weekly)\b/i)
  const uncertain = (load && amount && !amount.hourly) || /\b\d+\s*\+\s*(?:hours?|hrs?)\b/i.test(text)
  const bulk = text.match(/\b\d{2,}\s+(?:articles|videos|pages|designs|logos|posts|products|files)\b/i)
  const drivers = stated ? ['Posted effort'] : work.map(([, label]: Task): string => label)
  const estimate = stated ? +stated[1] : work.reduce((n: number, [, , h]: Task): number => n + h, 0)
  const hours: [number, number] = stated ? [estimate, Math.max(estimate, +(stated[2] || 0))]
    : scope.length && !bulk && !uncertain ? [estimate, estimate * 2] : [0, 0]
  const duration = text.match(/\b(?:\d{1,3}\s*(?:[-–]|to)\s*)?(\d{1,3}|one|two|three|four|five)[ -]?((?:working )?days?|weeks?|months?)(?: would be ideal)?\b(?! (?:ago|of experience|per week))/i)
  const deadline = text.match(/\b(?:ASAP|today|tomorrow|within \d{1,3} hours?|by (?:Mon|Tues?|Wed(?:nes)?|Thu(?:rs)?|Fri|Sat(?:ur)?|Sun)(?:day)?)\b/i)
  const timeline = [duration?.[0] || deadline?.[0], load?.[0]].filter(Boolean).join(', ').replace(/\s+/g, ' ') || 'Not stated'
  const risks: Analysis['risks'] = []
  for (const [pattern, title, question] of flags) {
    const evidence = text.match(pattern)?.[0]
    if (evidence) risks.push({ title, evidence, question })
  }
  if (deadline && !duration && !risks.length) risks.push({ title: 'Calendar date', evidence: deadline[0], question: 'What are the exact start and delivery dates?' })
  if (timeline === 'Not stated') risks.push({ title: 'Missing timeline', evidence: 'No clear delivery window', question: 'When do you need the first milestone delivered?' })
  if (bulk) risks.push({ title: 'Bulk work', evidence: bulk[0], question: 'Can we time a paid sample before estimating the batch?' })
  if (uncertain) risks.push({ title: 'Total effort', evidence: '', question: 'How many total hours must the fee cover?' })
  if (!scope.length || !estimate) risks.push({ title: 'Unclear workload', evidence: 'No clear first task', question: 'What does the first deliverable include?' })
  if (!amount) risks.push({ title: 'Missing budget', evidence: 'No clear USD rate or project fee', question: 'What budget have you set?' })
  let capacity = Infinity
  if (duration && !/ideal/i.test(duration[0])) {
    const [, count, unit] = duration
    const words = ['one', 'two', 'three', 'four', 'five']
    const n = isNaN(+count) ? words.indexOf(count.toLowerCase()) + 1 : +count
    capacity = n * weekly * (/working/i.test(unit) ? 1 / 5 : /day/i.test(unit) ? 1 / 7 : /month/i.test(unit) ? 4 : 1)
  }
  const [min, max] = hours
  const base = {
    goal, skills, drivers, hours, risks, timeline, budget: amount?.label ?? 'Not stated',
    complexity: estimate >= 16 ? 'High' : estimate >= 8 || !estimate ? 'Medium' : 'Low',
  } as const
  const result = (verdict: Analysis['verdict'], reason: string): Analysis => ({ ...base, verdict, reason })
  if (uncertain) return result('Clarify', 'Confirm total hours before quoting.')
  if (load && +load[1] > weekly) return result('Pass', 'The requested hours exceed your weekly availability.')
  if (min > capacity) return result('Pass', 'Even the low estimate exceeds your time before delivery.')
  if (/\bplaceholder\b/i.test(text)) return result('Clarify', 'Ask for the real budget before ruling this out.')
  const floor = rate * (amount?.hourly ? 1 : min)
  if (amount && amount.high < floor) {
    return result('Pass', amount.hourly ? 'The rate is below your ' + usd(rate) + '/hr target.'
      : 'Even ' + min + ' hours would cost ' + usd(floor) + ' at your target rate.')
  }
  if (load && +load[2] > weekly) return result('Clarify', 'Confirm they can cap the weekly hours at ' + weekly + '.')
  if (!amount) return result('Clarify', 'Confirm the budget before pricing the project.')
  if (max > capacity) return result('Clarify', 'The longer estimate may miss the deadline.')
  if (amount.hourly && amount.low < rate) return result('Clarify', 'Only the upper end of the rate range meets your ' + usd(rate) + '/hr target.')
  if (!amount.hourly && amount.low < rate * max) return result('Clarify', 'Confirm a budget of ' + usd(max * rate) + ' to cover ' + max + ' hours, or narrow the scope.')
  if (risks.length) return result('Clarify', 'Resolve the open questions before committing to a price.')
  return result('Bid', amount.hourly ? 'The hourly rate meets your target.'
    : 'At ' + max + ' hours, ' + usd(max * rate) + ' covers your target rate and fits the budget.')
}
