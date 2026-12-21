import { z } from 'zod'

export const types = { text: 'Free text', choice: 'Single choice', multiple: 'Multiple choice' } as const
export const demoEmail = 'demo@fieldwork.example'
export const demoPassword = 'fieldwork-demo'

const question = z.object({
  id: z.uuid(),
  type: z.enum(['text', 'choice', 'multiple', 'short', 'long']),
  label: z.string().max(200),
  required: z.boolean(),
  options: z.array(z.string().max(120)).max(20),
})
export const draftSchema = z.object({
  title: z.string().max(120),
  description: z.string().max(1200),
  questions: z.array(question).max(50),
  thankYou: z.object({ title: z.string().max(120), message: z.string().max(1200) }).optional(),
}).refine(({ questions }) => new Set(questions.map(({ id }) => id)).size === questions.length)
export type Draft = z.infer<typeof draftSchema>
export type Question = z.infer<typeof question>
export type Published = { revision: string; draft: Draft }
export type ResponseEntry = {
  id: string
  createdAt: string
  answers: { label: string; value: Answer }[]
  submissionFingerprint?: string
}
export type Form = {
  id: string
  draft: Draft
  publication: Published | null
  wasPublished: boolean
  createdAt?: string
  updatedAt: string
  responses: ResponseEntry[]
}
export type Answer = string | string[]
export type Answers = Record<string, Answer>
export type Errors = Record<string, string>

export function responseAnswers(draft: Draft, answers: Answers): ResponseEntry['answers'] {
  return draft.questions.map(({ id, label }) => {
    const value = answers[id]
    return { label: label.trim() || 'Untitled question', value: typeof value === 'string' ? value.trim() : value ?? '' }
  })
}

export const defaultThankYou = {
  title: 'Thank you',
  message: 'Your response was submitted.',
}

export function thankYouText(draft: Draft) {
  return {
    title: draft.thankYou?.title.trim() || defaultThankYou.title,
    message: draft.thankYou?.message.trim() || defaultThankYou.message,
  }
}
export const status = (form: Form) => form.publication ? 'Published' : 'Draft'

export function editorQuestionType(type: Question['type']): keyof typeof types {
  return type === 'short' || type === 'long' ? 'text' : type
}

export function isChoice(type: Question['type']) {
  return type === 'choice' || type === 'multiple'
}

export function publicationErrors(draft: Draft): Errors {
  const errors: Errors = {}
  if (!draft.title.trim()) errors.title = 'Enter a title for this form.'
  if (!draft.questions.length) errors.questions = 'Add at least one question.'
  for (const field of draft.questions) {
    if (!field.label.trim()) errors[field.id] = 'Enter a question label.'
    if (isChoice(field.type)) {
      const options = field.options.map(option => option.trim())
      if (options.length < 2 || options.some(option => !option) || new Set(options).size !== options.length) {
        errors[field.id + '-options'] = 'Enter at least two distinct, non-empty options.'
      }
    }
  }
  return errors
}

export function answerErrors(draft: Draft, answers: Answers): Errors {
  const errors: Errors = {}
  for (const field of draft.questions) {
    const submitted = answers[field.id]
    if (field.type === 'multiple') {
      if (submitted === undefined || Array.isArray(submitted) && submitted.length === 0) {
        if (field.required) errors[field.id] = 'Select at least one option.'
      } else if (!Array.isArray(submitted) || new Set(submitted).size !== submitted.length || submitted.some(option => !field.options.includes(option))) {
        errors[field.id] = 'Select from the listed options.'
      }
      continue
    }
    if (Array.isArray(submitted)) {
      errors[field.id] = field.type === 'choice' ? 'Choose one of the listed options.' : 'Enter a text answer.'
      continue
    }
    const answer = submitted?.trim() ?? ''
    if (field.required && !answer) errors[field.id] = 'Answer this question.'
    else if (field.type === 'choice' && answer && !field.options.includes(answer)) {
      errors[field.id] = 'Choose one of the listed options.'
    } else if (answer.length > (field.type === 'short' ? 300 : 4000)) {
      errors[field.id] = 'Shorten your answer and try again.'
    }
  }
  return errors
}

export function workshopDraft(id: () => string): Draft {
  return {
    title: 'Workshop feedback',
    description: 'Tell us what worked and what we can improve for the next workshop.',
    questions: [
      { id: id(), type: 'choice', label: 'How useful was the workshop?', required: true, options: ['Very useful', 'Somewhat useful', 'Not useful'] },
      { id: id(), type: 'text', label: 'What should we improve?', required: false, options: [] },
    ],
  }
}
