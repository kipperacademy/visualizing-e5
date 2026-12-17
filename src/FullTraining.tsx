import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Database,
  Download,
  FileText,
  FolderOpen,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  Save,
  ScanSearch,
  Zap,
} from 'lucide-react'
import { request } from './api'
import { ModeHeading } from './Steps'
import { Modal } from './Modal'
import {
  Inspector,
  LossChart,
  count,
  labels,
  phases,
  type Phase,
  type Settings,
  type Snapshot,
} from './TrainingTrace'
import './full.css'

type Dataset = {
  id: string
  name: string
  task: string
  pairs: number
  size: number
  source: string
  ready: boolean
}
type Run = Snapshot & { history: number[] }
type State = { datasets: Dataset[]; models: string[]; run: Run | null }
type Action = (label: string, job: () => Promise<void>) => Promise<void>

function Setup({
  datasets,
  busy,
  download,
  start,
}: {
  datasets: Dataset[]
  busy: string
  download: (id: string, select: () => void) => void
  start: (settings: Settings) => void
}) {
  const [selected, select] = useState<string[]>(datasets.filter((d) => d.ready).map((d) => d.id))
  const [batchSize, batch] = useState(4)
  const [lr, rate] = useState(0.0001)
  const pairs = datasets.filter((d) => selected.includes(d.id)).reduce((total, d) => total + d.pairs, 0)
  return (
    <>
      <div className="full-intro">
        <h3>Start with random weights</h3>
        <p>
          Train the embedding tables and all 12 transformer layers on your CPU. Only the tokenizer and
          architecture come from E5 Small. The paper started from MiniLM instead.
        </p>
      </div>
      <section className="dataset-list full-card">
        <div className="line">
          <h3>
            <Database /> Training data
          </h3>
          <small>{count(pairs)} pairs selected</small>
        </div>
        <p>Download one or more public training splits. Checked datasets are shuffled together.</p>
        {datasets.map((d) => (
          <div className="dataset-row" key={d.id}>
            <label>
              <input
                type="checkbox"
                aria-label={'Use ' + d.name}
                disabled={!d.ready || !!busy}
                checked={selected.includes(d.id)}
                onChange={(e) =>
                  select(e.target.checked ? [...selected, d.id] : selected.filter((k) => k !== d.id))
                }
              />
              <span>
                <strong>{d.name}</strong>
                <small>{d.task}</small>
              </span>
            </label>
            <a href={d.source} target="_blank" rel="noreferrer" aria-label={d.name + ' source'}>
              <ArrowUpRight />
            </a>
            <div className="dataset-numbers">
              {count(d.pairs)} pairs<small>{(d.size / 1000000).toFixed(1)} MB</small>
            </div>
            {d.ready ? (
              <span className="downloaded">
                <Check />
                Downloaded
              </span>
            ) : (
              <button
                className="button"
                lang="pt-BR"
                disabled={!!busy}
                onClick={() => download(d.id, () => select((prev) => [...prev, d.id]))}
              >
                {busy === d.id ? (
                  <>
                    <LoaderCircle className="spin" />
                    Baixando…
                  </>
                ) : (
                  <>
                    <Download />
                    Baixar dataset
                  </>
                )}
              </button>
            )}
          </div>
        ))}
      </section>
      <section className="setup-options">
        <label>
          Pairs per batch
          <select value={batchSize} onChange={(e) => batch(+e.target.value)}>
            {[2, 4, 8, 16].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          SGD learning rate
          <select value={lr} onChange={(e) => rate(+e.target.value)}>
            {[0.00001, 0.0001, 0.0005, 0.001].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <button
          className="button primary"
          disabled={!!busy || !pairs}
          onClick={() => start({ datasets: selected, batchSize, lr })}
        >
          {busy === 'start' ? 'Initializing…' : 'Initialize model'}
          <ArrowRight />
        </button>
      </section>
      <p className="setup-hint">
        {pairs ? count(Math.floor(pairs / batchSize)) + ' full batches per epoch. ' : ''}You can pause after
        any step. Save a checkpoint (~470 MB) before stopping the server.
      </p>
    </>
  )
}

type LoopProps = { run: Snapshot | null; view: Phase; inspect: (p: Phase) => void }
export type TrainingProps = { nav: ReactNode; showPaper: () => void; blocked: boolean }

export function TrainingSidebar({
  nav,
  showPaper,
  run,
  view,
  inspect,
}: LoopProps & Pick<TrainingProps, 'nav' | 'showPaper'>) {
  return (
    <aside className="sidebar">
      {nav}
      <Loop run={run} view={view} inspect={inspect} />
      <div className="stats">
        <button className="line" onClick={showPaper}>
          <FileText />
          Lab vs. paper
          <ArrowUpRight />
        </button>
        <div className="line">
          Trainable<b>{run ? count(run.trainable) : '117.5M'}</b>
        </div>
        <div className="line">
          Layers<b>12 / 12</b>
        </div>
        <div className="line">
          Objective<b>InfoNCE</b>
        </div>
      </div>
    </aside>
  )
}

function Loop({ run, view, inspect }: LoopProps) {
  const reached = run ? phases.indexOf(run.phase) : -1
  return (
    <div className="steps loop-steps">
      <div className="line">
        <span className="eyebrow">Training loop</span>
        <select
          className="step-menu"
          aria-label="Training operation"
          value={view}
          disabled={!run}
          onChange={(e) => inspect(e.target.value as Phase)}
        >
          {phases.map((p, i) => (
            <option key={p} value={p} disabled={i > reached}>
              {i + 1} · {labels[p]}
            </option>
          ))}
        </select>
      </div>
      <ol>
        {phases.map((p, i) => (
          <li key={p} className={i <= reached ? 'done' : ''}>
            <button
              disabled={i > reached}
              aria-current={run && view === p ? 'step' : undefined}
              onClick={() => inspect(p)}
            >
              <span>{i <= reached ? <Check /> : i + 1}</span>
              {labels[p]}
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Library({
  models,
  active,
  resume,
  infer,
}: {
  models: string[]
  active: boolean
  resume: (name: string) => void
  infer: (name: string) => void
}) {
  return (
    <>
      <p>
        Files in <code>.e5-lab/models/</code> include all weights, loss history and training settings. Resume
        starts from the last completed update. If you saved mid-batch, that batch runs again. Only training
        requires the datasets.
      </p>
      {active && (
        <p>
          To resume a different model, close this dialog and choose <strong>New run</strong> first.
        </p>
      )}
      {models.map((name) => (
        <div key={name} className="model-file">
          <code>{name}</code>
          <div>
            <a className="link" href={'/api/full/models/' + encodeURIComponent(name)} download>
              <Download />
              Download
            </a>
            <button className="link" onClick={() => infer(name)}>
              <ScanSearch />
              Inference
            </button>
            {!active && (
              <button className="button" onClick={() => resume(name)}>
                Resume <ArrowRight />
              </button>
            )}
          </div>
        </div>
      ))}
    </>
  )
}

type Props = TrainingProps & { infer: (name: string) => void }

export function FullTraining({ nav, showPaper, blocked, infer }: Props) {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [models, setModels] = useState<string[]>([])
  const [run, setRun] = useState<Run | null>(null)
  const [view, setView] = useState<Phase>('batch')
  const [busy, setBusy] = useState('loading')
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState('')
  const [overlay, setOverlay] = useState<'new' | 'saved' | 'library' | null>(null)
  const [speed, setSpeed] = useState(1)
  const [duration, setDuration] = useState(20)
  const [target, playTo] = useState<number | null>(null)
  const playing = target !== null
  const [timestamps, setTimestamps] = useState<number[]>([])
  const maxPlaying = playing && speed === 0
  useEffect(() => {
    if (maxPlaying) setTimestamps([performance.now()])
  }, [maxPlaying])
  const elapsed = timestamps.length > 1 ? timestamps[timestamps.length - 1] - timestamps[0] : 0
  const updatesPerSecond = elapsed > 0 ? ((timestamps.length - 1) * 1000) / elapsed : 0

  function display(data: Run | null) {
    setRun(data)
    setView(data?.phase ?? 'batch')
  }
  function failure(e: unknown) {
    playTo(null)
    setError(
      e instanceof TypeError
        ? 'Connection lost. Check the local server and refresh the training state.'
        : (e as Error).message,
    )
  }
  const act: Action = async (label, job) => {
    setBusy(label)
    setError('')
    try {
      await job()
    } catch (e) {
      failure(e)
    } finally {
      setBusy('')
    }
  }
  useEffect(() => {
    const controller = new AbortController()
    queueMicrotask(async () => {
      const { signal } = controller
      if (signal.aborted) return
      try {
        const s = await request<State>('full', signal)
        if (signal.aborted) return
        setDatasets(s.datasets)
        setModels(s.models)
        display(s.run)
      } catch (e) {
        if (!signal.aborted) failure(e)
      } finally {
        if (!signal.aborted) setBusy('')
      }
    })
    return () => controller.abort()
  }, [refresh])

  function download(id: string, select: () => void) {
    void act(id, async () => {
      await request('full/download', undefined, { name: id })
      setDatasets((items) => items.map((d) => (d.id === id ? { ...d, ready: true } : d)))
      select()
    })
  }
  function start(body: Settings | { name: string }) {
    setOverlay(null)
    void act('start', async () => {
      display(await request<Run>('full/' + ('name' in body ? 'resume' : 'start'), undefined, body))
    })
  }
  function inspect(p: Phase) {
    playTo(null)
    setView(p)
  }
  function advance(wholeBatch: boolean) {
    if (!run || busy) return
    void act('advance', async () => {
      const next = await request<Snapshot>('full/advance', undefined, { version: run.version, wholeBatch })
      const history = next.step === run.step ? run.history : [...run.history, next.trace.loss!]
      if (maxPlaying) {
        const now = performance.now()
        setTimestamps((previous) => [...previous.slice(-10), now])
      }
      setRun({ ...next, history })
      setView(wholeBatch ? 'loss' : next.phase)
      if (target !== null && next.step >= target) playTo(null)
    })
  }
  // One request at a time. Max skips the teaching delays but still performs
  // the entire forward/backward/update loop for exactly one batch per request.
  useEffect(() => {
    if (!playing || busy || blocked || overlay) return
    if (maxPlaying) {
      advance(true)
      return
    }
    const timer = window.setTimeout(() => advance(false), 3000 / speed)
    return () => clearTimeout(timer)
  })

  function library() {
    playTo(null)
    setOverlay('library')
  }
  function save() {
    if (!run) return
    void act('save', async () => {
      const { name } = await request<{ name: string }>('full/save', undefined, { version: run.version })
      setModels([name, ...models])
      setOverlay('saved')
    })
  }
  function discard() {
    setOverlay(null)
    void act('discard', async () => {
      await request('full/discard', undefined, { version: run!.version })
      display(null)
    })
  }
  const status = playing ? 'Training' : run ? 'Paused' : 'Local CPU'
  return (
    <div className="app-workspace">
      <TrainingSidebar nav={nav} showPaper={showPaper} run={run} view={view} inspect={inspect} />
      <div className="workspace-main">
        <div className="page-content full">
          <div className="page-header">
            <div>
              <div className="model eyebrow">
                <i className={error ? 'offline' : busy && !playing ? 'pending' : ''} /> multilingual-e5-small
                · {status}
              </div>
              <ModeHeading mode="full" />
            </div>
            <div className="full-actions">
              {run && (
                <button className="button" disabled={!!busy || playing} onClick={() => setOverlay('new')}>
                  <RotateCcw />
                  New run
                </button>
              )}
              {models.length > 0 && (
                <button className="button" disabled={!!busy || playing} onClick={library}>
                  <FolderOpen />
                  Saved models ({models.length})
                </button>
              )}
              {run && (
                <button className="button primary" disabled={!!busy || playing} onClick={save}>
                  <Save />
                  {busy === 'save' ? 'Saving…' : 'Save model'}
                </button>
              )}
            </div>
          </div>
          {error && (
            <div className="training-error" role="alert">
              {error}{' '}
              <button
                className="link"
                onClick={() => {
                  setBusy('loading')
                  setError('')
                  setRefresh(refresh + 1)
                }}
              >
                Refresh run
              </button>
            </div>
          )}
          {busy === 'loading' && <p role="status">Reading local datasets and checkpoints…</p>}
          {run ? (
            <>
              <div className="run-info">
                <span>
                  {run.settings.datasets.map((key) => datasets.find((d) => d.id === key)?.name).join(' + ')}
                </span>
                <span>
                  Batch size {run.settings.batchSize} · SGD {run.settings.lr} · Dropout 10%
                </span>
              </div>
              <LossChart values={run.history} pending={run.phase === 'update' ? undefined : run.trace.loss} />
              <footer className="full-controls">
                <div className="play-controls">
                  <button
                    className="auto"
                    aria-label={playing ? 'Pause' : 'Auto-play'}
                    disabled={!playing && !!busy}
                    onClick={() =>
                      playTo(
                        playing
                          ? null
                          : duration === 0
                            ? (Math.floor(run.step / run.batches) + 1) * run.batches
                            : run.step + duration,
                      )
                    }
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
                      {[0.5, 1, 2, 4, 8, 0].map((v) => (
                        <option key={v} value={v}>
                          {v ? v + '×' : 'Max'}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <label>
                    <select
                      aria-label="Auto-play limit"
                      disabled={playing}
                      value={duration}
                      onChange={(e) => setDuration(+e.target.value)}
                    >
                      {[1, 10, 20, 100, 1000, 0].map((v) => (
                        <option key={v} value={v}>
                          {v ? v + (v === 1 ? ' update' : ' updates') : 'End of epoch'}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                </div>
                <div className="arrows">
                  <button className="button" disabled={!!busy || playing} onClick={() => advance(true)}>
                    <Zap />
                    Train 1 batch
                  </button>
                  <button
                    className="button primary"
                    disabled={!!busy || playing}
                    onClick={() => advance(false)}
                  >
                    Next step <ArrowRight />
                  </button>
                </div>
              </footer>
              <p className="speed-hint">
                {maxPlaying ? (
                  <strong>
                    {updatesPerSecond
                      ? `${updatesPerSecond.toFixed(2)} updates/s · ${(updatesPerSecond * run.settings.batchSize).toFixed(1)} pairs/s`
                      : 'Measuring training speed…'}{' '}
                    ·{' '}
                  </strong>
                ) : (
                  <>
                    {speed === 0
                      ? 'Max trains whole batches without delays.'
                      : 'Auto-play performs each operation. Choose Max for continuous batches.'}{' '}
                    {run.phase === 'update'
                      ? 'Batch complete. Next: build a batch.'
                      : 'Next: ' + labels[phases[phases.indexOf(run.phase) + 1]] + '.'}{' '}
                  </>
                )}
                {playing && 'Stopping at update ' + count(target) + '.'}
              </p>
              <Inspector key={refresh} run={run} view={view} showLoss={() => inspect('loss')} />
            </>
          ) : (
            busy !== 'loading' &&
            datasets.length > 0 && <Setup datasets={datasets} busy={busy} download={download} start={start} />
          )}
        </div>
      </div>
      {overlay === 'new' && (
        <Modal title="End the active run?" close={() => setOverlay(null)}>
          <p>
            The current weights and progress will be removed from memory. Save a model first if you want to
            return to it. Downloaded datasets and saved files stay on disk.
          </p>
          <button className="button primary" onClick={discard}>
            End run
          </button>
        </Modal>
      )}
      {(overlay === 'library' || overlay === 'saved') && (
        <Modal title={overlay === 'saved' ? 'Model saved' : 'Saved models'} close={() => setOverlay(null)}>
          <Library models={models} active={!!run} infer={infer} resume={(name) => start({ name })} />
        </Modal>
      )}
    </div>
  )
}
