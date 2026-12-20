import type { Draft } from './model'

type DraftHistory = {
  past: Draft[]
  present: Draft
  future: Draft[]
  group: string | null
}

type DraftAction =
  | { type: 'edit'; update: Partial<Draft>; group?: string }
  | { type: 'reset'; draft: Draft }
  | { type: 'end-edit' }
  | { type: 'undo' }
  | { type: 'redo' }

const historyLimit = 100

export function createDraftHistory(draft: Draft): DraftHistory {
  return { past: [], present: draft, future: [], group: null }
}

export function updateDraftHistory(history: DraftHistory, action: DraftAction): DraftHistory {
  switch (action.type) {
    case 'reset':
      return createDraftHistory(action.draft)
    case 'edit': {
      const present = { ...history.present, ...action.update }
      if (
        present.title === history.present.title &&
        present.description === history.present.description &&
        present.questions === history.present.questions &&
        present.thankYou === history.present.thankYou
      ) return history

      const group = action.group ?? null
      const continuingEdit = group !== null && group === history.group
      const past = continuingEdit
        ? history.past
        : [...history.past.slice(1 - historyLimit), history.present]
      return { past, present, future: [], group }
    }
    case 'end-edit':
      return history.group === null ? history : { ...history, group: null }
    case 'undo': {
      const present = history.past.at(-1)
      if (!present) return history
      return {
        past: history.past.slice(0, -1),
        present,
        future: [history.present, ...history.future],
        group: null,
      }
    }
    case 'redo': {
      const [present, ...future] = history.future
      if (!present) return history
      return { past: [...history.past, history.present], present, future, group: null }
    }
  }
}
