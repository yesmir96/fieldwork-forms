import type { Errors } from './model'

export class ApiError extends Error {
  constructor(public status: number, message: string, public errors?: Errors, public code?: string) {
    super(message)
  }
}

export async function api<T>(path: string, method = 'GET', data?: unknown, version?: string): Promise<T> {
  const response = await fetch('/api' + path, {
    method,
    headers: {
      ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(version === undefined ? {} : { 'X-Form-Version': version }),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  })
  const result = await response.json()
  if (!response.ok) throw new ApiError(response.status, result.message || 'Try again.', result.errors, result.code)
  return result
}

export function message(error: unknown) {
  return error instanceof ApiError ? error.message : 'Couldn’t connect. Try again.'
}
