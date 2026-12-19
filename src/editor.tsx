import { ArrowDown, ArrowLeft, ArrowUp, Check, ChevronDown, CircleHelp, ClipboardList, ExternalLink, Eye, EyeOff, Link2, List, Plus, Redo2, Text, Trash2, Type, Undo2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { api, ApiError, message } from './api'
import { createDraftHistory, updateDraftHistory } from './draft-history'
import { publicationErrors, status, types } from './model'
import type { Draft, Errors, Form, Question } from './model'
import { Respondent } from './respondent'

const icons = { short: Type, long: Text, choice: List }
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

type PersistAction = 'save' | 'publish' | 'unpublish'
type Confirmation =
  | { type: 'question'; field: Question }
  | { type: 'option'; field: Question; optionIndex: number }
  | { type: 'unpublish' }

function QuestionCard({ field, index, count, errors, onChange, onMove, onRemove, onRemoveOption }: {
  field: Question
  index: number
  count: number
  errors: Errors
  onChange: (field: Question, group?: string) => void
  onMove: (direction: number) => void
  onRemove: () => void
  onRemoveOption: (index: number) => void
}) {
  const Icon = icons[field.type]
  const labelError = errors[field.id]
  const optionError = errors[field.id + '-options']
  return (
    <section className="question-card" aria-label={'Question ' + (index + 1)}>
      <div className="question-toolbar">
        <span className="field-type"><Icon size={15} /> {types[field.type]}</span>
        <div className="question-tools">
          <button type="button" className="icon-button" aria-label={`Move question ${index + 1} up`} title="Move up" aria-disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp size={16} /></button>
          <button type="button" className="icon-button" aria-label={`Move question ${index + 1} down`} title="Move down" aria-disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown size={16} /></button>
          <button type="button" className="icon-button remove" aria-label={`Remove question ${index + 1}`} title="Remove question" onClick={onRemove}><Trash2 size={16} /></button>
        </div>
      </div>
      <label className="editor-field">
        <span>Question</span>
        <input id={'edit-' + field.id} maxLength={200} placeholder="Enter your question" value={field.label} aria-invalid={Boolean(labelError)}
          aria-describedby={labelError ? field.id + '-label-error' : undefined}
          onChange={event => onChange({ ...field, label: event.target.value }, field.id + '-label')} />
      </label>
      {labelError && <p id={field.id + '-label-error'} className="field-error" role="alert">{labelError}</p>}
      {field.type === 'choice' && (
        <fieldset className="options-editor" aria-describedby={optionError ? field.id + '-options-error' : undefined}>
          <legend>Options</legend>
          {field.options.map((option, optionIndex) => (
            <div className="choice-row" key={optionIndex}>
              <span className="choice-dot" aria-hidden="true" />
              <input aria-label={'Option ' + (optionIndex + 1)} maxLength={120} placeholder={'Option ' + (optionIndex + 1)} value={option}
                onChange={event => onChange({
                  ...field, options: field.options.map((item, i) => i === optionIndex ? event.target.value : item),
                }, field.id + '-option-' + optionIndex)} />
              <button className="icon-button remove" type="button" title="Remove option" aria-label={'Remove option ' + (optionIndex + 1)}
                onClick={() => onRemoveOption(optionIndex)}><Trash2 size={15} /></button>
            </div>
          ))}
          {optionError && <p id={field.id + '-options-error'} className="field-error" role="alert">{optionError}</p>}
          <button className="quiet slim" type="button" disabled={field.options.length >= 20}
            onClick={() => onChange({ ...field, options: [...field.options, ''] })}><Plus size={15} /> Add option</button>
        </fieldset>
      )}
      <label className="required-toggle">
        <input type="checkbox" checked={field.required} onChange={event => onChange({ ...field, required: event.target.checked })} />
        Required
      </label>
    </section>
  )
}

export function Editor({ initial }: { initial: Form }) {
  const [form, setForm] = useState(initial)
  const [history, dispatchDraft] = useReducer(updateDraftHistory, initial.draft, createDraftHistory)
  const draft = history.present
  const [pane, setPane] = useState<'edit' | 'preview'>('edit')
  const [busy, setBusy] = useState<PersistAction | ''>('')
  const [failure, setFailure] = useState<{ action: PersistAction; detail: string } | null>(null)
  const [showValidation, setShowValidation] = useState(false)
  const [remoteErrors, setRemoteErrors] = useState<Errors>({})
  const [sharing, setSharing] = useState<'idle' | 'copied' | 'fallback'>('idle')
  const [publishMenuOpen, setPublishMenuOpen] = useState(false)
  const [view, setView] = useState<'editor' | 'responses'>('editor')
  const [responseMessage, setResponseMessage] = useState('')
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const publishControl = useRef<HTMLDivElement>(null)
  const publishButton = useRef<HTMLButtonElement>(null)
  const publishOptions = useRef<HTMLButtonElement>(null)
  const isDirty = JSON.stringify(draft) !== JSON.stringify(form.draft)
  const saveError = isDirty && failure?.action === 'save' ? failure.detail : ''
  const errors = showValidation ? { ...remoteErrors, ...publicationErrors(draft) } : {}
  const url = new URL('/f/' + form.id, window.location.origin).href
  const removal = confirmation?.type === 'question' || confirmation?.type === 'option' ? confirmation : null
  const removalLabel = removal?.type === 'option' ? 'Remove option' : 'Remove question'
  const removalName = removal?.type === 'option'
    ? removal.field.options[removal.optionIndex]?.trim() || 'Option ' + (removal.optionIndex + 1)
    : removal?.field.label.trim() || 'Untitled question'

  useEffect(() => {
    if (!isDirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  useLayoutEffect(() => {
    if (confirmation && !dialog.current?.open) dialog.current?.showModal()
    if (!confirmation && dialog.current?.open) dialog.current.close()
  }, [confirmation])

  useEffect(() => {
    if (!publishMenuOpen) return
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !publishControl.current?.contains(event.target)) {
        setPublishMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [publishMenuOpen])

  function patch(update: Partial<Draft>, group?: string) {
    dispatchDraft({ type: 'edit', update, group })
    setRemoteErrors({})
  }

  function edit(field: Question, group?: string) {
    patch({ questions: draft.questions.map(current => current.id === field.id ? field : current) }, group)
  }

  function stepHistory(direction: 'undo' | 'redo') {
    if (!(direction === 'undo' ? history.past : history.future).length) return
    dispatchDraft({ type: direction })
    setRemoteErrors({})
  }

  function handleUndoShortcut(event: KeyboardEvent<HTMLElement>) {
    if (
      view !== 'editor' || confirmation || event.defaultPrevented || event.altKey ||
      event.nativeEvent.isComposing || (!event.ctrlKey && !event.metaKey)
    ) return
    if (event.target instanceof Element && event.target.closest('.preview-pane, .publish-menu')) return

    const key = event.key.toLowerCase()
    if (key !== 'z' && key !== 'y') return
    event.preventDefault()
    stepHistory(key === 'y' || event.shiftKey ? 'redo' : 'undo')
  }

  function confirmRemoval() {
    if (!removal) return
    const questionId = 'edit-' + removal.field.id
    let focusId = questionId
    if (removal.type === 'option') {
      edit({ ...removal.field, options: removal.field.options.filter((_, index) => index !== removal.optionIndex) })
    } else {
      const index = draft.questions.findIndex(field => field.id === removal.field.id)
      const questions = draft.questions.filter(field => field.id !== removal.field.id)
      const nearby = questions[index] ?? questions[index - 1]
      patch({ questions })
      focusId = nearby ? 'edit-' + nearby.id : 'question-types'
    }
    setConfirmation(null)
    requestAnimationFrame(() => document.getElementById(focusId)?.focus())
  }

  function move(index: number, direction: number) {
    const questions = [...draft.questions]
    const target = index + direction
    if (target < 0 || target >= questions.length) return
    ;[questions[index], questions[target]] = [questions[target], questions[index]]
    patch({ questions })
  }

  function add(type: Question['type']) {
    const field: Question = { id: crypto.randomUUID(), type, label: '', required: false, options: type === 'choice' ? ['', ''] : [] }
    patch({ questions: [...draft.questions, field] })
    requestAnimationFrame(() => document.getElementById('edit-' + field.id)?.focus())
  }

  async function persist(action: PersistAction) {
    if (busy) return
    setFailure(null)
    if (action === 'publish') {
      setPublishMenuOpen(false)
      setShowValidation(true)
      setPane('edit')
      const validation = publicationErrors(draft)
      if (Object.keys(validation).length) {
        requestAnimationFrame(() => {
          const first = Object.keys(validation)[0]
          const id = first === 'title' ? 'form-title' : first === 'questions' ? 'question-types' : 'edit-' + first.replace(/-options$/, '')
          document.getElementById(id)?.focus()
        })
        return
      }
    }
    setBusy(action)
    try {
      const next = await api<Form>('/forms/' + form.id + (action === 'save' ? '' : '/' + action),
        action === 'save' ? 'PUT' : 'POST', action === 'unpublish' ? undefined : draft)
      setForm(next)
      setShowValidation(false)
      if (action === 'publish') {
        setSharing('idle')
        setPublishMenuOpen(true)
      } else if (action === 'unpublish') {
        setPublishMenuOpen(false)
        setSharing('idle')
        setConfirmation(null)
        requestAnimationFrame(() => publishButton.current?.focus())
      }
    } catch (error) {
      if (error instanceof ApiError && error.errors) {
        setRemoteErrors(error.errors)
      } else {
        setFailure({ action, detail: message(error) })
      }
    } finally {
      setBusy('')
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setSharing('copied')
    } catch {
      setSharing('fallback')
    }
  }

  async function responses() {
    setView('responses')
    setResponseMessage('Loading responses…')
    try {
      const next = await api<Form>('/forms/' + form.id)
      setForm(current => ({ ...current, responses: next.responses }))
      setResponseMessage('')
    } catch (error) {
      setResponseMessage(message(error))
    }
  }

  return (
    <main className="workspace editor-workspace" onKeyDown={handleUndoShortcut}>
      <div className="editor-heading">
        <a className="back-link" href="/"><ArrowLeft size={16} /> All forms</a>
        <div className="heading-row">
          <div className="heading-name"><h1>{draft.title.trim() || 'Untitled form'}</h1><span className={'status-pill ' + status(form).toLowerCase()}><i />{status(form)}</span></div>
          <div className="form-actions">
            <div className="save-control">
              <button className="secondary" aria-describedby="draft-save-status" disabled={!isDirty || Boolean(busy)}
                onClick={() => void persist('save')}>{saveError ? 'Retry save' : 'Save draft'}</button>
              <span id="draft-save-status" className={saveError ? 'save-note save-error' : 'save-note'} role="status">
                {busy === 'save' ? 'Saving…' : saveError || (isDirty ? 'Unsaved changes' : <><Check size={14} /> Saved</>)}
              </span>
            </div>
            <div className="publish-control" ref={publishControl}
              onBlur={event => {
                if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) {
                  setPublishMenuOpen(false)
                }
              }}
              onKeyDown={event => {
                if (event.key === 'Escape' && publishMenuOpen) {
                  event.preventDefault()
                  setPublishMenuOpen(false)
                  publishOptions.current?.focus()
                }
              }}>
              <div className="publish-buttons">
                <button className="primary" ref={publishButton} aria-disabled={Boolean(busy)} onClick={() => void persist('publish')}>
                  {busy === 'publish' ? 'Publishing…' : form.publication ? 'Publish changes' : 'Publish'}
                </button>
                {form.publication && (
                  <button className="primary publish-options-trigger" ref={publishOptions} type="button"
                    aria-expanded={publishMenuOpen} aria-controls="publishing-options" aria-label="Publishing options"
                    title="Publishing options" onClick={() => {
                      setSharing('idle')
                      setPublishMenuOpen(open => !open)
                    }}><ChevronDown size={18} aria-hidden="true" /></button>
                )}
              </div>
              {publishMenuOpen && form.publication && (
                <div className="publish-menu" id="publishing-options" role="group" aria-label="Publishing options">
                  <button className="quiet" type="button" onClick={() => void copy()}>
                    {sharing === 'copied' ? <Check size={16} /> : <Link2 size={16} />}
                    {sharing === 'copied' ? 'Link copied' : 'Copy link'}
                  </button>
                  {sharing === 'fallback' && (
                    <label className="copy-fallback">
                      <span>Copy this public link</span>
                      <input type="url" readOnly value={url} onFocus={event => event.currentTarget.select()} />
                    </label>
                  )}
                  <a className="quiet" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open form</a>
                  <button className="quiet unpublish-action" type="button" disabled={Boolean(busy)} onClick={() => {
                    publishOptions.current?.focus()
                    setPublishMenuOpen(false)
                    setFailure(null)
                    setConfirmation({ type: 'unpublish' })
                  }}><EyeOff size={16} /> Unpublish</button>
                </div>
              )}
            </div>
          </div>
        </div>
        {failure?.action === 'publish' && <p className="field-error heading-error" role="alert">{failure.detail}</p>}
      </div>

      <div className="editor-navigation">
        <div className="view-tabs" aria-label="Form workspace">
          <button className={view === 'editor' ? 'selected' : ''} onClick={() => setView('editor')} aria-pressed={view === 'editor'}>Editor</button>
          <button className={view === 'responses' ? 'selected' : ''} onClick={() => void responses()} aria-pressed={view === 'responses'}>Responses</button>
        </div>
        {view === 'editor' && (
          <div className="history-controls" role="group" aria-label="Draft history">
            <button className="quiet" type="button" aria-label="Undo" title="Undo"
              aria-keyshortcuts="Control+Z Meta+Z" aria-disabled={!history.past.length} onClick={() => stepHistory('undo')}>
              <Undo2 size={17} aria-hidden="true" /><span>Undo</span>
            </button>
            <button className="quiet" type="button" aria-label="Redo" title="Redo"
              aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y" aria-disabled={!history.future.length} onClick={() => stepHistory('redo')}>
              <Redo2 size={17} aria-hidden="true" /><span>Redo</span>
            </button>
          </div>
        )}
      </div>

      {publishMenuOpen && sharing === 'copied' && <span className="sr-only" role="status">Public link copied.</span>}

      {view === 'editor' ? (
        <>
          <div className="mobile-panes" aria-label="Editor view">
            <button className={pane === 'edit' ? 'selected' : ''} aria-pressed={pane === 'edit'} onClick={() => setPane('edit')}>Edit</button>
            <button className={pane === 'preview' ? 'selected' : ''} aria-pressed={pane === 'preview'} onClick={() => setPane('preview')}>Preview</button>
          </div>
          <div className="editor-columns" data-pane={pane}>
            <section className="edit-pane" aria-label="Edit form" onBlur={() => dispatchDraft({ type: 'end-edit' })}>
              <div className="form-details">
                <label className="editor-field"><span>Form title</span>
                  <input id="form-title" value={draft.title} placeholder="Untitled form" maxLength={120}
                    aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'title-error' : undefined}
                    onChange={event => patch({ title: event.target.value }, 'title')} />
                </label>
                {errors.title && <p className="field-error" id="title-error" role="alert">{errors.title}</p>}
                <label className="editor-field"><span>Description</span>
                  <textarea rows={2} maxLength={1200} value={draft.description} placeholder="Tell respondents what this form is for"
                    onChange={event => patch({ description: event.target.value }, 'description')} />
                </label>
              </div>
              <h2 className="section-title">Questions</h2>
              <div className="question-list">
                {draft.questions.map((field, index) => (
                  <QuestionCard key={field.id} field={field} index={index} count={draft.questions.length} errors={errors}
                    onChange={edit} onMove={direction => move(index, direction)}
                    onRemove={() => setConfirmation({ type: 'question', field })}
                    onRemoveOption={optionIndex => setConfirmation({ type: 'option', field, optionIndex })} />
                ))}
              </div>
              <div className="add-controls" id="question-types" tabIndex={-1}>
                <span>Add question</span>
                <div>{Object.entries(types).map(([key, label]) => (
                  <button type="button" className="secondary" key={key} disabled={draft.questions.length >= 50} onClick={() => add(key as Question['type'])}><Plus size={15} /> {label}</button>
                ))}</div>
              </div>
              {errors.questions && <p className="field-error" role="alert">{errors.questions}</p>}
            </section>
            <aside className="preview-pane" aria-label="Live preview">
              <div className="preview-heading"><Eye size={17} strokeWidth={1.7} /> <h2>Live preview</h2><span>Respondent view</span></div>
              <div className="preview-paper"><Respondent preview draft={draft} /></div>
            </aside>
          </div>
        </>
      ) : (
        <section className="responses-panel" aria-label="Responses">
          <h2>Responses</h2>
          {responseMessage ? <p role="status">{responseMessage}</p> : form.responses.length ? (
            <div className="response-list">
              {form.responses.map(item => <details key={item.id}>
                <summary>{date.format(new Date(item.createdAt))}</summary>
                <dl>{item.answers.map((answer, index) => <div key={index}><dt>{answer.label}</dt><dd>{answer.value || 'No answer'}</dd></div>)}</dl>
              </details>)}
            </div>
          ) : (
            <div className="empty-state"><span className="symbol"><ClipboardList size={24} /></span><h3>No responses yet</h3><p>Responses will appear here after someone submits the form.</p></div>
          )}
        </section>
      )}

      <dialog ref={dialog} aria-labelledby="confirmation-title" aria-describedby="confirmation-description"
        onClose={() => setConfirmation(null)} onCancel={event => { if (busy === 'unpublish') event.preventDefault() }}>
        <div className="dialog-content">
          <span className="symbol" aria-hidden="true">{removal ? <Trash2 size={22} /> : <CircleHelp size={22} />}</span>
          <h2 id="confirmation-title">{removal ? removalLabel + '?' : 'Unpublish this form?'}</h2>
          <p id="confirmation-description">
            {removal
              ? <><strong>{removalName}</strong> will be removed from the draft. You can undo this.</>
              : 'The public link will stop accepting responses. You can still edit the form and view previous responses.'}
          </p>
          {!removal && failure?.action === 'unpublish' && <p className="field-error" role="alert">{failure.detail}</p>}
          <div className="dialog-actions">
            <button className="secondary" disabled={busy === 'unpublish'} onClick={() => setConfirmation(null)}>Cancel</button>
            <button className="danger" disabled={!removal && Boolean(busy)}
              onClick={removal ? confirmRemoval : () => void persist('unpublish')}>
              {removal ? removalLabel : busy === 'unpublish' ? 'Unpublishing…' : 'Unpublish'}
            </button>
          </div>
        </div>
      </dialog>
    </main>
  )
}
