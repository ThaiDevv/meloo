import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/shared/api/authStore'
import { Button } from '@/shared/ui/Button'
import { Dialog } from '@/shared/ui/Dialog'
import { Input } from '@/shared/ui/Input'
import { toast } from '@/shared/ui/toast-store'
import { useDeleteAccount } from './api/useDeleteAccount'

const DELETED_ITEMS = ['account', 'logins', 'progress', 'chat'] as const
const ANONYMIZED_ITEMS = ['matches', 'daily', 'reports'] as const

interface DeleteAccountDialogProps {
  /** The account being deleted; every request is checked against it (see useDeleteAccount). */
  userId: string
  /** That account's nickname; typing it exactly unlocks the delete button. */
  nickname: string
  /** Called when the user cancels. Not called while the request is in flight. */
  onClose: () => void
}

/**
 * Confirmation for self-service account deletion (FE-AUTH-03, BE-ID-03). Lists what the server
 * deletes and what it keeps anonymously, then calls `deleteMyAccount`. Mount it only while open.
 */
export function DeleteAccountDialog({ userId, nickname, onClose }: DeleteAccountDialogProps) {
  const { t } = useTranslation('auth')
  const id = useId()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [typed, setTyped] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const mounted = useRef(false)
  // These callbacks live on the mutation, so they run even if the session was cleared meanwhile
  // (another request's failed refresh) and this dialog is gone.
  const deletion = useDeleteAccount({
    onSuccess: (deletedUserId) => {
      const current = useAuthStore.getState().user
      if (current && current.id !== deletedUserId) {
        // Late answer: the deleted account is no longer the one in use (another account signed in
        // from another tab). Leave that session, its cache and the page it is on untouched.
        toast({ title: t('deleteAccount.successElsewhere') })
        return
      }
      // Leave first: clearing the session unmounts the account menu that owns this dialog.
      void navigate('/', { replace: true })
      toast({ title: t('deleteAccount.success'), tone: 'positive' })
      queryClient.clear()
      useAuthStore.getState().clear()
    },
    onError: (error) => {
      // The inline alert below is lost when the dialog is gone: say it in a toast instead.
      if (error.reason === 'expired' || !mounted.current)
        toast({ title: t(`deleteAccount.error.${error.reason}`), tone: 'negative' })
    },
  })
  const matches = typed.trim() === nickname
  const busy = deletion.isPending

  useEffect(() => {
    mounted.current = true
    // Runs after <Dialog> called showModal(), which would otherwise focus its close button first.
    input.current?.focus()
    return () => {
      mounted.current = false
    }
  }, [])

  function submit() {
    if (!matches || busy) return
    deletion.mutate(userId)
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose()
      }}
      title={t('deleteAccount.title')}
      description={t('deleteAccount.lead')}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
        className="space-y-4"
        data-testid="delete-account-form"
      >
        <section aria-labelledby={`${id}-deleted`} className="space-y-1.5">
          <h3 id={`${id}-deleted`} className="text-sm font-semibold">
            {t('deleteAccount.deleted.title')}
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {DELETED_ITEMS.map((item) => (
              <li key={item}>{t(`deleteAccount.deleted.${item}`)}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby={`${id}-anonymized`} className="space-y-1.5">
          <h3 id={`${id}-anonymized`} className="text-sm font-semibold">
            {t('deleteAccount.anonymized.title')}
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {ANONYMIZED_ITEMS.map((item) => (
              <li key={item}>{t(`deleteAccount.anonymized.${item}`)}</li>
            ))}
          </ul>
        </section>
        {/* The append-only admin audit log (V8) keeps before/after account snapshots. */}
        <p className="text-sm text-muted-foreground" data-testid="delete-account-audit-note">
          {t('deleteAccount.auditNote')}
        </p>
        <div className="space-y-2">
          <label htmlFor={`${id}-confirm`} className="block text-sm font-semibold">
            {t('deleteAccount.confirm.label', { nickname })}
          </label>
          <Input
            id={`${id}-confirm`}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            ref={input}
            value={typed}
            disabled={busy}
            aria-describedby={`${id}-hint`}
            onChange={(event) => {
              setTyped(event.target.value)
            }}
            data-testid="delete-account-confirm-input"
          />
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {t('deleteAccount.confirm.hint')}
          </p>
        </div>
        {deletion.error ? (
          <p role="alert" className="text-sm text-negative" data-testid="delete-account-error">
            {t(`deleteAccount.error.${deletion.error.reason}`)}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            {t('deleteAccount.cancel')}
          </Button>
          <Button
            type="submit"
            variant="destructive"
            disabled={!matches || busy}
            data-testid="delete-account-submit"
          >
            {busy
              ? t('deleteAccount.deleting')
              : deletion.isError
                ? t('deleteAccount.retry')
                : t('deleteAccount.submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
