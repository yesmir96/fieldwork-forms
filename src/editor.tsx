import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowLeft, BarChart3, Check, ChevronDown, CircleDot, CircleHelp, ClipboardList, ExternalLink, Eye, EyeOff, GripVertical, Link2, ListChecks, Plus, Redo2, Text, Trash2, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useReducer, useRef, useState } from 'react'
import type { KeyboardEvent, Ref } from 'react'
import { api, ApiError, message } from './api'
import { DraftConflict } from './draft-conflict'
import { createDraftHistory, updateDraftHistory } from './draft-history'
import { readDraftBackup, writeDraftBackup } from './draft-recovery'
import { defaultThankYou, editorQuestionType, isChoice, publicationErrors, status, types } from './model'
import type { Draft, Errors, Form, Question } from './model'
import { Respondent, ThankYou } from './respondent'

const icons = { text: Text, choice: CircleDot, multiple: ListChecks }
const questionTypes = Object.keys(types) as (keyof typeof types)[]
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

type PublishAction = 'publish' | 'unpublish'
export type EditorHandle = { flushDraft: () => Promise<boolean> }
type Confirmation =
  | { type: 'question'; field: Question }
  | { type: 'option'; field: Question; optionIndex: number }
  | { type: 'unpublish' }

function QuestionCard({ field, index, count, errors, onChange, onRemove, onRemoveOption }: {
  field: Question
  index: number
  count: number
  errors: Errors
  onChange: (field: Question, group?: string) => void
  onRemove: () => void
  onRemoveOption: (index: number) => void
}) {
  const sortable = useSortable({ id: field.id, disabled: count < 2 })
  const type = editorQuestionType(field.type)
  const Icon = icons[type]
  const labelError = errors[field.id]
  const optionError = errors[field.id + '-options']
  return (
    <section ref={sortable.setNodeRef} className={sortable.isDragging ? 'question-card dragging' : 'question-card'}
      style={{ transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition }}
      aria-label={'Question ' + (index + 1)}>
      <div className="question-toolbar">
        <div className="question-kind">
          <button ref={sortable.setActivatorNodeRef} type="button" className="icon-button drag-handle"
            {...sortable.attributes} {...sortable.listeners}
            aria-label={'Reorder question ' + (index + 1)} title="Drag to reorder">
            <GripVertical size={19} aria-hidden="true" />
          </button>
          <span className="field-type"><Icon size={15} aria-hidden="true" /> {types[type]}</span>
        </div>
        <div className="question-tools">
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
      {isChoice(field.type) && (
        <fieldset className="options-editor" aria-describedby={optionError ? field.id + '-options-error' : undefined}>
          <legend>Options</legend>
          {field.options.map((option, optionIndex) => (
            <div className="choice-row" key={optionIndex}>
              <span className={'choice-marker ' + field.type} aria-hidden="true" />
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

const autosaveDelay = 650
const sameDraft = (first: Draft, second: Draft) => JSON.stringify(first) === JSON.stringify(second)

function editableForm(form: Form): Form {
  // Keep older published revisions intact while presenting one text type in the editor.
  const questions = form.draft.questions.map(field => ({ ...field, type: editorQuestionType(field.type) }))
  return { ...form, draft: { ...form.draft, questions } }
}

export function Editor({ initial, ref }: { initial: Form; ref?: Ref<EditorHandle> }) {
  const [form, setForm] = useState(() => editableForm(initial))
  const [backup] = useState(() => readDraftBackup(initial.id))
  const [history, dispatchDraft] = useReducer(updateDraftHistory, backup?.draft ?? form.draft, createDraftHistory)
  const draft = history.present
  const [pane, setPane] = useState<'edit' | 'preview'>('edit')
  const [busy, setBusy] = useState<PublishAction | ''>('')
  const [failure, setFailure] = useState<{ action: PublishAction; detail: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveFailure, setSaveFailure] = useState<{ draft: Draft; detail: string } | null>(null)
  const [conflict, setConflict] = useState(() => Boolean(backup && backup.version !== initial.updatedAt && !sameDraft(backup.draft, form.draft)))
  const [reviewingConflict, setReviewingConflict] = useState(false)
  const savedForm = useRef(form)
  const draftBaseVersion = useRef(backup?.version ?? initial.updatedAt)
  const latestDraft = useRef(draft)
  const pendingSave = useRef<Promise<boolean> | null>(null)
  const flushing = useRef(false)
  const [showValidation, setShowValidation] = useState(false)
  const [remoteErrors, setRemoteErrors] = useState<Errors>({})
  const [sharing, setSharing] = useState<'idle' | 'copied' | 'fallback'>('idle')
  const [publishMenuOpen, setPublishMenuOpen] = useState(false)
  const [view, setView] = useState<'form' | 'thank-you' | 'responses'>('form')
  const [responseMessage, setResponseMessage] = useState('')
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const publishControl = useRef<HTMLDivElement>(null)
  const publishButton = useRef<HTMLButtonElement>(null)
  const publishOptions = useRef<HTMLButtonElement>(null)
  const reorderSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const isDirty = !sameDraft(draft, form.draft)
  const saveError = isDirty && saveFailure?.draft === draft ? saveFailure : null
  const errors = showValidation ? { ...remoteErrors, ...publicationErrors(draft) } : {}
  const url = new URL('/f/' + form.id, window.location.origin).href
  const removal = confirmation?.type === 'question' || confirmation?.type === 'option' ? confirmation : null
  const removalLabel = removal?.type === 'option' ? 'Remove option' : 'Remove question'
  const removalName = removal?.type === 'option'
    ? removal.field.options[removal.optionIndex]?.trim() || 'Option ' + (removal.optionIndex + 1)
    : removal?.field.label.trim() || 'Untitled question'

  const acceptWrite = useCallback((next: Form) => {
    const editable = editableForm(next)
    savedForm.current = editable
    draftBaseVersion.current = editable.updatedAt
    setForm(editable)
  }, [])

  const saveDraft = useCallback((snapshot: Draft) => {
    if (pendingSave.current) return pendingSave.current
    const { id, updatedAt } = savedForm.current
    setSaving(true)
    setSaveFailure(null)
    pendingSave.current = (async () => {
      try {
        acceptWrite(await api<Form>('/forms/' + id, 'PUT', snapshot, updatedAt))
        return true
      } catch (error) {
        if (error instanceof ApiError && error.code === 'draft_conflict') setConflict(true)
        else setSaveFailure({ draft: snapshot, detail: message(error) })
        return false
      } finally {
        pendingSave.current = null
        setSaving(false)
      }
    })()
    return pendingSave.current
  }, [acceptWrite])

  useLayoutEffect(() => {
    latestDraft.current = draft
    writeDraftBackup(form.id, isDirty ? { draft, version: draftBaseVersion.current } : null)
  }, [draft, form.id, form.updatedAt, isDirty])

  useEffect(() => {
    if (!isDirty || busy || saving || saveError || conflict) return
    const timer = window.setTimeout(() => {
      if (!flushing.current) void saveDraft(draft)
    }, autosaveDelay)
    return () => window.clearTimeout(timer)
  }, [busy, conflict, draft, isDirty, saveDraft, saveError, saving])

  useEffect(() => {
    const reconnect = () => setSaveFailure(null)
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [])

  async function flushDraft() {
    if (busy || flushing.current || conflict && isDirty) return false
    flushing.current = true
    try {
      if (pendingSave.current && !await pendingSave.current) return false
      while (!sameDraft(latestDraft.current, savedForm.current.draft)) {
        if (!await saveDraft(latestDraft.current)) return false
      }
      return true
    } finally {
      flushing.current = false
    }
  }

  useImperativeHandle(ref, () => ({ flushDraft }))

  useLayoutEffect(() => {
    if (!isDirty && !saving && busy !== 'publish') return
    const warn = (event: BeforeUnloadEvent) => {
      if (!pendingSave.current && busy !== 'publish' && sameDraft(latestDraft.current, savedForm.current.draft)) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy, isDirty, saving])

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
      view === 'responses' || confirmation || event.defaultPrevented || event.altKey ||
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

  function reorder({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = draft.questions.findIndex(question => question.id === active.id)
    const to = draft.questions.findIndex(question => question.id === over.id)
    if (from >= 0 && to >= 0) patch({ questions: arrayMove(draft.questions, from, to) })
  }

  function add(type: keyof typeof types) {
    const field: Question = { id: crypto.randomUUID(), type, label: '', required: false, options: isChoice(type) ? ['', ''] : [] }
    patch({ questions: [...draft.questions, field] })
    requestAnimationFrame(() => document.getElementById('edit-' + field.id)?.focus())
  }

  async function persist(action: PublishAction) {
    if (busy || flushing.current || conflict) return
    setFailure(null)
    if (action === 'publish') {
      setPublishMenuOpen(false)
      setShowValidation(true)
      setPane('edit')
      const validation = publicationErrors(draft)
      if (Object.keys(validation).length) {
        setView('form')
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
      if (pendingSave.current) await pendingSave.current
      const next = await api<Form>('/forms/' + form.id + '/' + action,
        'POST', action === 'publish' ? draft : undefined, savedForm.current.updatedAt)
      acceptWrite(next)
      setShowValidation(false)
      if (action === 'publish') {
        setSaveFailure(null)
        setSharing('idle')
        setPublishMenuOpen(true)
      } else if (action === 'unpublish') {
        setPublishMenuOpen(false)
        setSharing('idle')
        setConfirmation(null)
        requestAnimationFrame(() => publishButton.current?.focus())
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === 'draft_conflict') {
        setConflict(true)
        setConfirmation(null)
      } else if (error instanceof ApiError && error.errors) {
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

  function openDesigner(next: 'form' | 'thank-you') {
    setPane('edit')
    setView(next)
  }

  function editThankYou(field: 'title' | 'message', value: string) {
    patch({ thankYou: { title: '', message: '', ...draft.thankYou, [field]: value } }, 'thank-you-' + field)
  }

  function resolveConflict(next: Form, useSaved = false) {
    acceptWrite(next)
    if (useSaved) dispatchDraft({ type: 'reset', draft: savedForm.current.draft })
    setConflict(false)
    setSaveFailure(null)
    setFailure(null)
    setShowValidation(false)
    setRemoteErrors({})
    requestAnimationFrame(() => publishButton.current?.focus())
  }

  const questionCount = draft.questions.length

  return (
    <main id="main-content" tabIndex={-1} className="workspace editor-workspace" onKeyDown={handleUndoShortcut}>
      <div className="editor-heading">
        <a className="back-link" href="/" onClick={async event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || saveError || conflict || (!isDirty && !saving && !busy)) return
          event.preventDefault()
          if (await flushDraft()) window.location.assign('/')
        }}><ArrowLeft size={16} /> All forms</a>
        <div className="heading-row">
          <div className="heading-name"><h1>{draft.title.trim() || 'Untitled form'}</h1><span className={'status-pill ' + status(form).toLowerCase()}><i />{status(form)}</span></div>
          <div className="form-actions">
            <div className="save-control">
              <span className={saveError || conflict ? 'save-note save-error' : 'save-note'} role="status" aria-label="Draft save status">
                {conflict ? 'Newer draft available' : saveError ? 'Couldn’t save' : isDirty || saving ? 'Saving…' : <><Check size={14} aria-hidden="true" /> Saved</>}
              </span>
              {conflict && <button className="quiet slim" type="button" onClick={() => setReviewingConflict(true)}>Review versions</button>}
              {!conflict && saveError && <button className="quiet slim" type="button" disabled={Boolean(busy)}
                onClick={() => void saveDraft(draft)}>Retry</button>}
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
                <button className="primary" ref={publishButton} aria-disabled={Boolean(busy) || conflict} onClick={() => void persist('publish')}>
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
                  <button className="quiet unpublish-action" type="button" disabled={Boolean(busy) || conflict} onClick={() => {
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
        {saveError && <p className="field-error heading-error" role="alert">{saveError.detail}</p>}
        {failure?.action === 'publish' && <p className="field-error heading-error" role="alert">{failure.detail}</p>}
      </div>

      <nav className="editor-navigation" aria-label="Form editor">
        <div className="editor-design-controls">
          <div className="view-tabs" role="group" aria-label="Form design">
            <button className={view === 'form' ? 'selected' : ''} onClick={() => openDesigner('form')} aria-pressed={view === 'form'}>Form</button>
            <button className={view === 'thank-you' ? 'selected' : ''} onClick={() => openDesigner('thank-you')} aria-pressed={view === 'thank-you'}>Thank you</button>
          </div>
          {view !== 'responses' && <div className="history-controls" role="group" aria-label="Draft history">
            <button className="icon-button" type="button" aria-label="Undo" title="Undo draft edit"
              aria-keyshortcuts="Control+Z Meta+Z" aria-disabled={!history.past.length} onClick={() => stepHistory('undo')}>
              <Undo2 size={16} aria-hidden="true" />
            </button>
            <button className="icon-button" type="button" aria-label="Redo" title="Redo draft edit"
              aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y" aria-disabled={!history.future.length} onClick={() => stepHistory('redo')}>
              <Redo2 size={16} aria-hidden="true" />
            </button>
          </div>}
        </div>
        <button type="button" className="quiet responses-link" aria-pressed={view === 'responses'} onClick={() => void responses()}>
          <BarChart3 size={17} aria-hidden="true" /> Responses
        </button>
      </nav>

      {publishMenuOpen && sharing === 'copied' && <span className="sr-only" role="status">Public link copied.</span>}
      <span className="sr-only" role="status">
        {view === 'form' && `Form preview has ${questionCount} ${questionCount === 1 ? 'question' : 'questions'}.`}
        {view === 'thank-you' && 'Thank-you preview.'}
      </span>

      {view !== 'responses' ? (
        <>
          <div className="mobile-panes" role="group" aria-label="Editor view">
            <button className={pane === 'edit' ? 'selected' : ''} aria-pressed={pane === 'edit'} onClick={() => setPane('edit')}>Edit</button>
            <button className={pane === 'preview' ? 'selected' : ''} aria-pressed={pane === 'preview'} onClick={() => setPane('preview')}>Preview</button>
          </div>
          <div className="editor-columns" data-pane={pane}>
            <a className="secondary skip-link editor-skip-link" href="#live-preview">Skip to live preview</a>
            <section id="draft-editor" tabIndex={-1} className="edit-pane" aria-label={view === 'form' ? 'Edit form' : 'Edit thank you'}
              onBlur={() => dispatchDraft({ type: 'end-edit' })}>
              <div className="form-details">
                <h2>{view === 'form' ? 'Form details' : 'Confirmation message'}</h2>
                {view === 'form' ? <>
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
                </> : <>
                  <label className="editor-field"><span>Title</span>
                    <input maxLength={120} value={draft.thankYou?.title ?? ''} placeholder={defaultThankYou.title}
                      onChange={event => editThankYou('title', event.target.value)} />
                  </label>
                  <label className="editor-field"><span>Message</span>
                    <textarea rows={4} maxLength={1200} value={draft.thankYou?.message ?? ''} placeholder={defaultThankYou.message}
                      onChange={event => editThankYou('message', event.target.value)} />
                  </label>
                </>}
              </div>
              {view === 'form' && <>
                <h2 className="section-title">Questions</h2>
                <DndContext sensors={reorderSensors} collisionDetection={closestCenter} onDragEnd={reorder}
                  accessibility={{
                    announcements: {
                      onDragStart: ({ active }) => 'Picked up question ' + (draft.questions.findIndex(field => field.id === active.id) + 1) + '.',
                      onDragOver: ({ over }) => over
                        ? 'Position ' + (draft.questions.findIndex(field => field.id === over.id) + 1) + '.'
                        : 'Outside the question list.',
                      onDragEnd: ({ over }) => over
                        ? 'Dropped at position ' + (draft.questions.findIndex(field => field.id === over.id) + 1) + '.'
                        : 'Question stayed in place.',
                      onDragCancel: () => 'Reordering canceled.',
                    },
                  }}>
                  <SortableContext items={draft.questions.map(field => field.id)} strategy={verticalListSortingStrategy}>
                    <div className="question-list">
                      {draft.questions.map((field, index) => (
                        <QuestionCard key={field.id} field={field} index={index} count={draft.questions.length} errors={errors}
                          onChange={edit} onRemove={() => setConfirmation({ type: 'question', field })}
                          onRemoveOption={optionIndex => setConfirmation({ type: 'option', field, optionIndex })} />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
                <div className="add-controls" id="question-types" tabIndex={-1}>
                  <span>Add question</span>
                  <div>{questionTypes.map(type => {
                    const Icon = icons[type]
                    return <button type="button" className="secondary" key={type} disabled={draft.questions.length >= 50}
                      onClick={() => add(type)}><Icon size={16} aria-hidden="true" /> {types[type]}</button>
                  })}</div>
                </div>
                {errors.questions && <p className="field-error" role="alert">{errors.questions}</p>}
              </>}
            </section>
            <aside id="live-preview" tabIndex={-1} className="preview-pane" aria-labelledby="preview-heading">
              <a className="secondary skip-link editor-skip-link" href="#draft-editor">Back to editing</a>
              <div className="preview-heading"><Eye size={17} strokeWidth={1.7} aria-hidden="true" /> <h2 id="preview-heading">Live preview</h2></div>
              <div className="preview-paper">{view === 'form' ? <Respondent preview draft={draft} /> : <ThankYou preview draft={draft} />}</div>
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
                <dl>{item.answers.map(({ label, value }, index) => (
                  <div key={index}>
                    <dt>{label}</dt>
                    <dd>{!value.length ? 'No answer' : typeof value === 'string' ? value : (
                      <ul>{value.map(option => <li key={option}>{option}</li>)}</ul>
                    )}</dd>
                  </div>
                ))}</dl>
              </details>)}
            </div>
          ) : (
            <div className="empty-state">
              <span className="symbol" aria-hidden="true"><ClipboardList size={24} /></span>
              <h3>No responses yet</h3>
              <p>{form.publication ? 'Share the public link to collect responses.' : 'Publish your form to start collecting responses.'}</p>
            </div>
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
      {reviewingConflict && <DraftConflict id={form.id} draft={draft}
        onUseSaved={latest => resolveConflict(latest, true)}
        onReplace={async version => resolveConflict(await api<Form>('/forms/' + form.id, 'PUT', draft, version))}
        onClose={() => setReviewingConflict(false)} />}
    </main>
  )
}
