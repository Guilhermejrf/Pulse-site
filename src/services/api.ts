const baseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown; token?: string | null }

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, token, headers, ...init } = options
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!response.ok) {
    let message = 'Não foi possível concluir esta solicitação.'
    try {
      const data = (await response.json()) as { message?: string }
      message = data.message ?? message
    } catch {
      // A interface usa uma mensagem segura caso a API não envie JSON.
    }
    if (response.status === 401) window.dispatchEvent(new Event('pulse:unauthorized'))
    throw new ApiError(message, response.status)
  }

  if (response.status === 204) return undefined as T
  const payload = (await response.json()) as T | { data: T }
  return 'data' in (payload as object) ? (payload as { data: T }).data : (payload as T)
}
