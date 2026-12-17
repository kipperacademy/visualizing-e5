import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Check, ChevronLeft, ChevronRight, Plus, RefreshCw, Trash2, Zap } from 'lucide-react'
import {
  examples,
  fmt,
  pct,
  sampleLanguage,
  type Input,
  type Run,
  type Stage,
  type Trace,
  type Training,
} from './lessons'
import { hosted } from './api'

export function ModeHeading({ mode }: { mode: Stage | 'full' }) {
  const title = mode === 'full' ? 'Full training' : mode === 'inference' ? 'Inference' : 'Training'
  const guide = mode === 'full' ? 'full-training' : mode === 'inference' ? 'inference' : 'training'
  return (
    <div className="mode-heading">
      <h2>
        {title}
        {mode !== 'full' && ' pipeline'}
      </h2>
      <a href={`/${guide}/`} target="_blank" rel="noopener">
        {title} guide
      </a>
    </div>
  )
}

function SampleText({ trace }: { trace: Trace }) {
  return <bdi lang={trace.language.toLowerCase() || sampleLanguage(trace.text)}>{trace.text}</bdi>
}

function DataScroll({
  label,
  className = 'data-scroll',
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  useLayoutEffect(() => {
    const element = ref.current!
    const measure = () => setOverflow(element.scrollWidth > element.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <>
      <div
        ref={ref}
        className={className}
        role="region"
        aria-label={label}
        tabIndex={overflow ? 0 : undefined}
        onKeyDown={(e) => {
          if (overflow && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) e.stopPropagation()
        }}
      >
        {children}
      </div>
      {overflow && <small className="scroll-hint">Scroll sideways to see more.</small>}
    </>
  )
}

export function Pager({
  label,
  value,
  count,
  change,
}: {
  label: string
  value: number
  count: number
  change: (v: number) => void
}) {
  return (
    <div className="pager">
      <button
        aria-label={'Previous ' + label}
        onClick={() => change((value + count - 1) % count)}
        disabled={count < 2}
      >
        <ChevronLeft />
      </button>
      <span>
        {label} {value + 1} <span className="muted">/ {count}</span>
      </span>
      <button aria-label={'Next ' + label} onClick={() => change((value + 1) % count)} disabled={count < 2}>
        <ChevronRight />
      </button>
    </div>
  )
}

export function Inputs({ draft, change }: { draft: Input; change: (val: Input) => void }) {
  return (
    <div className="panel inputs">
      <div className="line">
        <label className="query" htmlFor="query">
          Query
        </label>
        <button
          className="link"
          onClick={() => {
            change(examples[(examples.indexOf(draft) + 1) % examples.length])
          }}
        >
          <RefreshCw />
          Try another example
        </button>
      </div>
      <textarea
        rows={1}
        dir="auto"
        id="query"
        lang={sampleLanguage(draft.query)}
        placeholder="Enter a question"
        value={draft.query}
        maxLength={300}
        onChange={(e) => change({ ...draft, query: e.target.value })}
      />
      <div className="line">
        <strong className="passage">Passages</strong>
        <button
          className="link"
          disabled={draft.passages.length === 4}
          onClick={() => change({ ...draft, passages: [...draft.passages, ''] })}
        >
          <Plus />
          Add passage
        </button>
      </div>
      {draft.passages.map((p, i) => (
        <div key={i} className="passage-input">
          <span>P{i + 1}</span>
          <textarea
            rows={1}
            dir="auto"
            aria-label={'Passage ' + (i + 1)}
            placeholder="Enter a candidate passage"
            lang={sampleLanguage(p)}
            value={p}
            maxLength={300}
            onChange={(e) =>
              change({ ...draft, passages: draft.passages.map((t, j) => (i === j ? e.target.value : t)) })
            }
          />
          <button
            aria-label={'Remove passage ' + (i + 1)}
            disabled={draft.passages.length === 1}
            onClick={() => change({ ...draft, passages: draft.passages.filter((_, j) => i !== j) })}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <small id="input-notice">
        {hosted && (
          <>
            <strong>{__E5_NOTICE__.text}</strong>{' '}
            {__E5_NOTICE__.privacyUrl && (
              <a href={__E5_NOTICE__.privacyUrl} target="_blank" rel="noopener noreferrer">
                Privacy policy
              </a>
            )}{' '}
            <a
              href="https://github.com/kipperacademy/visualizing-e5#readme"
              target="_blank"
              rel="noopener noreferrer"
            >
              Run locally instead
            </a>
            .
            <br />
          </>
        )}
        We add <code>query:</code> and <code>passage:</code> automatically. This viewer allows 300 characters
        and 64 tokens per text, including the prefix and special tokens in the token count.
      </small>
    </div>
  )
}

export function Batch({ run, pair, setPair }: { run: Run; pair: number; setPair: (i: number) => void }) {
  const n = run.scores.length
  const mined = run.training!.mining[pair]
  return (
    <div className="panel batch">
      <div className="queries">
        <strong className="query">Batch queries</strong>
        {run.traces.slice(0, n).map((t, i) => (
          <button key={i} onClick={() => setPair(i)} aria-pressed={i === pair}>
            <b>Q{i + 1}</b>
            <SampleText trace={t} />
          </button>
        ))}
      </div>
      <div className="candidates">
        <strong className="passage">
          {mined ? 'Positive & mining pool' : 'Passages for Q' + (pair + 1)}
        </strong>
        {mined ? (
          <>
            <div className="positive">
              <b>Positive</b>
              <SampleText trace={run.traces[n + pair]} />
            </div>
            {mined.options.map(([lang, text], j) => (
              <div key={j} className={mined.winner === j ? 'hard' : ''}>
                <b>
                  {mined.winner === j ? 'Hard negative' : 'Not selected'} · {fmt(mined.scores[j])}
                </b>
                <bdi lang={lang.toLowerCase()}>{text}</bdi>
              </div>
            ))}
          </>
        ) : (
          run.traces.slice(n).map((t, i) => (
            <div key={i} className={i === pair ? 'positive' : ''}>
              <b>
                P{i + 1} · {i === pair ? 'Positive' : 'Negative'}
              </b>
              <SampleText trace={t} />
            </div>
          ))
        )}
      </div>
    </div>
  )
}

export function Tokens({ trace, query }: { trace: Trace; query: boolean }) {
  const [pos, choose] = useState(1)
  return (
    <div className="panel">
      <div className="eyebrow">Input text</div>
      <p className="raw">
        <b>{query ? 'query' : 'passage'}: </b>
        <SampleText trace={trace} />
      </p>
      <div className="eyebrow">{trace.ids.length} tokens · vocabulary IDs</div>
      <div className="token-grid">
        {trace.tokens.map((t, i) => (
          <button key={i} onClick={() => choose(i)} aria-pressed={pos === i} dir="auto">
            {t}
            <small>{trace.ids[i]}</small>
          </button>
        ))}
      </div>
      <div className="note">
        Position {pos} <ArrowRight /> <code>{trace.tokens[pos]}</code> <ArrowRight /> ID {trace.ids[pos]}{' '}
        <ArrowRight /> 384 numbers
      </div>
    </div>
  )
}

export function Attention({ trace }: { trace: Trace }) {
  const [layer, setLayer] = useState(0)
  const [pos, setPos] = useState(Math.min(4, trace.tokens.length - 1))
  const weights = trace.attention[layer][pos]
  return (
    <div className="panel attention">
      <div className="line">
        <strong>Transformer layer</strong>
        <span className="muted">Mean of 12 heads</span>
      </div>
      <div className="layers" role="group" aria-label="Transformer layer">
        {trace.attention.map((_, i) => (
          <button key={i} onClick={() => setLayer(i)} aria-pressed={i === layer}>
            {i + 1}
          </button>
        ))}
      </div>
      <p>
        Attention from <b>{trace.tokens[pos]}</b> to each token
      </p>
      <DataScroll
        label={`Layer ${layer + 1} attention from token ${pos}: ${trace.tokens[pos]}`}
        className="bars"
      >
        {trace.tokens.map((t, i) => (
          <button
            key={i}
            onClick={() => setPos(i)}
            aria-pressed={i === pos}
            aria-label={`Token ${i}: ${t}, ${pct(weights[i])} attention`}
          >
            <small>{pct(weights[i])}</small>
            <span style={{ height: Math.max(1, (weights[i] * 105) / Math.max(...weights)) }} />
            <code dir="auto">{t}</code>
          </button>
        ))}
      </DataScroll>
      <small>Bar heights relative to the strongest weight. All weights sum to 100%.</small>
    </div>
  )
}

export function Pool({ trace }: { trace: Trace }) {
  const [dim, setDim] = useState(0)
  const norm = Math.hypot(...trace.mean)
  const col = trace.hidden.map((v) => v[dim])
  return (
    <div className="panel pool">
      <div className="line">
        <strong>Final token vectors</strong>
        <Pager label="Dim" value={dim} count={384} change={setDim} />
      </div>
      <input
        aria-label="Embedding coordinate"
        aria-valuetext={`Dimension ${dim + 1} of 384: ${fmt(trace.vector[dim], 5)}`}
        type="range"
        min="0"
        max="383"
        value={dim}
        onChange={(e) => setDim(Number(e.target.value))}
      />
      <div
        className="token-grid"
        role="region"
        tabIndex={0}
        aria-label={`Token values at dimension ${dim + 1}`}
      >
        {col.map((v, i) => (
          <span key={i}>
            {trace.tokens[i]}
            <small>{fmt(v, 3)}</small>
          </span>
        ))}
      </div>
      <div className="math-row">
        <span>Mean pooling</span>
        <code>
          {fmt(col.reduce((a, b) => a + b, 0))} ÷ {col.length} = <b>{fmt(trace.mean[dim])}</b>
        </code>
      </div>
      <div className="math-row">
        <span>L2 normalization</span>
        <code>
          {fmt(trace.mean[dim])} ÷ {fmt(norm)} = <b>{fmt(trace.vector[dim])}</b>
        </code>
      </div>
    </div>
  )
}

export function Matrix({ run, pair, setPair }: { run: Run; pair: number; setPair: (v: number) => void }) {
  const [col, setCol] = useState(pair)
  const n = run.scores.length
  const cells = run.scores.flat()
  const low = Math.min(...cells),
    range = Math.max(...cells) - low || 1
  return (
    <div className="panel matrix">
      <div className="line">
        <strong>Cosine similarity</strong>
        <small>
          Low <i /> High
        </small>
      </div>
      <DataScroll label="Cosine similarity by query and passage. The diagonal marks matching pairs.">
        <div
          className="matrix-grid"
          style={{ gridTemplateColumns: `32px repeat(${run.scores[0].length}, 1fr)` }}
        >
          <span />
          {run.scores[0].map((_, j) => (
            <b key={j}>{j === n ? 'H' : 'P' + (j + 1)}</b>
          ))}
          {run.scores.map((row, i) => (
            <div key={i} className="matrix-row">
              <b>Q{i + 1}</b>
              {row.map((value, j) => {
                const intensity = (value - low) / range
                return (
                  <button
                    key={j}
                    className={i === j ? 'match' : ''}
                    style={{
                      background: `color-mix(in srgb, var(--matrix-high) ${100 * intensity}%, var(--matrix-low))`,
                    }}
                    aria-pressed={i === pair && col === j}
                    aria-label={`Query ${i + 1}, ${j === n ? 'hard negative' : 'passage ' + (j + 1)}${i === j ? ', intended match' : ''}: ${fmt(value)}`}
                    onClick={() => {
                      setPair(i)
                      setCol(j)
                    }}
                  >
                    {fmt(value, 3)}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </DataScroll>
      <div className="matrix-detail" aria-live="polite">
        <div>
          <b className="query">Q{pair + 1}</b>
          <SampleText trace={run.traces[pair]} />
        </div>
        <div>
          <b className="passage">{col === n ? 'H' : 'P' + (col + 1)}</b>
          <SampleText trace={run.traces[col === n ? 2 * n + pair : n + col]} />
        </div>
      </div>
    </div>
  )
}

export function Loss({ run, pair }: { run: Run; pair: number }) {
  const m = run.training!
  const p = m.probabilities[pair]
  return (
    <div className="panel loss">
      <div className="line">
        <strong>
          Q{pair + 1} · <SampleText trace={run.traces[pair]} />
        </strong>
        <span>τ = {m.temperature}</span>
      </div>
      <DataScroll label="Loss by pair">
        <table>
          <thead>
            <tr>
              <th>Pair</th>
              <th>Cosine</th>
              <th>÷ τ</th>
              <th>E5 probability</th>
              {m.teacher && <th>Teacher</th>}
            </tr>
          </thead>
          <tbody>
            {p.map((prob, i) => (
              <tr key={i} className={i === pair ? 'pos' : ''}>
                <td>
                  {i === run.scores.length ? 'H' : 'P' + (i + 1)} {i === pair && <Check />}
                </td>
                <td>{fmt(run.scores[pair][i])}</td>
                <td>{fmt(run.scores[pair][i] / m.temperature, 2)}</td>
                <td>
                  <div className="prob">
                    <span style={{ width: prob * 100 + '%' }} />
                    {pct(prob)}
                  </div>
                </td>
                {m.teacher && <td>{pct(m.teacher[pair][i])}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </DataScroll>
      <div className="note">
        Q{pair + 1} label loss = −ln({fmt(p[pair], 5)}) = {fmt(-Math.log(p[pair]))}
      </div>
      <div className="math-row">
        <span>Batch {m.teacher ? 'loss' : 'InfoNCE'}</span>
        <code>
          {m.teacher && `(${fmt(m.nce, 3)} NCE + ${fmt(m.kd!, 3)} KL) / 2 = `}
          <b>{fmt(m.loss)}</b>
        </code>
      </div>
    </div>
  )
}

export function Update({ m, apply, busy }: { m: Training; apply: () => void; busy: boolean }) {
  const count = m.history.length - 1
  const max = Math.ceil(Math.max(...m.history) * 2) / 2
  const points = m.history.map((v, i) => [(i * 480) / m.limit, 112 - (v * 112) / max])
  const { weight, grad, index } = m.sample
  return (
    <div className="panel update">
      <div className="line">
        <strong>Batch loss · {fmt(m.loss)}</strong>
        <small>
          Update {count} / {m.limit}
        </small>
      </div>
      <DataScroll label="Batch loss history">
        <svg
          viewBox="-44 -10 540 149"
          role="img"
          aria-label={`Batch loss: ${fmt(m.history[0])} initially, ${fmt(m.loss)} after ${count} updates.`}
        >
          {[0, 28, 56, 84, 112].map((y) => (
            <g key={y}>
              <path d={`M0 ${y}h480`} stroke="var(--line)" strokeDasharray="3 3" />
              <text x="-9" y={y + 4} textAnchor="end">
                {fmt(max * (1 - y / 112), 2)}
              </text>
            </g>
          ))}
          {[0, 3, 6, 9, 12].map((t) => (
            <text key={t} x={(480 * t) / m.limit} y="132" textAnchor="middle">
              {t}
            </text>
          ))}
          <polyline points={points.join(' ')} fill="none" stroke="var(--passage)" strokeWidth="2" />
          {points.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} fill="var(--passage)" r="4">
              <title>
                Step {i}: {fmt(m.history[i])}
              </title>
            </circle>
          ))}
        </svg>
      </DataScroll>
      <details>
        <summary>Loss values by step</summary>
        <ol start={0}>
          {m.history.map((value, i) => (
            <li key={i}>{fmt(value)}</li>
          ))}
        </ol>
      </details>
      <div className="line">
        <span>Layer 12 · {m.trainable.toLocaleString('en-US')} weights</span>
        <span>
          Mean P(positive): {pct(m.positiveHistory[0])}
          {count > 0 && ' → ' + pct(m.positiveHistory[count])}
        </span>
      </div>
      <div className="note">
        {count === m.limit ? (
          <>
            Final W[{index.join(', ')}] = {fmt(weight, 6)} · Revisit the similarity matrix to see the change.
          </>
        ) : (
          <>
            Next W[{index.join(', ')}] = {fmt(weight, 6)} − {m.lr} × ({fmt(grad, 5)}) →{' '}
            {fmt(weight - m.lr * grad, 6)}
          </>
        )}
      </div>
      <div className="line">
        <small>
          {count
            ? `${fmt(100 * (1 - m.loss / m.history[0]), 1)}% lower loss on this batch`
            : 'No updates applied yet'}
        </small>
        <button className="button primary" disabled={busy || count === m.limit} onClick={apply}>
          <Zap />
          {count === m.limit ? 'Run complete' : 'Apply update'}
        </button>
      </div>
    </div>
  )
}

export function DotProduct({ run, pair }: { run: Run; pair: number }) {
  const [page, setPage] = useState(0)
  return (
    <div className="panel dot-product">
      <div className="line">
        <strong>Query × P{pair + 1}</strong>
        <Pager label="Page" value={page} count={64} change={setPage} />
      </div>
      <DataScroll label="Vector products">
        <table>
          <thead>
            <tr>
              <th>Dimension</th>
              <th>Query</th>
              <th>Passage</th>
              <th>Product</th>
            </tr>
          </thead>
          <tbody>
            {run.traces[0].vector.slice(page * 6, page * 6 + 6).map((v, i) => {
              const j = page * 6 + i,
                p = run.traces[pair + 1].vector[j]
              return (
                <tr key={i}>
                  <td>{j + 1}</td>
                  <td>{fmt(v, 5)}</td>
                  <td>{fmt(p, 5)}</td>
                  <td>{fmt(p * v, 6)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </DataScroll>
      <div className="math-row">
        <span>Sum of all 384 products</span>
        <b>{fmt(run.scores[0][pair], 6)}</b>
      </div>
    </div>
  )
}

export function Rank({ run }: { run: Run }) {
  const sorted = run.scores[0].map((score, i) => ({ score, i })).sort((a, b) => b.score - a.score)
  return (
    <div className="panel rank">
      <strong className="query">Query</strong>
      <p dir="auto">
        <SampleText trace={run.traces[0]} />
      </p>
      {sorted.map(({ score, i }, j) => (
        <div className={j === 0 ? 'positive' : ''} key={i}>
          <b>#{j + 1}</b>
          <div>
            <small>
              P{i + 1}
              {j === 0 ? ' · Best match' : ''}
            </small>
            <div dir="auto">
              <SampleText trace={run.traces[i + 1]} />
            </div>
          </div>
          <code>{fmt(score)}</code>
        </div>
      ))}
    </div>
  )
}
