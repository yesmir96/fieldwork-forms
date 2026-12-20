import type { Form } from '../src/model'

export type StoredForm = { owner: string; document: string }

export interface FormStore {
  list(owner: string): Promise<string[]>
  find(id: string): Promise<StoredForm | undefined>
  insert(owner: string, form: Form): Promise<void>
  remove(owner: string, id: string): Promise<boolean>
  replace(form: Form, previousDocument: string): Promise<boolean>
  reserveSubmission(formId: string, clientKey: string, now: number, resetAt: number, limit: number): Promise<boolean>
  ownerForSession(token: string): Promise<string | null>
  addSession(token: string, owner: string, expiresAt: number): Promise<void>
  removeSession(token: string): Promise<void>
}
