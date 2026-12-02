import { useMutation } from '@tanstack/react-query'
import { apiClient } from '@/shared/api/client'

/** Why the deletion failed, mapped from the Problem `code` of `deleteMyAccount` (CT-03). */
export type DeleteAccountFailure = 'locked' | 'guest' | 'unauthorized' | 'unknown'

export class DeleteAccountError extends Error {
  constructor(readonly reason: DeleteAccountFailure) {
    super(`Account deletion failed: ${reason}`)
    this.name = 'DeleteAccountError'
  }
}

function reasonFor(status: number, code: string | undefined): DeleteAccountFailure {
  if (code === 'ACCOUNT_LOCKED') return 'locked'
  if (code === 'GUEST_CANNOT_DELETE_ACCOUNT') return 'guest'
  if (status === 401) return 'unauthorized'
  return 'unknown'
}

interface UseDeleteAccountOptions {
  /**
   * Runs even if the caller has unmounted: a 401 whose refresh fails clears the session, which
   * unmounts the account menu holding the dialog.
   */
  onError?: (error: DeleteAccountError) => void
}

function asFailure(error: unknown): DeleteAccountError {
  return error instanceof DeleteAccountError ? error : new DeleteAccountError('unknown')
}

/** DELETE /api/v1/me: the server revokes every session and clears the refresh cookie (204). */
export function useDeleteAccount({ onError }: UseDeleteAccountOptions = {}) {
  return useMutation({
    onError: (error) => onError?.(asFailure(error)),
    mutationFn: async () => {
      let result
      try {
        result = await apiClient.DELETE('/api/v1/me')
      } catch {
        throw new DeleteAccountError('unknown')
      }
      const { error, response } = result
      if (!response.ok) throw new DeleteAccountError(reasonFor(response.status, error?.code))
    },
  })
}
