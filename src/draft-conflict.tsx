import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ApiError, api, message } from './api'
import { editorQuestionType, isChoice, thankYouText, types } from './model'
import type { Draft, Form } from './model'

function DraftSummary({ label, draft }: { label: string; draft: Draft }) {
  const thankYou = thankYouText(draft)
  return (
    <details>
      <summary>{label}</summary>
      <dl>
        <dt>Title</dt><dd>{draft.title || 'Untitled form'}</dd>
        {draft.description && <><dt>Description</dt><dd>{draft.description}</dd></>}
        <dt>Questions</dt>
        <dd>{draft.questions.length ? <ol>{draft.questions.map(question => (
          <li key={question.id}>
            <strong>{question.label || 'Untitled question'}</strong>
            <p>{types[editorQuestionType(question.type)]}{question.required ? ' · Required' : ''}</p>
            {isChoice(question.type) && <ul>{question.options.map((option, index) => (
              <li key={index}>{option || 'Blank option'}</li>
            ))}</ul>}
          </li>
        ))}</ol> : 'No questions'}</dd>
        <dt>Thank you</dt><dd>{thankYou.title}<br />{thankYou.message}</dd>
      </dl>
    </details>
  )
}

export function DraftConflict({ id, draft, onUseSaved, onReplace, onClose }: {
  id: string
  draft: Draft
  onUseSaved: (latest: Form) => void
  onReplace: (version: string) => Promise<void>
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [latest, setLatest] = useState<Form | null>(null)
  const [failure, setFailure] = useState('')
  const [request, setRequest] = useState(0)
  const [replacing, setReplacing] = useState(false)

  useLayoutEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  useEffect(() => {
    let active = true
    api<Form>('/forms/' + id).then(form => {
      if (active) setLatest(form)
    }).catch(error => {
      if (active) setFailure(message(error))
    })
    return () => { active = false }
  }, [id, request])

  function reloadSavedDraft() {
    setFailure('')
    setLatest(null)
    setRequest(count => count + 1)
  }

  async function replaceSavedDraft() {
    if (!latest || replacing) return
    setReplacing(true)
    setFailure('')
    try {
      await onReplace(latest.updatedAt)
      dialog.current?.close()
    } catch (error) {
      if (error instanceof ApiError && error.code === 'draft_conflict') setLatest(null)
      setFailure(message(error))
    } finally {
      setReplacing(false)
    }
  }

  return (
    <dialog className="draft-conflict" ref={dialog} aria-labelledby="draft-conflict-title" aria-describedby="draft-conflict-description"
      onClose={onClose} onCancel={event => { if (replacing) event.preventDefault() }}>
      <div className="dialog-content">
        <h2 id="draft-conflict-title">Choose which draft to keep</h2>
        <p id="draft-conflict-description">A newer draft was saved. Review both versions before replacing either one.</p>
        {!latest && !failure && <p role="status">Loading the saved draft…</p>}
        {failure && <p className="field-error" role="alert">{failure}</p>}
        {latest && <div className="draft-versions">
          <DraftSummary label="Your edits" draft={draft} />
          <DraftSummary label="Saved draft" draft={latest.draft} />
        </div>}
        <div className="dialog-actions">
          <button type="button" className="quiet" disabled={replacing} onClick={() => dialog.current?.close()}>Cancel</button>
          {latest ? <>
            <button type="button" className="secondary" disabled={replacing} onClick={() => {
              onUseSaved(latest)
              dialog.current?.close()
            }}>Use saved draft</button>
            <button type="button" className="danger" disabled={replacing} onClick={() => void replaceSavedDraft()}>
              {replacing ? 'Replacing…' : 'Replace saved draft'}
            </button>
          </> : failure && <button type="button" className="secondary" onClick={reloadSavedDraft}>Reload saved draft</button>}
        </div>
      </div>
    </dialog>
  )
}
