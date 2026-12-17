import { useState } from 'react'
import { FileText, MessageSquareText } from 'lucide-react'
import { fmt, type Trace } from './lessons'

// The side faces and fine grid are drawn separately so all twelve sheets
// stay crisp at any zoom level. The top face is an isometric 16×16 grid.
const plane = 'M-98 -3 L-7 -48 Q0 -51.5 7 -48 L98 -3 Q104 0 98 3 L7 48 Q0 51.5 -7 48 L-98 3 Q-104 0 -98 -3 Z'
const face =
  'M-101 0 Q-101 1.5 -98 3 L-7 48 Q0 51.5 7 48 L98 3 Q101 1.5 101 0 V5 Q101 6.5 98 8 L7 53 Q0 56.5 -7 53 L-98 8 Q-101 6.5 -101 5 Z'

function Encoder() {
  return (
    <div className="encoder">
      <svg viewBox="0 0 240 271" role="img" aria-label="The same 12-layer E5 encoder processes both inputs">
        <defs>
          <linearGradient id="tile" x1="0" y1="0" x2="0.85" y2="1">
            <stop stopColor="var(--encoder-highlight)" />
            <stop offset=".5" stopColor="var(--encoder-mid)" />
            <stop offset="1" stopColor="var(--encoder-highlight)" />
          </linearGradient>
          <linearGradient id="surface" x1="0" y1="0" x2=".85" y2="1">
            <stop stopColor="var(--encoder-light)" />
            <stop offset=".5" stopColor="var(--encoder-highlight)" />
            <stop offset="1" stopColor="var(--encoder-mid)" />
          </linearGradient>
          <linearGradient id="side">
            <stop stopColor="var(--primary-deep)" />
            <stop offset=".48" stopColor="var(--encoder-mid)" />
            <stop offset=".5" stopColor="var(--encoder-light)" />
            <stop offset=".53" stopColor="var(--primary)" />
            <stop offset="1" stopColor="var(--primary-deep)" />
          </linearGradient>
          <pattern id="lattice" width="12.5" height="6.25" patternUnits="userSpaceOnUse">
            <path d="M0 0L12.5 6.25 M0 6.25L12.5 0" stroke="var(--encoder-light)" strokeWidth=".7" />
          </pattern>
          <filter id="shadow" x="-50%" width="200%" y="-50%" height="200%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
        </defs>
        <g transform="translate(120 55)">
          <path
            d={plane}
            transform="translate(0 156)"
            fill="var(--primary)"
            opacity=".24"
            filter="url(#shadow)"
          />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`translate(0 ${(11 - i) * 13})`} strokeLinejoin="round">
              <path d={face} fill="url(#side)" stroke="var(--encoder-edge)" strokeWidth=".9" />
              <path
                d={plane}
                fill={i === 11 ? 'url(#surface)' : 'url(#tile)'}
                fillOpacity={i === 11 ? 1 : 0.79}
                stroke="var(--encoder-edge)"
                strokeWidth="1.3"
              />
              <path d={plane} fill="url(#lattice)" opacity={i === 11 ? 0.88 : 0.64} />
              <path
                d={plane}
                fill="none"
                stroke="var(--encoder-light)"
                transform="scale(.974 .96)"
                strokeWidth="1"
              />
              <path
                d="M-100 1L-7 47.5 Q0 51 7 47.5 L100 1"
                fill="none"
                stroke="var(--encoder-light)"
                strokeWidth="1.2"
              />
            </g>
          ))}
        </g>
      </svg>
      <div className="encoder-label">
        <strong>Shared encoder</strong>
        <span>12 transformer layers</span>
      </div>
    </div>
  )
}

function Wire({ out = false }: { out?: boolean }) {
  return (
    <svg
      className={'wire' + (out ? ' out' : '')}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M0 9 H19 C56 9 44 32 80 32 H100" vectorEffect="non-scaling-stroke" />
      <circle r="2.6" fill="currentColor" stroke="none">
        <animateMotion
          dur="2.7s"
          repeatCount="indefinite"
          path={out ? 'M100 32 H80 C44 32 56 9 19 9 H0' : 'M0 9 H19 C56 9 44 32 80 32 H100'}
        />
      </circle>
    </svg>
  )
}

function InputCard({ trace, query }: { trace: Trace; query: boolean }) {
  const Icon = query ? MessageSquareText : FileText
  return (
    <div className="flow-card input-card">
      <div className="card-top">
        <Icon size={17} />
        {query ? 'Query' : 'Passage'}
        <span className="language">{trace.language}</span>
      </div>
      <div className="sentence" dir="auto" lang={trace.language.toLowerCase()}>
        {trace.text}
      </div>
      <span className="port" />
    </div>
  )
}

export function VectorCard({ trace, query }: { trace: Pick<Trace, 'vector'>; query: boolean }) {
  const [dim, setDim] = useState<number | null>(null)
  return (
    <div className="flow-card vector-card">
      <span className="port" />
      <div className="card-top">
        {query ? 'Query' : 'Passage'} vector<span className="dimension">384D</span>
      </div>
      <div
        className="heatmap"
        tabIndex={0}
        role="slider"
        aria-label={`Inspect ${query ? 'query' : 'passage'} vector coordinates`}
        aria-valuemin={1}
        aria-valuemax={384}
        aria-valuenow={(dim ?? 0) + 1}
        aria-valuetext={`Dimension ${(dim ?? 0) + 1} of 384: ${fmt(trace.vector[dim ?? 0], 5)}`}
        onFocus={() => setDim((i) => i ?? 0)}
        onBlur={() => setDim(null)}
        onMouseLeave={(e) => {
          if (!e.currentTarget.matches(':focus')) setDim(null)
        }}
        onKeyDown={(e) => {
          const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -48, ArrowDown: 48 }[e.key]
          let next = dim ?? 0
          if (e.key === 'Home') next = 0
          else if (e.key === 'End') next = 383
          else if (offset) next = Math.max(0, Math.min(383, next + offset))
          else return
          e.preventDefault()
          e.stopPropagation()
          setDim(next)
        }}
      >
        {trace.vector.map((v, i) => (
          <span
            key={i}
            onPointerEnter={() => setDim(i)}
            onClick={() => setDim(i)}
            className={dim === i ? 'chosen' : ''}
            style={{
              background: `color-mix(in srgb, var(--vector-high) ${Math.max(7, Math.min(100, 46 + v * 650))}%, var(--vector-low))`,
            }}
          />
        ))}
      </div>
      {dim !== null && (
        <div className="dimension-tip">
          Dimension {dim + 1} · {fmt(trace.vector[dim], 5)}
        </div>
      )}
    </div>
  )
}

export function Overview({ query, passage }: { query: Trace; passage: Trace }) {
  return (
    <div className="overview">
      {[query, passage].map((trace, i) => (
        <div key={i} className={'flow-row ' + (i === 0 ? 'query' : 'passage')}>
          <InputCard trace={trace} query={i === 0} />
          <Wire />
          <div />
          <Wire out />
          <VectorCard trace={trace} query={i === 0} />
        </div>
      ))}
      <Encoder />
    </div>
  )
}
