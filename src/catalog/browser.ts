export class ApiError extends Error {
  constructor(readonly code: string, readonly status: number) { super(code) }
}

export async function api<Result>(path: string, init?: RequestInit): Promise<Result> {
  const response = await fetch(`/api/${path}`, { credentials: 'same-origin', cache: 'no-store', ...init })
  if (!response.ok) {
    const error = await response.json().catch(() => ({ code: 'server' })) as { code?: string }
    throw new ApiError(error.code ?? 'server', response.status)
  }
  return response.json() as Promise<Result>
}

export const payload = (method: string, data: unknown): RequestInit => ({
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
})

export const errorCode = (error: unknown) => error instanceof ApiError ? error.code : 'server'

export function storage(scope: 'local' | 'session', key: string, value?: string) {
  try {
    const target = scope === 'local' ? window.localStorage : window.sessionStorage
    if (value !== undefined) target.setItem(key, value)
    return target.getItem(key)
  } catch { return null }
}
