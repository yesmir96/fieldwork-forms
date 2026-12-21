import { ArrowRight, ChevronDown, CircleCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, api, message } from './api'
import { answerErrors, isChoice, responseAnswers, thankYouText } from './model'
import type { Answer, Answers, Draft, Errors, Published, ResponseEntry } from './model'

export function SubmittedAnswers({ answers }: { answers: ResponseEntry['answers'] }) {
  return (
    <dl className="submitted-answers">
      {answers.map(({ label, value }, index) => (
        <div key={index}>
          <dt>{label}</dt>
          <dd>{!value.length ? 'No answer' : typeof value === 'string' ? value : (
            <ul>{value.map(option => <li key={option}>{option}</li>)}</ul>
          )}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ThankYou({ draft, preview = false, answers, onReset }: {
  draft: Draft
  preview?: boolean
  answers?: ResponseEntry['answers']
  onReset?: () => void
}) {
  const { title, message } = thankYouText(draft)
  const Heading = preview ? 'h2' : 'h1'
  return (
    <section className="completion">
      <span className="symbol" aria-hidden="true"><CircleCheck size={22} /></span>
      <Heading>{title}</Heading>
      <p>{message}</p>
      {answers && (
        <details className="answer-review">
          <summary className="secondary">View my answers <ChevronDown size={16} aria-hidden="true" /></summary>
          <SubmittedAnswers answers={answers} />
        </details>
      )}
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
  const [submitting, setSubmitting] = useState(false)
  const [submittedAnswers, setSubmittedAnswers] = useState<ResponseEntry['answers'] | null>(null)
  const completion = useRef<HTMLDivElement>(null)
  const Heading = preview ? 'h2' : 'h1'

  useEffect(() => {
    if (submittedAnswers) completion.current?.focus()
  }, [submittedAnswers])

  function change(id: string, value: Answer) {
    setAnswers(current => ({ ...current, [id]: value }))
    setErrors(current => ({ ...current, [id]: '' }))
    if (failure) setFailure('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    const next = answerErrors(draft, answers)
    setErrors(next)
    setFailure('')
    if (Object.keys(next).length) {
      const first = Object.keys(next)[0]
      document.getElementById(first)?.focus()
      return
    }
    setSubmitting(true)
    try {
      await onSubmit?.(answers)
      setSubmittedAnswers(responseAnswers(draft, answers))
    } catch (error) {
      if (error instanceof ApiError && error.errors) setErrors(error.errors)
      else setFailure(message(error))
    } finally {
      setSubmitting(false)
    }
  }

  if (submittedAnswers) return (
    <div tabIndex={-1} ref={completion}>
      <ThankYou draft={draft} preview={preview} answers={submittedAnswers} onReset={preview ? () => {
        setAnswers({})
        setSubmittedAnswers(null)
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
            disabled: submitting,
            'aria-invalid': Boolean(error),
            'aria-describedby': error ? field.id + '-error' : undefined,
          }
          const options = field.options.map(option => option.trim())
          const answer = answers[field.id]
          const multiple = field.type === 'multiple'
          const selected = Array.isArray(answer) ? answer.filter(option => options.includes(option)) : []
          const text = typeof answer === 'string' ? answer : ''
          const firstOption = options.findIndex(Boolean)
          return (
            <div key={field.id} className="answer-field">
              {isChoice(field.type) ? (
                <fieldset aria-describedby={attributes['aria-describedby']} aria-invalid={Boolean(error)}>
                  <legend>{label}{field.required && <span className="sr-only"> (required)</span>}</legend>
                  {options.map((option, index) => (
                    <label className="answer-option" key={index}>
                      <input id={index === firstOption ? field.id : undefined} type={multiple ? 'checkbox' : 'radio'} name={field.id}
                        required={!multiple && field.required} value={option}
                        checked={Boolean(option) && (multiple ? selected.includes(option) : text === option)}
                        disabled={submitting || !option} onChange={event => {
                          if (!multiple) change(field.id, option)
                          else change(field.id, event.target.checked ? [...selected, option] : selected.filter(value => value !== option))
                        }} />
                      {option || 'Option ' + (index + 1)}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <label>
                  <span className="answer-label">{label}</span>
                  {field.type === 'short'
                    ? <input {...attributes} type="text" maxLength={300} required={field.required} placeholder="Your answer" value={text} onChange={event => change(field.id, event.target.value)} />
                    : <textarea {...attributes} rows={3} maxLength={4000} required={field.required} placeholder="Write your answer…" value={text} onChange={event => change(field.id, event.target.value)} />}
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
          <button className="primary" type="submit" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit'} <ArrowRight size={16} />
          </button>
        </div>
      )}
    </form>
  )
}

export function PublicForm({ id, publication }: { id: string; publication: Published }) {
  const [submissionId] = useState(() => crypto.randomUUID())
  return (
    <main className="public-shell">
      <Respondent draft={publication.draft} onSubmit={answers => api<void>('/public/' + id, 'POST', { revision: publication.revision, submissionId, answers })} />
    </main>
  )
}
