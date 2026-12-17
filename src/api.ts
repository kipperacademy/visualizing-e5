/// <reference types="vite/client" />
import type { Trace } from './lessons'

export const hosted = import.meta.env.MODE === 'hosted'

type PackedTrace = Omit<Trace, 'hidden' | 'attention'> & { hidden: string; attention: string[] }

function decodeMatrix(encoded: string, rows: number, columns: number): number[][] {
  const raw = atob(encoded)
  if (raw.length !== rows * columns * 4) throw new Error('Incomplete training data. Please retry.')
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  const view = new DataView(bytes.buffer)
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, col) => view.getFloat32((row * columns + col) * 4, true)),
  )
}

function decodeTrace(trace: PackedTrace): Trace {
  const n = trace.tokens.length
  return {
    ...trace,
    hidden: decodeMatrix(trace.hidden, n, trace.vector.length),
    attention: trace.attention.map((layer) => decodeMatrix(layer, n, n)),
  }
}

export async function request<T>(path: string, signal?: AbortSignal, body?: unknown): Promise<T> {
  const compact = hosted && body === undefined && path.startsWith('training/')
  if (compact) path += (path.includes('?') ? '&' : '?') + 'encoding=f32le'
  const response = await fetch('/api/' + path, {
    signal,
    ...(body !== undefined && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
  if (!response.ok) {
    const detail = (await response.json().catch(() => ({}))).detail
    throw new Error(
      typeof detail === 'string'
        ? detail
        : hosted
          ? 'The model could not run. Please try again.'
          : 'The local model could not run. Check the terminal, then retry.',
    )
  }
  const data = await response.json()
  // Older servers can ignore the opt-in query and return an ordinary Run.
  if (compact && data.encoding === 'f32le') {
    data.traces = data.traces.map(decodeTrace)
    delete data.encoding
  }
  return data
}
