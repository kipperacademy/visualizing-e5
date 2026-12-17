import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, LoaderCircle, Pause, Play, RotateCcw, Zap } from 'lucide-react'
import examples from '../examples.json'
import { request } from './api'
import { TrainingSidebar, type TrainingProps } from './FullTraining'
import { Inspector, LossChart, phases, type Phase, type Snapshot } from './TrainingTrace'
import { ModeHeading, Pager } from './Steps'

const pairs = [...examples.pretrain, ...examples.finetune]

type Props = TrainingProps & { onDirtyChange: (dirty: boolean) => void }

export function HostedTraining({ nav, showPaper, blocked, onDirtyChange }: Props) {
  const [lr, setRate] = useState(0.0001)
  const [sample, setSample] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [steps, setSteps] = useState<Snapshot[]>([])
  const [position, setPosition] = useState(0)
  const [playing, play] = useState(false)
  const [speed, setSpeed] = useState(1)
  const index = Math.floor(position / phases.length)
  const view = phases[position % phases.length]
  const run = steps[index] ?? null
  const last = steps.length * phases.length - 1

  const controller = useRef<AbortController | null>(null)
  const dirty = busy || !!run
  useLayoutEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])
  useEffect(() => () => controller.current?.abort(), [])

  async function train() {
    const job = new AbortController()
    controller.current = job
    setBusy(true)
    setError('')
    try {
      const result = await request<Snapshot[]>('exercise', job.signal, { lr })
      if (job.signal.aborted) return
      setPosition(0)
      setSteps(result)
    } catch (e) {
      if (job.signal.aborted) return
      setError(
        e instanceof TypeError ? 'Connection lost. Check your connection and retry.' : (e as Error).message,
      )
    } finally {
      if (!job.signal.aborted) setBusy(false)
    }
  }

  // The request trains the entire run. Playback only changes the inspected snapshot.
  function seek(batch: number, phase: Phase) {
    play(false)
    setPosition(batch * phases.length + phases.indexOf(phase))
  }
  useEffect(() => {
    if (!playing || blocked) return
    const timer = window.setTimeout(() => {
      setPosition(position + 1)
      if (position + 1 === last) play(false)
    }, 3000 / speed)
    return () => clearTimeout(timer)
  }, [position, last, playing, blocked, speed])

  return (
    <div className="app-workspace">
      <TrainingSidebar
        nav={nav}
        showPaper={showPaper}
        run={run}
        view={view}
        inspect={(p) => seek(index, p)}
      />
      <div className="workspace-main">
        <div className="page-content full">
          <div className="page-header">
            <div>
              <div className="model eyebrow">
                <i className={error ? 'offline' : busy ? 'pending' : ''} /> multilingual-e5-small ·{' '}
                {busy ? 'Training' : run ? 'Replay' : 'Server CPU'}
              </div>
              <ModeHeading mode="full" />
            </div>
            <div className="full-actions">
              {run && (
                <button
                  className="button"
                  onClick={() => {
                    play(false)
                    setSteps([])
                    setPosition(0)
                  }}
                >
                  <RotateCcw /> New run
                </button>
              )}
            </div>
          </div>
          {run ? (
            <>
              <div className="run-info">
                <span>
                  Replay · Update {index + 1} of {steps.length}
                </span>
                <span>
                  Batch size {run.settings.batchSize} · SGD {run.settings.lr} · Dropout 10%
                </span>
              </div>
              <LossChart values={steps.map((s) => s.trace.loss!)} selected={index} />
              <footer className="full-controls">
                <div className="play-controls">
                  <button
                    className="auto"
                    aria-label={playing ? 'Pause' : 'Auto-play'}
                    onClick={() => {
                      if (position === last) setPosition(0)
                      play(!playing)
                    }}
                  >
                    {playing ? <Pause /> : <Play />}
                    <span>{playing ? 'Pause' : 'Auto-play'}</span>
                  </button>
                  <label>
                    <select
                      aria-label="Playback speed"
                      value={speed}
                      onChange={(e) => setSpeed(+e.target.value)}
                    >
                      {[0.5, 1, 2, 4, 8].map((v) => (
                        <option key={v} value={v}>
                          {v}×
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <label>
                    <select
                      aria-label="Inspect update"
                      value={index}
                      onChange={(e) => seek(+e.target.value, view)}
                    >
                      {steps.map((s, i) => (
                        <option key={i} value={i}>
                          Update {s.step}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                </div>
                <div className="arrows">
                  <button
                    className="button"
                    disabled={!position}
                    onClick={() => {
                      play(false)
                      setPosition(position - 1)
                    }}
                  >
                    <ArrowLeft /> Back
                  </button>
                  <button
                    className="button primary"
                    onClick={() => {
                      play(false)
                      setPosition(position === last ? 0 : position + 1)
                    }}
                  >
                    {position === last ? 'Replay' : 'Next step'} <ArrowRight />
                  </button>
                </div>
              </footer>
              <p className="speed-hint">
                Training complete. Replay the five operations of each update or jump to any point using the
                update selector.
              </p>
              <Inspector run={run} view={view} showLoss={() => seek(index, 'loss')} />
            </>
          ) : (
            <>
              <div className="full-intro">
                <h3>Start with random weights</h3>
                <p>
                  Train all 12 layers and the embedding tables on the server. The model sees eight
                  multilingual pairs in batches of four. After 10 passes through the data, inspect the loss,
                  gradients and weight changes for every batch.
                </p>
              </div>
              <section className="full-card inspector">
                <div className="line">
                  <h3>Training pairs</h3>
                  <Pager label="Pair" value={sample} count={pairs.length} change={setSample} />
                </div>
                <p>
                  Each query has one correct match. The three other passages in its batch act as negatives.
                </p>
                <div className="training-pair">
                  {(['query', 'passage'] as const).map((key) => (
                    <div key={key} className={key}>
                      <div className="card-top">
                        {key === 'query' ? 'Query' : 'Passage'} <small>{pairs[sample][key][0]}</small>
                      </div>
                      <p lang={pairs[sample][key][0].toLowerCase()}>{pairs[sample][key][1]}</p>
                    </div>
                  ))}
                </div>
                <div className="setup-options">
                  <label>
                    Learning rate
                    <select disabled={busy} value={lr} onChange={(e) => setRate(+e.target.value)}>
                      {[0.0001, 0.0005, 0.001].map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="button primary" disabled={busy} onClick={train}>
                    {busy ? (
                      <>
                        <LoaderCircle className="spin" /> Training…
                      </>
                    ) : (
                      <>
                        <Zap /> Train 20 batches
                      </>
                    )}
                  </button>
                </div>
              </section>
              {busy && (
                <p className="setup-hint" role="status">
                  Running 20 SGD updates. Stay on this page while the model trains.
                </p>
              )}
              {error && (
                <p className="training-error" role="alert">
                  {error}
                </p>
              )}
              <p className="setup-hint">
                This exercise keeps the calculations, not the weights.{' '}
                <a
                  href="https://github.com/kipperacademy/visualizing-e5#readme"
                  target="_blank"
                  rel="noreferrer"
                >
                  Run locally
                </a>{' '}
                to download datasets, train for longer and save models.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
