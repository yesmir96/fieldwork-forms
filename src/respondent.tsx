import { ArrowRight, CircleCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, api, message } from './api'
import { answerErrors, thankYouText } from './model'
import type { Answers, Draft, Errors, Published } from './model'

export function ThankYou({ draft, preview = false, onReset }: { draft: Draft; preview?: boolean; onReset?: () => void }) {
  const { title, message } = thankYouText(draft)
  const Heading = preview ? 'h2' : 'h1'
  return (
    <section className="completion">
      <span className="symbol" aria-hidden="true"><CircleCheck size={22} /></span>
      <Heading>{title}</Heading>
      <p>{message}</p>
      {onReset && <button className="secondary" type="button" onClick={onReset}>Reset preview</button>}
    </section>
  )
}

export function Respondent({ draft, preview = false, onSubmit }: {
  draft: Draft
  preview?: boolean
  onSubmit?: (answers: Answers) => Promise<void>
}) {
  const [answers, setAnswers] = useState<Answers>({})
  const [errors, setErrors] = useState<Errors>({})
  const [failure, setFailure] = useState('')
  const [state, setState] = useState<'ready' | 'pending' | 'sent'>('ready')
  const completion = useRef<HTMLDivElement>(null)
  const Heading = preview ? 'h2' : 'h1'

  useEffect(() => {
    if (state === 'sent') completion.current?.focus()
  }, [state])

  function change(id: string, value: string) {
    setAnswers(current => ({ ...current, [id]: value }))
    setErrors(current => ({ ...current, [id]: '' }))
    if (failure) setFailure('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const next = answerErrors(draft, answers)
    setErrors(next)
    setFailure('')
    if (Object.keys(next).length) {
      const first = Object.keys(next)[0]
      document.getElementById(first)?.focus()
      return
    }
    setState('pending')
    try {
      await onSubmit?.(answers)
      setState('sent')
    } catch (error) {
      if (error instanceof ApiError && error.errors) setErrors(error.errors)
      else setFailure(message(error))
      setState('ready')
    }
  }

  if (state === 'sent') return (
    <div tabIndex={-1} ref={completion}>
      <ThankYou draft={draft} preview={preview} onReset={preview ? () => {
        setAnswers({})
        setState('ready')
      } : undefined} />
    </div>
  )

  return (
    <form className="respondent" onSubmit={submit} noValidate>
      <div className="paper-intro">
        <img className="brand-mark" src="/shorty-mark.png" alt="Shorty" width={36} height={36} />
        <Heading>{draft.title.trim() || 'Untitled form'}</Heading>
        {draft.description && <p>{draft.description}</p>}
      </div>
      <div className="response-fields">
        {draft.questions.map(field => {
          const label = <>{field.label.trim() || 'Untitled question'}{field.required && <span className="required-mark" aria-hidden="true"> *</span>}</>
          const error = errors[field.id]
          const attributes = {
            id: field.id,
            'aria-invalid': Boolean(error),
            'aria-describedby': error ? field.id + '-error' : undefined,
          }
          const options = field.options.map(option => option.trim())
          return (
            <div key={field.id} className="answer-field">
              {field.type === 'choice' ? (
                <fieldset aria-describedby={attributes['aria-describedby']}>
                  <legend>{label}{field.required && <span className="sr-only"> (required)</span>}</legend>
                  {options.map((option, index) => (
                    <label className="radio-option" key={index}>
                      <input id={index === 0 ? field.id : undefined} type="radio" name={field.id}
                        required={field.required} value={option} checked={Boolean(option) && answers[field.id] === option}
                        disabled={!option} onChange={() => change(field.id, option)} />
                      {option || 'Option ' + (index + 1)}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <label>
                  <span className="answer-label">{label}</span>
                  {field.type === 'long'
                    ? <textarea {...attributes} rows={3} maxLength={4000} required={field.required} placeholder="Write your answer…" value={answers[field.id] ?? ''} onChange={event => change(field.id, event.target.value)} />
                    : <input {...attributes} type="text" maxLength={300} required={field.required} placeholder="Your answer" value={answers[field.id] ?? ''} onChange={event => change(field.id, event.target.value)} />}
                </label>
              )}
              {error && <p className="field-error" id={field.id + '-error'} role="alert">{error}</p>}
            </div>
          )
        })}
        {!draft.questions.length && <p className="muted">Your questions will appear here.</p>}
      </div>
      {failure && <p className="field-error" role="alert">{failure}</p>}
      {draft.questions.length > 0 && (
        <div className="response-submit">
          <button className="primary" type="submit" disabled={state === 'pending'}>
            {state === 'pending' ? 'Submitting…' : 'Submit'} <ArrowRight size={16} />
          </button>
        </div>
      )}
    </form>
  )
}

export function PublicForm({ id, publication }: { id: string; publication: Published }) {
  return (
    <main className="public-shell">
      <Respondent draft={publication.draft} onSubmit={answers => api<void>('/public/' + id, 'POST', { revision: publication.revision, answers })} />
    </main>
  )
}
