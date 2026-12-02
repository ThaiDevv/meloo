import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import unauthorizedExample from '../../../../../contracts/examples/common/problem.unauthorized.401.json'
import lockedExample from '../../../../../contracts/examples/audio/problem.forbidden.403.json'
import guestCannotDeleteExample from '../../../../../contracts/examples/identity/problem.guest-cannot-delete-account.403.json'
import { server } from '@/mocks/server'
import { useAuthStore, type AuthSession } from '@/shared/api/authStore'
import { useSessionStore } from '@/shared/session/store'
import { useToastStore } from '@/shared/ui/toast-store'
import { AccountMenu } from '../AccountMenu'
import { resetAuthMock } from '../mocks'
import { resetSessionRestoreForTests } from '../useSessionRestore'

const PROBLEM = { 'Content-Type': 'application/problem+json' }

const session: AuthSession = {
  accessToken: 'mock-registered-token',
  tokenType: 'Bearer',
  expiresAt: '2026-10-23T13:25:00Z',
  user: {
    id: 'b41c7d90-2e84-4a3c-9c71-8f21e5b73012',
    kind: 'REGISTERED',
    role: 'USER',
    nickname: 'MinhNhac',
    email: 'minh.nhac@example.com',
    rankPoints: 1450,
    linkedProviders: ['GOOGLE'],
    profileCompleted: true,
    createdAt: '2026-10-20T09:15:00Z',
  },
}

/** Account B: what the refresh cookie may hold after a switch of account in another tab. */
const otherSession: AuthSession = {
  accessToken: 'mock-other-token',
  tokenType: 'Bearer',
  expiresAt: '2026-10-23T13:40:00Z',
  user: {
    ...session.user,
    id: 'd51c7d90-2e84-4a3c-9c71-8f21e5b73077',
    nickname: 'LanAnh',
    email: 'lan.anh@example.com',
  },
}

const unauthorized = () => HttpResponse.json(unauthorizedExample, { status: 401, headers: PROBLEM })

function lastToast() {
  return useToastStore.getState().toasts.at(-1)
}

function Shell() {
  return (
    <>
      <AccountMenu />
      <Outlet />
    </>
  )
}

/** Header menu above the routes, starting on /profile so "back to home" is observable. */
function renderApp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(['profile'], { nickname: 'MinhNhac' })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/profile']}>
        <Routes>
          <Route element={<Shell />}>
            <Route path="/" element={<p>home page</p>} />
            <Route path="/profile" element={<p>profile page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return queryClient
}

async function openDialog() {
  await userEvent.click(screen.getByTestId('account-menu-trigger'))
  await userEvent.click(screen.getByTestId('account-menu-delete'))
  return screen.getByRole('dialog', { name: 'Xóa tài khoản?' })
}

beforeAll(() => {
  // jsdom has no modal <dialog>; mimic what the browser does with the `open` attribute.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})

beforeEach(() => {
  resetAuthMock()
  resetSessionRestoreForTests()
  useToastStore.setState({ toasts: [] })
  act(() => {
    useAuthStore.getState().setSession(session)
  })
})

afterEach(() => {
  // Unmount first: clearing the session under a mounted menu would start a session restore.
  cleanup()
  act(() => {
    useAuthStore.getState().clear()
    useSessionStore.getState().setRole(null)
  })
  resetSessionRestoreForTests()
})

describe('DeleteAccountDialog', () => {
  it('lists deleted and anonymized data and unlocks the button only for the exact nickname', async () => {
    renderApp()
    const dialog = await openDialog()

    expect(dialog).toHaveAccessibleDescription(
      'Thao tác này không thể hoàn tác. Bạn sẽ bị đăng xuất khỏi mọi thiết bị.',
    )
    const deleted = within(dialog).getByRole('region', { name: 'Bị xóa vĩnh viễn' })
    expect(within(deleted).getAllByRole('listitem')).toHaveLength(4)
    expect(deleted).toHaveTextContent('Liên kết đăng nhập Google/Facebook')
    const anonymized = within(dialog).getByRole('region', { name: 'Được giữ lại nhưng ẩn danh' })
    expect(within(anonymized).getAllByRole('listitem')).toHaveLength(3)
    expect(anonymized).toHaveTextContent('dưới tên ẩn danh')

    const input = within(dialog).getByLabelText('Gõ biệt danh “MinhNhac” để xác nhận')
    const submit = within(dialog).getByTestId('delete-account-submit')
    expect(input).toHaveFocus()
    expect(submit).toBeDisabled()

    await userEvent.type(input, 'minhnhac')
    expect(submit).toBeDisabled()

    await userEvent.clear(input)
    await userEvent.type(input, 'MinhNha')
    expect(submit).toBeDisabled()

    await userEvent.type(input, 'c')
    expect(submit).toBeEnabled()
  })

  it('does not call the API when Enter is pressed with a wrong nickname', async () => {
    let calls = 0
    server.use(
      http.delete('*/api/v1/me', () => {
        calls++
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderApp()
    const dialog = await openDialog()
    await userEvent.type(within(dialog).getByRole('textbox'), 'someone{Enter}')
    expect(calls).toBe(0)
    expect(screen.getByText('profile page')).toBeInTheDocument()
  })

  it('deletes the account by keyboard, clears the token, goes home and shows a toast', async () => {
    let method: string | undefined
    server.use(
      http.delete('*/api/v1/me', ({ request }) => {
        method = request.method
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const queryClient = renderApp()

    // Keyboard only: focus the trigger, open the menu, reach "Delete account", confirm with Enter.
    screen.getByTestId('account-menu-trigger').focus()
    await userEvent.keyboard('{Enter}')
    screen.getByTestId('account-menu-delete').focus()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('MinhNhac{Enter}')

    expect(await screen.findByText('home page')).toBeInTheDocument()
    expect(method).toBe('DELETE')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()
    expect(useSessionStore.getState().role).toBeNull()
    expect(queryClient.getQueryData(['profile'])).toBeUndefined()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({
      title: 'Đã xóa tài khoản của bạn.',
      tone: 'positive',
    })
  })

  it('shows the reason on failure, keeps the session and lets the user retry', async () => {
    server.use(
      http.delete('*/api/v1/me', () =>
        HttpResponse.json(lockedExample, { status: 403, headers: PROBLEM }),
      ),
    )
    renderApp()
    const dialog = await openDialog()
    await userEvent.type(within(dialog).getByRole('textbox'), 'MinhNhac')
    await userEvent.click(within(dialog).getByTestId('delete-account-submit'))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Tài khoản đang bị khóa nên chưa tự xóa được.',
    )
    expect(useAuthStore.getState().accessToken).toBe('mock-registered-token')
    expect(screen.getByText('profile page')).toBeInTheDocument()

    const retry = within(dialog).getByRole('button', { name: 'Thử xóa lại' })
    expect(retry).toBeEnabled()

    server.use(http.delete('*/api/v1/me', () => new HttpResponse(null, { status: 204 })))
    await userEvent.click(retry)

    expect(await screen.findByText('home page')).toBeInTheDocument()
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it.each([
    [
      'guest account',
      () => HttpResponse.json(guestCannotDeleteExample, { status: 403, headers: PROBLEM }),
      'Tài khoản khách không tự xóa được',
    ],
    [
      'server error',
      () => new HttpResponse(null, { status: 500 }),
      'Máy chủ gặp lỗi nên tài khoản chưa bị xóa.',
    ],
    [
      'network failure',
      () => HttpResponse.error(),
      'Không kết nối được tới máy chủ. Kiểm tra kết nối rồi thử lại.',
    ],
  ])('explains a %s', async (_name, reply, message) => {
    server.use(http.delete('*/api/v1/me', reply))
    renderApp()
    const dialog = await openDialog()
    await userEvent.type(within(dialog).getByRole('textbox'), 'MinhNhac{Enter}')
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(message)
    expect(useAuthStore.getState().accessToken).toBe('mock-registered-token')
  })

  it('closes on Escape and on Cancel, returning focus to the menu trigger', async () => {
    renderApp()
    const trigger = screen.getByTestId('account-menu-trigger')

    // jsdom does not turn Esc into the native `cancel` event a browser fires on a modal <dialog>.
    const opened = await openDialog()
    act(() => {
      opened.dispatchEvent(new Event('cancel', { cancelable: true }))
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()

    const dialog = await openDialog()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(useAuthStore.getState().accessToken).toBe('mock-registered-token')
  })

  it('explains an expired session with a toast once the session is gone', async () => {
    // Default mocks: DELETE answers 401 without a mock user, and the refresh fails the same way.
    renderApp()
    const dialog = await openDialog()
    await userEvent.type(within(dialog).getByRole('textbox'), 'MinhNhac{Enter}')

    expect(await screen.findByTestId('account-menu-login-btn')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({
      title: 'Phiên đăng nhập đã hết hạn nên tài khoản chưa bị xóa. Hãy đăng nhập lại rồi thử lại.',
      tone: 'negative',
    })
  })

  it('keeps the session and gives a neutral reason when the refresh is unavailable', async () => {
    server.use(
      http.delete('*/api/v1/me', unauthorized),
      http.post('*/api/v1/auth/refresh', () => new HttpResponse(null, { status: 503 })),
    )
    renderApp()
    const dialog = await openDialog()
    await userEvent.type(within(dialog).getByRole('textbox'), 'MinhNhac{Enter}')

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Chưa xác minh được phiên đăng nhập nên tài khoản chưa bị xóa.',
    )
    expect(useAuthStore.getState().accessToken).toBe('mock-registered-token')
    expect(within(dialog).getByRole('button', { name: 'Thử xóa lại' })).toBeEnabled()
  })

  it('never sends DELETE for another account after a refresh switched it [B1]', async () => {
    const sentWith: (string | null)[] = []
    server.use(
      http.delete('*/api/v1/me', ({ request }) => {
        sentWith.push(request.headers.get('Authorization'))
        return request.headers.get('Authorization') === 'Bearer mock-other-token'
          ? new HttpResponse(null, { status: 204 })
          : unauthorized()
      }),
      // The refresh cookie now belongs to account B (signed in from another tab).
      http.post('*/api/v1/auth/refresh', () => HttpResponse.json(otherSession)),
    )
    renderApp()
    const dialog = await openDialog()
    await userEvent.type(within(dialog).getByRole('textbox'), 'MinhNhac{Enter}')

    await waitFor(() => {
      expect(lastToast()).toMatchObject({
        title:
          'Tài khoản đang đăng nhập đã thay đổi nên chưa xóa gì cả. Hãy mở lại mục Xóa tài khoản và xác nhận đúng tài khoản.',
        tone: 'negative',
      })
    })
    expect(sentWith).toEqual(['Bearer mock-registered-token'])
    expect(useAuthStore.getState().user?.nickname).toBe('LanAnh')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('profile page')).toBeInTheDocument()
    expect(useToastStore.getState().toasts.some((x) => x.tone === 'positive')).toBe(false)
  })

  it('retries once with the refreshed token when it is still the confirmed account', async () => {
    const sentWith: (string | null)[] = []
    server.use(
      http.delete('*/api/v1/me', ({ request }) => {
        sentWith.push(request.headers.get('Authorization'))
        return request.headers.get('Authorization') === 'Bearer mock-refreshed-token'
          ? new HttpResponse(null, { status: 204 })
          : unauthorized()
      }),
      http.post('*/api/v1/auth/refresh', () =>
        HttpResponse.json({ ...session, accessToken: 'mock-refreshed-token' }),
      ),
    )
    renderApp()
    const dialog = await openDialog()
    await userEvent.type(within(dialog).getByRole('textbox'), 'MinhNhac{Enter}')

    expect(await screen.findByText('home page')).toBeInTheDocument()
    expect(sentWith).toEqual(['Bearer mock-registered-token', 'Bearer mock-refreshed-token'])
    expect(lastToast()).toMatchObject({ title: 'Đã xóa tài khoản của bạn.', tone: 'positive' })
  })

  it('still goes home, toasts and clears the cache if the session ends while DELETE is pending [M1]', async () => {
    let release = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let received = false
    server.use(
      http.delete('*/api/v1/me', async () => {
        received = true
        await gate
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const queryClient = renderApp()
    const dialog = await openDialog()
    await userEvent.type(within(dialog).getByRole('textbox'), 'MinhNhac{Enter}')
    await waitFor(() => {
      expect(received).toBe(true)
    })

    // Another request's refresh failed meanwhile (or a logout finished): the dialog unmounts.
    act(() => {
      useAuthStore.getState().clear()
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    release()
    expect(await screen.findByText('home page')).toBeInTheDocument()
    expect(lastToast()).toMatchObject({ title: 'Đã xóa tài khoản của bạn.', tone: 'positive' })
    expect(queryClient.getQueryData(['profile'])).toBeUndefined()
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('leaves the session, cache and page of account B alone when the 204 for A arrives late [M3]', async () => {
    let release = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let received = false
    const sentWith: (string | null)[] = []
    server.use(
      http.delete('*/api/v1/me', async ({ request }) => {
        received = true
        sentWith.push(request.headers.get('Authorization'))
        await gate
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const queryClient = renderApp()
    const dialog = await openDialog()
    await userEvent.type(within(dialog).getByRole('textbox'), 'MinhNhac{Enter}')
    await waitFor(() => {
      expect(received).toBe(true)
    })

    // Account B takes over the session (switched in another tab, restored by a refresh).
    act(() => {
      useAuthStore.getState().setSession(otherSession)
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    release()
    await waitFor(() => {
      expect(lastToast()).toMatchObject({
        title:
          'Tài khoản bạn đã xác nhận xóa đã được xóa. Phiên hiện tại thuộc tài khoản khác nên được giữ nguyên; nếu sau đó bị đăng xuất, hãy đăng nhập lại.',
      })
    })
    expect(sentWith).toEqual(['Bearer mock-registered-token'])
    // B is untouched: session, query cache and the page B is on.
    expect(useAuthStore.getState().accessToken).toBe('mock-other-token')
    expect(useAuthStore.getState().user?.nickname).toBe('LanAnh')
    expect(useSessionStore.getState().role).toBe('USER')
    expect(queryClient.getQueryData(['profile'])).toEqual({ nickname: 'MinhNhac' })
    expect(screen.getByText('profile page')).toBeInTheDocument()
    expect(screen.queryByText('home page')).not.toBeInTheDocument()
    expect(useToastStore.getState().toasts.some((x) => x.tone === 'positive')).toBe(false)
  })

  it('does not refresh when the 401 for A arrives late, after B took over [M3]', async () => {
    let release = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let received = false
    let refreshes = 0
    let deletes = 0
    server.use(
      http.delete('*/api/v1/me', async () => {
        deletes++
        received = true
        await gate
        return unauthorized()
      }),
      http.post('*/api/v1/auth/refresh', () => {
        refreshes++
        return new HttpResponse(null, { status: 503 })
      }),
    )
    renderApp()
    const dialog = await openDialog()
    await userEvent.type(within(dialog).getByRole('textbox'), 'MinhNhac{Enter}')
    await waitFor(() => {
      expect(received).toBe(true)
    })
    act(() => {
      useAuthStore.getState().setSession(otherSession)
    })

    release()
    await waitFor(() => {
      expect(lastToast()).toMatchObject({
        title:
          'Tài khoản đang đăng nhập đã thay đổi nên chưa xóa gì cả. Hãy mở lại mục Xóa tài khoản và xác nhận đúng tài khoản.',
        tone: 'negative',
      })
    })
    expect(refreshes).toBe(0)
    expect(deletes).toBe(1)
    expect(useAuthStore.getState().accessToken).toBe('mock-other-token')
    expect(screen.getByText('profile page')).toBeInTheDocument()
  })

  it('moves focus back only after the modal dialog is gone [M2]', async () => {
    renderApp()
    const trigger = screen.getByTestId('account-menu-trigger')

    for (const close of ['escape', 'cancel'] as const) {
      const dialog = await openDialog()
      // A browser ignores focus() outside an open modal <dialog> (the page is inert), so record
      // whether the dialog was still in the document whenever the trigger is focused.
      const dialogPresent: boolean[] = []
      const record = () => {
        dialogPresent.push(document.querySelector('dialog') !== null)
      }
      trigger.addEventListener('focus', record)
      if (close === 'escape') {
        act(() => {
          dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
        })
      } else {
        await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }))
      }
      await waitFor(() => {
        expect(trigger).toHaveFocus()
      })
      expect(dialogPresent).toEqual([false])
      trigger.removeEventListener('focus', record)
    }
  })

  it('warns every user about the append-only admin audit log', async () => {
    renderApp()
    const dialog = await openDialog()
    const kept = within(dialog).getByRole('region', { name: 'Được giữ lại nhưng ẩn danh' })
    expect(within(kept).getAllByRole('listitem')).toHaveLength(3)
    expect(within(dialog).getByTestId('delete-account-audit-note')).toHaveTextContent(
      'nhật ký vẫn giữ mã định danh nội bộ và thông tin tài khoản lúc đó (có thể gồm biệt danh và email)',
    )
  })
})
