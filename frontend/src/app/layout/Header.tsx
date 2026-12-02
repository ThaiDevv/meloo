import { Trophy, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router-dom'
import { AccountMenu } from '@/features/auth/AccountMenu'
import { cn } from '@/shared/lib/utils'
import { Logo } from '@/shared/ui/Logo'
import { ThemeToggle } from '@/shared/ui/ThemeToggle'
import { LanguageSwitcher } from '../LanguageSwitcher'

const NAV_ITEMS = [
  { to: '/rooms', key: 'nav.rooms', Icon: Users },
  { to: '/leaderboard', key: 'nav.leaderboard', Icon: Trophy },
] as const

export function Header() {
  const { t } = useTranslation('common')
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-2 sm:gap-4">
          <Link to="/" aria-label={t('appName')} className="rounded-lg">
            <Logo />
          </Link>
          <nav aria-label={t('nav.label')}>
            <ul className="flex items-center gap-1">
              {NAV_ITEMS.map(({ to, key, Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className={({ isActive }) =>
                      cn(
                        'flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-raised hover:text-foreground',
                        isActive && 'bg-raised text-foreground',
                      )
                    }
                  >
                    <Icon aria-hidden className="size-4 shrink-0" />
                    <span className="sr-only sm:not-sr-only">{t(key)}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
    </header>
  )
}
