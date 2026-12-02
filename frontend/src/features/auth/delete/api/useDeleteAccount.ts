import { useMutation } from '@tanstack/react-query'
import createClient from 'openapi-fetch'
import { useAuthStore } from '@/shared/api/authStore'
import { DEFAULT_BASE_URL } from '@/shared/api/baseUrl'
import { refreshSession } from '@/shared/api/refresh'
import type { paths } from '@/shared/api/schema.gen'

/**
 * Why the deletion failed, from the Problem `code` of `deleteMyAccount` (CT-03) or from the client:
 * - `expired`: the session is gone (refresh said so); the account menu unmounts with it.
 * - `unverified`: the server could not confirm the session (refresh unavailable); still signed in.
 * - `identityChanged`: the signed-in account is no longer the one whose nickname was confirmed.
 * - `server`: any other HTTP error. `network`: no answer at all.
 */
export type DeleteAccountFailure =
  'locked' | 'guest' | 'expired' | 'unverified' | 'identityChanged' | 'server' | 'network'

export class DeleteAccountError extends Error {
  constructor(readonly reason: DeleteAccountFailure) {
    super(`Account deletion failed: ${reason}`)
    this.name = 'DeleteAccountError'
  }
}

/**
 * A bare client on purpose: the shared `apiClient` replays a request after a refresh with whatever
 * token the refresh returned. The refresh cookie may by then belong to another account (switched in
 * another tab), and `DELETE /api/v1/me` deletes whoever the token names. Every attempt here is sent
 * only after checking that the in-memory session still belongs to the confirmed account.
 */
const client = createClient<paths>({
  baseUrl: DEFAULT_BASE_URL,
  credentials: 'include',
  fetch: (request) => globalThis.fetch(request),
})

function reasonFor(status: number, code: string | undefined): DeleteAccountFailure {
  if (code === 'ACCOUNT_LOCKED') return 'locked'
  if (code === 'GUEST_CANNOT_DELETE_ACCOUNT') return 'guest'
  if (status === 401) return 'unverified'
  return 'server'
}

async function deleteAs(confirmedUserId: string) {
  const { accessToken, user } = useAuthStore.getState()
  if (!user || !accessToken) throw new DeleteAccountError('expired')
  if (user.id !== confirmedUserId) throw new DeleteAccountError('identityChanged')
  try {
    return await client.DELETE('/api/v1/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new DeleteAccountError('network')
  }
}

async function deleteAccount(confirmedUserId: string): Promise<void> {
  let result = await deleteAs(confirmedUserId)
  if (result.response.status === 401) {
    // This 401 may arrive late, after another account took over the session (switched in another
    // tab). Refreshing then would only disturb that account's session, so stop before it.
    const current = useAuthStore.getState().user
    if (current && current.id !== confirmedUserId) throw new DeleteAccountError('identityChanged')
    // The access token expired: refresh once, then retry only if it is still the same account.
    const outcome = await refreshSession()
    if (outcome === 'expired') throw new DeleteAccountError('expired')
    if (outcome === 'unavailable') throw new DeleteAccountError('unverified')
    result = await deleteAs(confirmedUserId)
  }
  const { error, response } = result
  if (!response.ok) throw new DeleteAccountError(reasonFor(response.status, error?.code))
}

function asFailure(error: unknown): DeleteAccountError {
  return error instanceof DeleteAccountError ? error : new DeleteAccountError('network')
}

interface UseDeleteAccountOptions {
  /**
   * Both run even if the caller has unmounted (they live on the mutation, not on the observer): the
   * session can be cleared by another request while DELETE is pending, which unmounts the dialog.
   */
  onSuccess?: (deletedUserId: string) => void
  onError?: (error: DeleteAccountError) => void
}

/**
 * DELETE /api/v1/me for the account whose nickname the user confirmed (`mutate(userId)`). The server
 * revokes every session and clears the refresh cookie (204).
 */
export function useDeleteAccount({ onSuccess, onError }: UseDeleteAccountOptions = {}) {
  return useMutation<unknown, DeleteAccountError, string>({
    mutationFn: async (confirmedUserId) => {
      try {
        await deleteAccount(confirmedUserId)
      } catch (error) {
        throw asFailure(error)
      }
    },
    onSuccess: (_data, deletedUserId) => onSuccess?.(deletedUserId),
    onError: (error) => onError?.(error),
  })
}
