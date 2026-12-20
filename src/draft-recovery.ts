import { draftSchema } from './model'
import type { Draft } from './model'

type DraftBackup = { version: string; draft: Draft }

export function readDraftBackup(id: string): DraftBackup | null {
  try {
    const stored = sessionStorage.getItem('shorty:draft:' + id)
    if (!stored) return null
    const { version, draft } = JSON.parse(stored)
    const parsed = draftSchema.safeParse(draft)
    return typeof version === 'string' && parsed.success ? { version, draft: parsed.data } : null
  } catch {
    return null
  }
}

export function writeDraftBackup(id: string, backup: DraftBackup | null) {
  try {
    const key = 'shorty:draft:' + id
    if (backup) sessionStorage.setItem(key, JSON.stringify(backup))
    else sessionStorage.removeItem(key)
  } catch {
    // Unsaved edits remain in the open editor when browser storage is unavailable.
  }
}
