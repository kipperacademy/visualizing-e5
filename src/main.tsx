import { StrictMode, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Expand,
  FileText,
  GraduationCap,
  Lightbulb,
  LoaderCircle,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  ScanSearch,
  Layers,
} from 'lucide-react'
import { ThemeSelector } from './ThemeSelector'
import './style.css'
import './responsive.css'
import { Overview } from './Overview'
import { examples, lessons, pad, type Input, type Run, type Stage } from './lessons'
import {
  Attention,
  Batch,
  DotProduct,
  Inputs,
  Loss,
  Matrix,
  ModeHeading,
  Pager,
  Pool,
  Rank,
  Tokens,
  Update,
} from './Steps'

import { FullTraining } from './FullTraining'
import { Modal } from './Modal'
import { hosted, request } from './api'
import { HostedTraining } from './HostedTraining'

type Mode = Stage | 'full'
type Overlay = 'details' | 'reset'
const stats = {
  pretrain: [
    ['Text pairs', '~1B'],
    ['Batch size', '32K'],
    ['Training steps', '30K'],
  ],
  finetune: [
    ['Labeled pairs', '~1.6M'],
    ['Data groups', '12'],
    ['Teacher', 'Cross-encoder'],
  ],
  inference: [
    ['Parameters', '118M'],
    ['Encoder layers', '12'],
    ['Dimensions', '384'],
  ],
}

function Paper({ stage }: { stage: Mode }) {
  return (
    <>
      <p>
        <strong>Multilingual E5 Text Embeddings: A Technical Report</strong>
        <br />
        Wang et al., 2024 · Section 2, Tables 1 & 2
      </p>
      <h3>1 · Weakly supervised pre-training</h3>
      <p>
        Starting from multilingual MiniLM, the authors train for 30K steps with batches of 32K pairs. They use
        InfoNCE with only in-batch negatives.
      </p>
      <details open={stage === 'pretrain'}>
        <summary>~1 billion pairs · Table 1</summary>
        <p>
          Wikipedia 150M, mC4 160M, Multilingual CC News 160M, NLLB 160M, Reddit 160M, S2ORC 50M,
          StackExchange 50M, xP3 80M, miscellaneous SBERT data 10M.
        </p>
      </details>
      <h3>2 · Supervised fine-tuning</h3>
      <p>
        Training continues on labeled pairs, adding mined hard negatives and knowledge distillation from a
        cross-encoder. The separate large-instruct recipe does not apply to E5-small.
      </p>
      <details open={stage === 'finetune'}>
        <summary>~1.6 million pairs · Table 2</summary>
        <p>
          MS MARCO Passage 500K, MS MARCO Document 70K, NQ/TriviaQA/SQuAD 220K, NLI 275K, ELI5 100K, NLLB
          100K, DuReader 86K, FEVER 70K, HotpotQA 70K, Quora 15K, Mr. TyDi 50K, MIRACL 40K.
        </p>
      </details>
      <h3>What runs here</h3>
      <p>
        Both lessons start independently from the released E5-small checkpoint. We use four illustrative
        pairs, no dropout and SGD on layer 12 only. Fine-tuning uses precomputed{' '}
        <a
          href="https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1"
          target="_blank"
          rel="noreferrer"
        >
          mMARCO teacher scores
        </a>{' '}
        and a 50/50 loss mix. These are teaching choices, not a reproduction of the training run.
      </p>
      <p>
        <strong>Full training</strong> is a separate experiment: the original tokenizer, random weights, all
        12 layers and the embedding tables, dropout, and InfoNCE on{' '}
        {hosted ? 'eight example pairs' : 'public training data'}. It does not reproduce the authors’ dataset
        mix, MiniLM initialization or teacher stage.
      </p>
      <div className="external">
        <a href="/methodology/" target="_blank" rel="noopener">
          Compare the lab and the paper <ArrowUpRight />
        </a>
        <a href="https://arxiv.org/pdf/2402.05672v1" target="_blank" rel="noreferrer">
          Open report PDF <ArrowUpRight />
        </a>
        <a href="https://huggingface.co/intfloat/multilingual-e5-small" target="_blank" rel="noreferrer">
          Model card <ArrowUpRight />
        </a>
      </div>
    </>
  )
}

function Lab({
  stage,
  switchTo,
  nav,
  showPaper,
  blocked,
  checkpoint,
  setCheckpoint,
  onDirtyChange,
}: {
  stage: Stage
  switchTo: (stage: Stage) => void
  nav: ReactNode
  showPaper: () => void
  blocked: boolean
  checkpoint: string
  setCheckpoint: (name: string) => void
  onDirtyChange: (dirty: boolean) => void
}) {
  const training = stage !== 'inference'
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [expanded, expand] = useState(false)
  const workspace = useRef<HTMLDialogElement>(null)
  const enlarge = useRef<HTMLButtonElement>(null)

  // Promote the inline visualizer to the top layer without resetting inspected tokens or coordinates.
  function toggleFocus() {
    const player = workspace.current!
    player.close()
    if (expanded) player.show()
    else player.showModal()
    expand(!expanded)
    enlarge.current?.focus({ preventScroll: true })
  }
  const [index, setIndex] = useState(0)
  const [pair, setPair] = useState(0)
  const [side, setSide] = useState(0)
  const [run, setRun] = useState<Run>()
  const [draft, setDraft] = useState<Input>(examples[0])
  const [models, setModels] = useState<string[]>(checkpoint ? [checkpoint] : [])
  const [modelError, setModelError] = useState('')
  const [busy, setBusy] = useState(training)
  const [error, setError] = useState<{ message: string; count: number } | null>(null)
  const [playing, play] = useState(false)
  const [speed, setSpeed] = useState(1)
  const abort = useRef<AbortController | null>(null)
  const steps = lessons(stage)
  const lesson = steps[index]
  const id = lesson.id
  const updates = (run?.training?.history.length ?? 1) - 1
  const last = index === steps.length - 1
  const edited = !examples.includes(draft)
  const dirty = edited || updates > 0 || (busy && !!run)
  useLayoutEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])
  const invalid = !draft.query.trim() || draft.passages.some((t) => !t.trim())

  async function load(count = 0, next = 0) {
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    setError(null)
    setBusy(true)
    try {
      const data = await request<Run>(
        training ? `training/${stage}?updates=${count}` : 'inference',
        controller.signal,
        training ? undefined : checkpoint ? { ...draft, checkpoint } : draft,
      )
      if (!controller.signal.aborted) {
        setRun(data)
        setIndex(next)
        if (!training) {
          setPair(0)
          setSide(0)
        }
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        setError({
          count,
          message:
            e instanceof TypeError
              ? hosted
                ? 'Could not reach E5 Lab. Check your connection and retry.'
                : 'Local API unavailable. Start the lab with ./start and retry.'
              : (e as Error).message,
        })
        play(false)
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  useEffect(() => {
    // Let StrictMode dispose its probe mount before starting the first request.
    const controller = new AbortController()
    const { signal } = controller
    queueMicrotask(() => {
      if (signal.aborted) return
      if (training) void load()
      else if (!hosted)
        void request<string[]>('full/models', signal)
          .then((names) => {
            if (!signal.aborted)
              setModels(checkpoint && !names.includes(checkpoint) ? [checkpoint, ...names] : names)
          })
          .catch(() => {
            if (!signal.aborted) setModelError('Could not list saved models. Check the local server.')
          })
    })
    return () => {
      controller.abort()
      abort.current?.abort()
    }
  }, [])

  function move(to: number, auto = false) {
    if (busy || (training && !run) || to < 0 || to >= steps.length) return
    if (!auto || to === steps.length - 1) play(false)
    if (id === 'input' && to > 0 && !run) {
      if (!invalid) void load(0, to)
    } else {
      setIndex(to)
      setError(null)
    }
  }
  function reset() {
    play(false)
    setOverlay(null)
    setIndex(0)
    setSide(0)
    setPair(0)
    setError(null)
    if (training && (updates || !run)) {
      setRun(undefined)
      void load()
    }
    if (!training) {
      setDraft(examples[0])
      setRun(undefined)
    }
  }
  function forward() {
    if (!last) move(index + 1)
    else if (stage === 'pretrain') switchTo('finetune')
    else if (training) switchTo('inference')
    else move(0)
  }
  useEffect(() => {
    if (!playing || busy || overlay || blocked || last) return
    const timer = window.setTimeout(() => move(index + 1, true), 8000 / speed)
    return () => clearTimeout(timer)
  })
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (overlay || blocked || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement
      if (target.matches('input,select,textarea,a') || e.defaultPrevented) return
      if (!target.closest('#content') && target !== document.body) return
      // Running inference sends text. Require explicit activation of Run or Auto-play.
      if (id === 'input' && !run) return
      if (e.key === 'ArrowLeft') move(index - 1)
      if (e.key === 'ArrowRight' && !last) move(index + 1)
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })

  const selector = ['tokenize', 'encode', 'pool'].includes(id)
  const paging = ['overview', 'loss', 'dot'].includes(id) || (selector && (training || side !== 0))
  const label = !training ? 'Passage' : id === 'loss' ? 'Query' : 'Pair'
  const count = run ? (training ? run.scores.length : run.scores[0].length) : 0
  const traceIndex = !training ? (side === 0 ? 0 : pair + 1) : pair + side * count
  const canPlay = !last && !busy && !error && !(id === 'input' && invalid) && (run || !training)
  function visual() {
    if (error)
      return (
        <div className="empty" role="alert">
          {error.message}
          <button className="button" onClick={() => (training ? load(error.count, index) : setError(null))}>
            {training ? 'Retry' : 'Edit inputs'}
          </button>
        </div>
      )
    if (id === 'input' && !busy)
      return (
        <Inputs
          draft={draft}
          change={(val) => {
            if (edited && examples.includes(val) && !window.confirm('Replace your texts with an example?'))
              return
            setDraft(val)
            setRun(undefined)
            play(false)
          }}
        />
      )
    if (!run || id === 'input')
      return (
        <div className="empty" role="status">
          <LoaderCircle className="spin" />
          {hosted ? 'Running multilingual-e5-small on the server…' : 'Running multilingual-e5-small locally…'}
        </div>
      )
    const trace = run.traces[traceIndex]
    switch (id) {
      case 'overview':
        return <Overview query={run.traces[pair]} passage={run.traces[pair + count]} />
      case 'batch':
        return <Batch run={run} pair={pair} setPair={setPair} />
      case 'tokenize':
        return <Tokens trace={trace} query={!side} />
      case 'encode':
        return <Attention trace={trace} />
      case 'pool':
        return <Pool trace={trace} />
      case 'matrix':
        return <Matrix run={run} pair={pair} setPair={setPair} />
      case 'loss':
        return <Loss run={run} pair={pair} />
      case 'update':
        return <Update m={run.training!} apply={() => load(updates + 1, index)} busy={busy} />
      case 'dot':
        return <DotProduct run={run} pair={pair} />
      case 'rank':
        return <Rank run={run} />
    }
  }

  const nextText =
    id === 'input'
      ? 'Run inference'
      : !last
        ? 'Next step'
        : !training
          ? 'Edit texts'
          : stage === 'pretrain'
            ? 'Fine-tuning'
            : 'Try inference'
  return (
    <>
      <div className="app-workspace">
        <aside className="sidebar">
          {nav}
          <div className="steps">
            <div className="line">
              <span className="eyebrow">Walkthrough</span>
              <select
                className="step-menu"
                aria-label="Walkthrough step"
                value={index}
                disabled={busy}
                onChange={(e) => move(+e.target.value)}
              >
                {steps.map((s, i) => (
                  <option key={s.id} value={i} disabled={!run && i > 0}>
                    {i < index ? '✓ ' : ''}
                    {pad(i + 1)} · {s.label}
                  </option>
                ))}
              </select>
              <button
                title="Restart walkthrough"
                aria-label="Restart walkthrough"
                className="icon"
                disabled={busy}
                onClick={() => (dirty ? setOverlay('reset') : reset())}
              >
                <RotateCcw />
              </button>
            </div>
            <ol>
              {steps.map((s, i) => (
                <li key={s.id} className={i < index ? 'done' : ''}>
                  <button
                    aria-current={i === index ? 'step' : undefined}
                    onClick={() => move(i)}
                    disabled={busy || (!run && i > 0)}
                  >
                    <span>{i < index ? <Check /> : i + 1}</span>
                    {s.label}
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="stats">
            <button className="line" onClick={showPaper}>
              <FileText />
              {training ? 'In the paper' : 'Model details'}
              <ArrowUpRight />
            </button>
            {stats[stage].map(([key, val]) => (
              <div className="line" key={key}>
                {key}
                <b>{val}</b>
              </div>
            ))}
          </div>
        </aside>
        <div className="workspace-main">
          <div className="page-content">
            <div className="page-header">
              <div>
                <div
                  className="model eyebrow"
                  title={'intfloat/multilingual-e5-small · ' + (hosted ? 'server CPU' : 'local CPU')}
                >
                  <i className={error ? 'offline' : busy ? 'pending' : ''} />
                  multilingual-e5-small
                </div>
                <ModeHeading mode={stage} />
              </div>
              {training ? (
                <div className="stages" role="group" aria-label="Training stage">
                  <button aria-pressed={stage === 'pretrain'} onClick={() => switchTo('pretrain')}>
                    <span>1</span>Pre-training
                  </button>
                  <button aria-pressed={stage === 'finetune'} onClick={() => switchTo('finetune')}>
                    <span>2</span>Fine-tuning
                  </button>
                </div>
              ) : models.length || checkpoint ? (
                <label className="model-choice">
                  Local inference
                  <select
                    aria-label="Inference model"
                    value={checkpoint}
                    disabled={busy}
                    onChange={(e) => {
                      setCheckpoint(e.target.value)
                      play(false)
                      setRun(undefined)
                      setIndex(0)
                      setError(null)
                    }}
                  >
                    <option value="">Original E5 weights</option>
                    {models.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <span className="local-info">
                  {hosted ? 'Server inference' : 'Local inference'} · Original weights
                </span>
              )}
            </div>
            {modelError && <p role="alert">{modelError}</p>}
            <dialog
              ref={workspace}
              open
              className="workspace"
              aria-label="Step visualizer"
              onCancel={(e) => {
                e.preventDefault()
                toggleFocus()
              }}
              onClick={(e) => {
                if (expanded && e.target === workspace.current) toggleFocus()
              }}
            >
              <div className="player">
                <div className={'canvas step-' + id}>
                  <div className="toolbar">
                    {paging && !!run && <Pager label={label} value={pair} count={count} change={setPair} />}
                    {selector && (
                      <div className="segmented" role="group" aria-label="Text to inspect">
                        {['Query', 'Passage', ...(stage === 'finetune' ? ['Hard negative'] : [])].map(
                          (s, i) => (
                            <button key={s} aria-pressed={side === i} onClick={() => setSide(i)}>
                              {s}
                            </button>
                          ),
                        )}
                      </div>
                    )}
                    <button
                      ref={enlarge}
                      className="icon enlarge"
                      title={expanded ? 'Exit focus mode (Esc)' : 'Focus mode'}
                      aria-label={expanded ? 'Exit focus mode' : 'Focus mode'}
                      onClick={toggleFocus}
                    >
                      {expanded ? <Minimize /> : <Expand />}
                    </button>
                  </div>
                  <div
                    className={'scene ' + (selector && side ? 'passage' : 'query')}
                    key={id + (selector ? traceIndex : '')}
                  >
                    {visual()}
                  </div>
                </div>
                <div className="explanation" aria-live="polite">
                  <div className="line">
                    <div className="counter">
                      Step {pad(index + 1)} <span>/ {pad(steps.length)}</span>
                      {updates > 0 && id !== 'update' && (
                        <span>
                          {' '}
                          · {updates} {updates === 1 ? 'update' : 'updates'}
                        </span>
                      )}
                    </div>
                    <button className="learn" onClick={() => setOverlay('details')}>
                      <Lightbulb />
                      Learn more
                    </button>
                  </div>
                  <h3>{lesson.title}</h3>
                  <p>{lesson.description}</p>
                </div>
                <footer>
                  <div className="play-controls">
                    <button
                      className="auto"
                      aria-label={playing ? 'Pause' : 'Auto-play'}
                      disabled={!canPlay}
                      aria-describedby={id === 'input' && !busy && !error ? 'input-notice' : undefined}
                      onClick={() => play(!playing)}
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
                        {[0.5, 1, 1.5, 2].map((v) => (
                          <option key={v} value={v}>
                            {v}×
                          </option>
                        ))}
                      </select>
                      <ChevronDown />
                    </label>
                  </div>
                  <div className="arrows">
                    <button className="button" onClick={() => move(index - 1)} disabled={index === 0 || busy}>
                      <ArrowLeft />
                      Back
                    </button>
                    <button
                      className="button primary"
                      aria-describedby={id === 'input' && !busy && !error ? 'input-notice' : undefined}
                      onClick={forward}
                      disabled={busy || !!error || (!run && training) || (id === 'input' && invalid)}
                    >
                      {nextText}
                      <ArrowRight />
                    </button>
                  </div>
                </footer>
              </div>
            </dialog>
          </div>
        </div>
      </div>
      {overlay === 'details' && (
        <Modal title={lesson.question} close={() => setOverlay(null)}>
          <p>{lesson.detail}</p>
          <div className="note">{lesson.formula}</div>
          {id === 'update' && run?.training && (
            <p>
              The L2 length of this layer’s gradient is{' '}
              <strong>{run.training.gradientNorm.toFixed(3)}</strong>. Multiplying by the learning rate (
              {run.training.lr}) gives a total step length of{' '}
              <strong>{(run.training.gradientNorm * run.training.lr).toFixed(5)}</strong> in weight space.
            </p>
          )}
        </Modal>
      )}
      {overlay === 'reset' && (
        <Modal title="Restart this lesson?" close={() => setOverlay(null)}>
          {training ? (
            <p>
              Discard {updates} lesson update{updates === 1 ? '' : 's'} and restore the original weights.
            </p>
          ) : (
            <p>Discard your texts and restore the first example.</p>
          )}
          <button className="button primary" onClick={reset}>
            Restart
          </button>
        </Modal>
      )}
    </>
  )
}

function launchMode(): Mode {
  const value = new URLSearchParams(location.search).get('mode')
  return value === 'finetune' || value === 'full' || value === 'inference' ? value : 'pretrain'
}

function App() {
  const [stage, setStage] = useState<Mode>(launchMode)
  const [model, setModel] = useState('')
  const [dirty, setDirty] = useState(false)
  const [overlay, setOverlay] = useState<'help' | 'paper' | null>(null)
  const entry = useRef<number>(history.state?.labEntry ?? 0)
  const jump = useRef(location.hash === '#content')

  useEffect(() => {
    if (!jump.current) return
    const frame = requestAnimationFrame(() => {
      const content = document.getElementById('content')
      content?.focus({ preventScroll: true })
      content?.scrollIntoView()
    })
    return () => cancelAnimationFrame(frame)
  }, [stage])

  function canLeave() {
    if (!dirty) return true
    const changes =
      stage === 'inference' ? 'your texts' : stage === 'full' ? 'this training replay' : 'lesson updates'
    return window.confirm(`Switching modes discards ${changes}. Continue?`)
  }
  function activate(mode: Mode) {
    jump.current = true
    setDirty(false)
    setOverlay(null)
    setStage(mode)
  }
  function switchTo(mode: Mode, name = '') {
    if (mode === stage || !canLeave()) return
    history.pushState({ labEntry: ++entry.current }, '', `/?mode=${mode}#content`)
    if (mode === 'inference') setModel(name)
    activate(mode)
  }
  useEffect(() => {
    // Number same-document entries, including ordinary fragment links, so a
    // canceled traversal can return to the exact entry without truncating Forward.
    function markEntry() {
      history.replaceState({ ...history.state, labEntry: entry.current }, '')
    }
    if (history.state?.labEntry == null) markEntry()
    function pop() {
      const mode = launchMode()
      const next = history.state?.labEntry ?? entry.current + 1
      if (mode !== stage && !canLeave()) {
        history.go(entry.current - next)
        return
      }
      entry.current = next
      if (history.state?.labEntry == null) markEntry()
      if (mode !== stage) activate(mode)
    }
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('popstate', pop)
    if (dirty) window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('popstate', pop)
      window.removeEventListener('beforeunload', warn)
    }
  }, [stage, dirty])
  const nav = (
    <nav aria-label="Mode">
      <button aria-pressed={stage === 'full'} onClick={() => switchTo('full')}>
        <Layers /> Full training
      </button>
      <button
        aria-pressed={stage === 'pretrain' || stage === 'finetune'}
        onClick={() => (stage === 'full' || stage === 'inference') && switchTo('pretrain')}
      >
        <GraduationCap /> Training
      </button>
      <button
        aria-pressed={stage === 'inference'}
        onClick={() => stage !== 'inference' && switchTo('inference')}
      >
        <ScanSearch /> Inference
      </button>
    </nav>
  )
  const shared = { nav, showPaper: () => setOverlay('paper'), blocked: !!overlay }
  return (
    <>
      <header className="brand-bar">
        <a className="brand" href="#content" aria-label="Kipper Academy · E5 Lab workspace">
          <img
            className="brand-logo night"
            src="/kipperdev-wordmark.png"
            alt=""
            width="783"
            height="248"
            loading="eager"
          />
          <img
            className="brand-logo ink"
            src="/kipperdev-wordmark-ink.png"
            alt=""
            width="783"
            height="248"
            loading="eager"
          />
        </a>
        <span className="lab-name">E5 Lab</span>
        <div className="right">
          <div className="academy-actions">
            <a
              className="academy-link"
              href="https://www.kipperacademy.com.br/?utm_source=e5%20lab"
              target="_blank"
              rel="noopener noreferrer"
              lang="pt-BR"
            >
              Aprenda na Kipper Academy <ArrowUpRight aria-hidden="true" />
            </a>
            <ThemeSelector />
          </div>
          <button className="button report" onClick={() => setOverlay('paper')} aria-label="Technical report">
            <BookOpen />
            <span>Technical report</span>
          </button>
          <button className="icon" aria-label="Help" onClick={() => setOverlay('help')}>
            <CircleHelp />
          </button>
        </div>
      </header>

      {stage === 'full' ? (
        hosted ? (
          <HostedTraining {...shared} onDirtyChange={setDirty} />
        ) : (
          <FullTraining {...shared} infer={(name) => switchTo('inference', name)} />
        )
      ) : (
        <Lab
          key={stage}
          stage={stage}
          switchTo={switchTo}
          {...shared}
          checkpoint={model}
          setCheckpoint={setModel}
          onDirtyChange={setDirty}
        />
      )}
      {overlay === 'help' && (
        <Modal title="Using E5 Lab" close={() => setOverlay(null)}>
          <p>
            Use the arrow keys or the walkthrough to navigate. Switch pairs with the chevrons in the diagram.
            Hover over the colored cells or focus a vector and use arrow keys to read its coordinates.
          </p>
          <p>
            <strong>Full training</strong> starts with random weights.{' '}
            {hosted
              ? 'Run 20 batches on the server, then replay each operation. For datasets, longer runs and saved models, use the local version.'
              : 'Download a dataset, then advance one operation or one batch at a time. Auto-play repeats real SGD updates. Save a model before stopping the local server.'}
          </p>
          <p>
            <strong>Training</strong> uses four example pairs and the real small model. Apply an update in the
            final step, then revisit earlier steps to see the new scores. Each stage is independent; switching
            modes or stages discards updates.
          </p>
          <p>
            <strong>Inference</strong>{' '}
            {hosted
              ? 'sends your inputs to the E5 Lab server for processing. Do not enter sensitive data. For private inference, run the lab locally.'
              : 'runs your own text locally using the original weights or a model you saved. Nothing you enter is sent to a remote service.'}
          </p>
          <button className="link" onClick={() => setOverlay('paper')}>
            Lab vs. paper <ArrowRight />
          </button>
        </Modal>
      )}
      {overlay === 'paper' && (
        <Modal title="Technical report" close={() => setOverlay(null)}>
          <Paper stage={stage} />
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
