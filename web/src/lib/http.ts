import { NextResponse } from 'next/server'

export function ok<T>(data: T) {
  return NextResponse.json(data)
}

export function fail(status: number, message: string) {
  return NextResponse.json({ error: message }, { status })
}

export function serverError(where: string, err: unknown) {
  console.error(`[${where}]`, err)
  return fail(500, 'internal error')
}
