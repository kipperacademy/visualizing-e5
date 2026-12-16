import { useState } from 'react'
import { ArrowRight, FileText, MessageSquareText } from 'lucide-react'
import { fmt, pct } from './lessons'
import { Pager } from './Steps'
import { VectorCard } from './Overview'

export const phases = ['batch', 'encode', 'loss', 'backward', 'update'] as const
export type Phase = (typeof phases)[number]
export const labels = {
  batch: 'Build a batch',
  encode: 'Encode texts',
  loss: 'Compute loss',
  backward: 'Backpropagate',
  update: 'Update weights',
}
export type Settings = { datasets: string[]; batchSize: number; lr: number }
export type Snapshot = {
  settings: Settings
  version: string
  step: number
  batches: number
  trainable: number
  phase: Phase
  trace: {
    epoch: number
    batch: number
    rows: { query: string; passage: string; source: string }[]
    tokens: string[][]
    // Each operation adds its own fields. The inspector only opens completed phases.
    vectors?: number[][]
    scores?: number[][]
    loss?: number
    terms?: number[]
    temperature?: number
    probabilities?: number[][]
    norms?: number[]
    sample?: { coord: number[]; before: number; grad: number; after?: number }
  }
}
type Trace = Snapshot['trace']
export const count = (v: number) => v.toLocaleString('en-US')

export function LossChart({ values, pending }: { values: number[]; pending?: number }) {
  const [focus, setFocus] = useState<number | null>(null)
  const n = values.length
  const ix = Math.min(focus ?? n - 1, n - 1)
  const recent = values.slice(-10)
  const preview = focus === null && pending !== undefined
  const displayed = preview ? pending : values[ix]
  const max = Math.max(1, Math.ceil(values.reduce((a, b) => Math.max(a, b), 0)))
  const x = (i: number) => (100 * i) / Math.max(n - 1, 1)
  const y = (i: number) => 100 * (1 - values[i] / max)
  // Bound SVG complexity on long runs. Keep the exact history for inspection.
  const stride = Math.max(1, Math.ceil(n / 800))
  const points = []
  for (let i = 0; i < n - 1; i += stride) {
    let sum = 0
    const end = Math.min(i + stride, n - 1)
    for (let k = i; k < end; k++) sum += values[k]
    points.push([x(i), 100 * (1 - sum / ((end - i) * max))])
  }
  if (n) points.push([x(n - 1), y(n - 1)])
  return (
    <section className="training-chart full-card" aria-label="Loss history">
      <div className="loss-summary">
        <div>
          <span className="eyebrow">
            {preview ? 'Batch loss' : focus === null ? 'Training loss' : 'Update ' + count(ix + 1)}
          </span>
          <strong>{displayed !== undefined ? fmt(displayed) : '—'}</strong>
        </div>
        <div className="line">
          Updates <b>{count(n)}</b>
        </div>
        <div className="line">
          Last {recent.length || 10} avg{' '}
          <b>{n ? fmt(recent.reduce((a, b) => a + b, 0) / recent.length) : '—'}</b>
        </div>
      </div>
      <div className="loss-plot">
        {[0, 1, 2, 3, 4].map((j) => (
          <div className="grid-rule" style={{ top: 25 * j + '%' }} key={j}>
            <span>{+((max * (4 - j)) / 4).toFixed(2)}</span>
          </div>
        ))}
        {n === 0 ? (
          <span className="await-loss">Each update adds one point.</span>
        ) : (
          <div
            className="plot-interaction"
            tabIndex={0}
            role="slider"
            aria-label="Loss by update"
            aria-valuemin={1}
            aria-valuemax={n}
            aria-valuenow={ix + 1}
            aria-valuetext={'Update ' + (ix + 1) + ': ' + fmt(values[ix])}
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect()
              setFocus(
                Math.max(0, Math.min(n - 1, Math.round(((e.clientX - box.left) / box.width) * (n - 1)))),
              )
            }}
            onPointerLeave={() => setFocus(null)}
            onBlur={() => setFocus(null)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault()
                setFocus(Math.max(0, Math.min(n - 1, ix + (e.key === 'ArrowRight' ? 1 : -1))))
              }
            }}
          >
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="loss-fill" x2="0" y2="1">
                  <stop stopColor="currentColor" stopOpacity=".23" />
                  <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon points={[[0, 100], ...points, [x(n - 1), 100]].join(' ')} fill="url(#loss-fill)" />
              <polyline
                points={points.join(' ')}
                vectorEffect="non-scaling-stroke"
                strokeWidth="2"
                strokeLinejoin="round"
                fill="none"
                stroke="currentColor"
              />
            </svg>
            <i style={{ left: x(ix) + '%', top: y(ix) + '%' }} />
          </div>
        )}
        <div className="plot-axis">
          <span>{n ? '1' : '0'}</span>
          <span>{stride > 1 ? 'Avg per ' + count(stride) + ' updates' : 'Update'}</span>
          <span>{n > 1 ? count(n) : ''}</span>
        </div>
      </div>
    </section>
  )
}

function Pair({ trace, pair }: { trace: Trace; pair: number }) {
  const row = trace.rows[pair]
  return (
    <div className="training-pair">
      {[row.query, row.passage].map((value, i) => {
        const tokens = trace.tokens[pair + i * trace.rows.length]
        return (
          <div key={i} className={i ? 'passage' : 'query'}>
            <div className="card-top">
              {i ? <FileText /> : <MessageSquareText />}
              {i ? 'Passage' : 'Query'} {pair + 1}
              <small>{row.source}</small>
            </div>
            <p dir="auto">{value}</p>
            <details>
              <summary>{tokens.length} input tokens</summary>
              <code>{tokens.join(' ')}</code>
            </details>
          </div>
        )
      })}
    </div>
  )
}

function Forward({ trace, pair }: { trace: Trace; pair: number }) {
  return (
    <>
      <div className="training-pair">
        {[0, 1].map((i) => (
          <div key={i} className={i ? 'passage' : 'query'}>
            <VectorCard query={!i} trace={{ vector: trace.vectors![i * trace.rows.length + pair] }} />
          </div>
        ))}
      </div>
      <div className="formula">
        Cosine for Q{pair + 1} · P{pair + 1} = {fmt(trace.scores![pair][pair], 6)}
      </div>
    </>
  )
}

function Calculation({ trace, pair }: { trace: Trace; pair: number }) {
  const probs = trace.probabilities![pair]
  const terms = trace.terms!
  const t = trace.temperature!
  return (
    <div className="calculation">
      <div className="probabilities">
        <div className="prob-line muted">
          <b>Q{pair + 1}</b>
          <span>Cosine</span>
          <span>÷ {t}</span>
          <span>Softmax</span>
        </div>
        {trace.scores![pair].map((score, i) => (
          <div
            key={i}
            className={'prob-line ' + (i === pair ? 'positive-row' : '')}
            title={trace.rows[i].passage}
          >
            <b>P{i + 1}</b>
            <span>{fmt(score)}</span>
            <span>{fmt(score / t, 2)}</span>
            <span>
              <i style={{ width: probs[i] * 100 + '%' }} />
              {pct(probs[i])}
            </span>
          </div>
        ))}
      </div>
      <div className="calculation-summary">
        <p>
          Positive{' '}
          <strong>
            Q{pair + 1} → P{pair + 1}
          </strong>
        </p>
        <code>
          −ln({Math.exp(-terms[pair]).toPrecision(5)}) ≈ {fmt(terms[pair])}
        </code>
        <p>Mean over {terms.length} queries</p>
        <code>
          ({terms.map((v) => fmt(v, 3)).join(' + ')}) / {terms.length}
        </code>
        <strong>InfoNCE ≈ {fmt(trace.loss!, 6)}</strong>
        <p>
          Equal scores would give ln({terms.length}) ≈ {fmt(Math.log(terms.length))}.
        </p>
      </div>
    </div>
  )
}

function Gradients({ values }: { values: number[] }) {
  return (
    <div className="gradients">
      {values.map((v, i) => (
        <div key={i} title={'Gradient norm: ' + v}>
          <span>{fmt(v, 2)}</span>
          <i style={{ height: (90 * v) / (Math.max(...values) || 1) + 'px' }} />
          <b>{i ? 'L' + i : 'Emb'}</b>
        </div>
      ))}
    </div>
  )
}

function Update({ run }: { run: Snapshot }) {
  const s = run.trace.sample!
  return (
    <>
      <div className="formula">Layer 1 · output projection [{s.coord.join(', ')}]</div>
      <div className="sgd">
        <div>
          Before <code>{fmt(s.before, 9)}</code>
        </div>
        <span>−</span>
        <div>
          Rate × gradient{' '}
          <code>
            {run.settings.lr} × {fmt(s.grad, 7)}
          </code>
        </div>
        <span>≈</span>
        <div>
          After <code>{fmt(s.after!, 9)}</code>
        </div>
      </div>
    </>
  )
}

export function Inspector({ run, view, showLoss }: { run: Snapshot; view: Phase; showLoss: () => void }) {
  const [pair, select] = useState(0)
  const trace = run.trace
  const descriptions = {
    batch:
      'Each query has one matching passage. The rest of the batch acts as negatives. Open the token list to see the prefix and the first 64 tokens, including special tokens.',
    encode:
      'The same 12 layers encode both inputs. Mean pooling and normalization give two unit vectors. Their dot product measures similarity.',
    loss: 'Divide each cosine by the temperature to get a logit. Softmax converts logits to probabilities: exp(logit) / Σ exp(logits). A lower probability for the correct passage means a higher loss.',
    backward:
      'Backpropagation computes a gradient for every trainable tensor. The bars show its combined L2 norm in the embedding tables and each layer. No weights change until the SGD update.',
    update:
      'SGD subtracts the learning rate times the gradient from each weight. Inspect one changed weight below. The chart records the loss measured before this update, not a score on the next batch.',
  }
  return (
    <section className="inspector full-card">
      <div className="line">
        <div>
          <div className="eyebrow">
            Epoch {trace.epoch} · Batch {count(trace.batch)} / {count(run.batches)}
          </div>
          <h2>{labels[view]}</h2>
        </div>
        {view === 'backward' || view === 'update' ? (
          <button className="link" onClick={showLoss}>
            View loss <ArrowRight />
          </button>
        ) : (
          <Pager
            label={view === 'loss' ? 'Query' : 'Pair'}
            value={pair}
            count={trace.rows.length}
            change={select}
          />
        )}
      </div>
      <p>{descriptions[view]}</p>
      {view === 'batch' && <Pair trace={trace} pair={pair} />}
      {view === 'encode' && <Forward trace={trace} pair={pair} />}
      {view === 'loss' && <Calculation trace={trace} pair={pair} />}
      {view === 'backward' && <Gradients values={trace.norms!} />}
      {view === 'update' && <Update run={run} />}
    </section>
  )
}
