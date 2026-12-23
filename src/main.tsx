import { ArrowDownWideNarrow, ArrowRight, Eye, EyeOff, FileText, ListFilter, LogOut, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, Ref } from 'react'
import { createRoot } from 'react-dom/client'
import { ApiError, api, message } from './api'
import { Appearance } from './appearance'
import { Editor } from './editor'
import type { EditorHandle } from './editor'
import { FormsMenu } from './forms-menu'
import { demoEmail, demoPassword, status } from './model'
import type { Form, Published } from './model'
import { PublicForm } from './respondent'
import './styles.css'

const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const path = window.location.pathname.split('/').filter(Boolean)
const titleOrder = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
const formTitle = (form: Form) => form.draft.title.trim() || 'Untitled form'
const latestEditedFirst = (a: Form, b: Form) => b.updatedAt.localeCompare(a.updatedAt)
const formOrder = {
  title: (a: Form, b: Form) => titleOrder.compare(formTitle(a), formTitle(b)) || latestEditedFirst(a, b),
  updatedAt: latestEditedFirst,
  createdAt: (a: Form, b: Form) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '') || latestEditedFirst(a, b),
}
type FormSort = keyof typeof formOrder
type FormFilter = 'All' | ReturnType<typeof status>
const sortNames: Record<FormSort, string> = { title: 'A–Z', updatedAt: 'Last edited', createdAt: 'Last created' }
const sortOptions = Object.entries(sortNames).map(([value, label]) => ({ value: value as FormSort, label }))
const statusOptions = [
  { value: 'All', label: 'All' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Published', label: 'Published' },
] as const

function SkipToMain() {
  return <a className="secondary skip-link" href="#main-content">Skip to main content</a>
}

function Brand() {
  return <a className="brand" href="/"><img className="brand-mark" src="/shorty-mark.png" alt="" width={32} height={32} />Shorty</a>
}

function Header({ children }: { children?: React.ReactNode }) {
  return <header className="header"><div className="header-inner"><Brand />
    <div className="header-actions"><Appearance />{children}</div>
  </div></header>
}

function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return <main id="main-content" tabIndex={-1} className="notice"><span className="symbol"><FileText size={23} /></span><h1>{title}</h1>{children}</main>
}

function SignIn({ demo, onSignIn }: { demo: boolean; onSignIn: (owner: string) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function signIn(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const result = await api<{ owner: string }>('/session', 'POST', { email, password })
      onSignIn(result.owner)
    } catch (error) {
      setError(message(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <><SkipToMain /><Header />
    <main id="main-content" tabIndex={-1} className="signin">
      <form className="signin-paper" onSubmit={signIn}>
        <h1>Sign in</h1>
        <p className="muted">Quick forms. No tallying required.</p>
        <label className="editor-field"><span>Email</span><input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} /></label>
        <div className="editor-field">
          <label htmlFor="sign-in-password">Password</label>
          <div className="password-field">
            <input id="sign-in-password" type={passwordVisible ? 'text' : 'password'} required autoComplete="current-password"
              autoCapitalize="none" spellCheck={false} value={password} onChange={event => setPassword(event.target.value)} />
            <button className="icon-button password-toggle" type="button"
              aria-label={passwordVisible ? 'Hide password' : 'Show password'} aria-controls="sign-in-password"
              onClick={() => setPasswordVisible(visible => !visible)}>
              {passwordVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="primary" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'} <ArrowRight size={16} /></button>
        {demo && <div className="demo-info"><button className="quiet" type="button" onClick={() => { setEmail(demoEmail); setPassword(demoPassword); setError('') }}>Use demo credentials</button></div>}
      </form>
    </main></>
  )
}

function Forms() {
  const [forms, setForms] = useState<Form[]>([])
  const [sortBy, setSortBy] = useState<FormSort>('updatedAt')
  const [filter, setFilter] = useState<FormFilter>('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const deleteDialog = useRef<HTMLDialogElement>(null)
  const newFormButton = useRef<HTMLButtonElement>(null)
  const statusButton = useRef<HTMLButtonElement>(null)
  const showAllButton = useRef<HTMLButtonElement>(null)
  const visibleForms = forms.filter(form => filter === 'All' || status(form) === filter).sort(formOrder[sortBy])
  const formCount = visibleForms.length
  const filterName = filter === 'All' ? '' : filter.toLowerCase() + ' '
  const listStatus = `${formCount} ${filterName}${formCount === 1 ? 'form' : 'forms'}. Sorted by ${sortNames[sortBy]}.`

  useEffect(() => {
    api<Form[]>('/forms').then(setForms)
      .catch(error => setError(message(error))).finally(() => setLoading(false))
  }, [])

  useLayoutEffect(() => {
    if (deleteTarget && !deleteDialog.current?.open) deleteDialog.current?.showModal()
  }, [deleteTarget])

  async function create() {
    setPending(true)
    setError('')
    try {
      const form = await api<Form>('/forms', 'POST')
      window.location.assign('/forms/' + form.id)
    } catch (error) {
      setError(message(error))
      setPending(false)
    }
  }

  async function remove() {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    setDeleteError('')
    try {
      await api('/forms/' + deleteTarget.id, 'DELETE')
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 404) {
        setDeleteError(message(error))
        return
      }
    } finally {
      setDeleting(false)
    }
    const index = visibleForms.findIndex(form => form.id === deleteTarget.id)
    const nextForm = visibleForms[index + 1] ?? visibleForms[index - 1]
    setForms(current => current.filter(form => form.id !== deleteTarget.id))
    deleteDialog.current?.close()
    setAnnouncement('Form deleted.')
    requestAnimationFrame(() => {
      const nextLink = nextForm && document.getElementById('form-link-' + nextForm.id)
      if (nextLink) nextLink.focus()
      else (showAllButton.current ?? newFormButton.current)?.focus()
    })
  }

  return (
    <main id="main-content" tabIndex={-1} className="workspace forms-workspace">
      <div className="heading-row"><h1>Forms</h1>
        <button className="primary" ref={newFormButton} disabled={pending} onClick={() => void create()}><Plus size={18} /> {pending ? 'Creating…' : 'New form'}</button>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      {!!forms.length && (
        <div className="forms-controls" role="group" aria-label="Form list controls">
          <FormsMenu label="Filter by status" caption={filter} icon={ListFilter}
            value={filter} options={statusOptions} onSelect={setFilter} triggerRef={statusButton} />
          <FormsMenu label="Sort by" caption={sortNames[sortBy]} icon={ArrowDownWideNarrow}
            value={sortBy} options={sortOptions} onSelect={setSortBy} />
        </div>
      )}
      <span className="sr-only" role="status">{!loading && !error ? listStatus : ''}</span>
      {loading ? <p className="muted">Loading forms…</p> : visibleForms.length ? (
        <div className="forms-list">
          {visibleForms.map(form => {
            const title = formTitle(form)
            const sortingByCreation = sortBy === 'createdAt'
            const timestamp = sortingByCreation ? form.createdAt : form.updatedAt
            const dateLabel = sortingByCreation ? 'Created' : 'Edited'
            return <div className="form-list-item" key={form.id}>
              <a href={'/forms/' + form.id} id={'form-link-' + form.id} className="form-row">
                <span className="row-icon"><FileText size={21} strokeWidth={1.6} aria-hidden="true" /></span>
                <span className="row-main"><strong>{title}</strong><span>{timestamp
                  ? <time dateTime={timestamp}>{dateLabel} {date.format(new Date(timestamp))}</time>
                  : 'Creation date unavailable'}</span></span>
                <span className={'status-pill ' + status(form).toLowerCase()}><i />{status(form)}</span>
                <ArrowRight className="row-arrow" size={17} aria-hidden="true" />
              </a>
              <button className="icon-button remove" type="button" aria-label={'Delete form: ' + title} title="Delete form" onClick={() => {
                setAnnouncement('')
                setDeleteError('')
                setDeleteTarget({ id: form.id, title })
              }}><Trash2 size={17} aria-hidden="true" /></button>
            </div>
          })}
        </div>
      ) : forms.length ? (
        <div className="empty-state">
          <span className="symbol" aria-hidden="true"><FileText size={22} /></span>
          <h2>No {filter.toLowerCase()} forms</h2>
          <button className="secondary" type="button" ref={showAllButton} onClick={() => {
            setFilter('All')
            statusButton.current?.focus()
          }}>Show all forms</button>
        </div>
      ) : <div className="empty-state"><span className="symbol"><FileText size={22} /></span><h2>No forms yet</h2><p>Create a form to start collecting responses.</p></div>}
      <span className="sr-only" role="status">{announcement}</span>
      <dialog ref={deleteDialog} aria-labelledby="delete-form-title" aria-describedby="delete-form-description delete-form-warning"
        onClose={() => setDeleteTarget(null)} onCancel={event => { if (deleting) event.preventDefault() }}>
        <div className="dialog-content">
          <span className="symbol warning-symbol" aria-hidden="true"><TriangleAlert size={22} /></span>
          <h2 id="delete-form-title">Delete form?</h2>
          <p id="delete-form-description"><strong>{deleteTarget?.title}</strong> and its responses will be deleted. Its public link will stop working.</p>
          <p id="delete-form-warning"><strong>This action can’t be undone.</strong></p>
          {deleteError && <p className="field-error" role="alert">{deleteError}</p>}
          <div className="dialog-actions">
            <button type="button" className="secondary" disabled={deleting} onClick={() => deleteDialog.current?.close()}>Cancel</button>
            <button type="button" className="danger" disabled={deleting} onClick={() => void remove()}>{deleting ? 'Deleting…' : 'Delete form'}</button>
          </div>
        </div>
      </dialog>
    </main>
  )
}

function FormRoute({ id, publicRoute, editor }: { id: string; publicRoute: boolean; editor?: Ref<EditorHandle> }) {
  const [result, setResult] = useState<Form | Published | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api<Form | Published>((publicRoute ? '/public/' : '/forms/') + encodeURIComponent(id))
      .then(setResult).catch(error => setError(error instanceof ApiError ? error.message : message(error)))
  }, [id, publicRoute])
  if (error) return <Notice title={error}>{!publicRoute && <a className="quiet" href="/">Back to forms</a>}</Notice>
  if (!result) return <Notice title="Loading form…" />
  if ('revision' in result) return <PublicForm id={id} publication={result} />
  return <Editor initial={result} ref={editor} />
}

function Workspace() {
  const [owner, setOwner] = useState<string | null>()
  const [demo, setDemo] = useState(false)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const editor = useRef<EditorHandle>(null)
  useEffect(() => {
    api<{ owner: string | null; demo: boolean }>('/session')
      .then(result => { setDemo(result.demo); setOwner(result.owner) }).catch(error => setError(message(error)))
  }, [])
  const activeForm = path[0] === 'forms' && path[1] ? path[1] : null
  if (error && owner === undefined) return <Notice title={error}><button className="secondary" onClick={() => location.reload()}>Try again</button></Notice>
  if (owner === undefined) return <Notice title="Loading workspace…" />
  if (!owner) return <SignIn demo={demo} onSignIn={setOwner} />
  return (
    <>
      <SkipToMain />
      <Header>
        <button className="quiet" type="button" disabled={signingOut} onClick={async () => {
          setSigningOut(true)
          try {
            if (editor.current && !await editor.current.flushDraft()) return
            await api('/session', 'DELETE')
            setError('')
            setOwner(null)
          } catch (error) {
            setError(message(error))
          } finally {
            setSigningOut(false)
          }
        }}><LogOut size={16} /> Sign out</button>
      </Header>
      {error && <p className="workspace field-error" role="alert">{error}</p>}
      {activeForm ? <FormRoute id={activeForm} publicRoute={false} editor={editor} /> : <Forms />}
    </>
  )
}

function App() {
  if (path[0] === 'f' && path[1] && path.length === 2) return <>
    <div className="public-toolbar"><Appearance /></div>
    <FormRoute id={path[1]} publicRoute />
  </>
  if (!path.length || path[0] === 'forms' && path.length === 2) return <Workspace />
  return <Notice title="Page not found"><a href="/" className="quiet">Back to forms</a></Notice>
}

createRoot(document.getElementById('root')!).render(<App />)
