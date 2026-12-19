import { motion } from 'framer-motion'
import { CreditCard, Inbox, Landmark, LayoutDashboard, ListFilter, ListOrdered, PiggyBank, RefreshCw, Settings, Tags } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Account } from '@shared/types'
import { MoniaMark, MoniaWordmark } from './Brand'
import { formatDateTime } from '../lib/format'
import { spring } from '../lib/motion'

export type Screen = 'dashboard' | 'transactions' | 'investments' | 'review' | 'categories' | 'rules' | 'settings'

/** Filtro aplicado ao abrir Transações a partir de outra tela (ex: categoria no Painel). */
export interface TransactionsFilter {
  month: string
  /** `null` é "Sem categoria". */
  categoryId: number | null
}

export interface Selection {
  screen: Screen
  accountId?: number
  filter?: TransactionsFilter
}

function SidebarItem({
  icon: Icon,
  label,
  selected,
  onClick,
  badge
}: {
  icon: LucideIcon
  label: string
  selected: boolean
  onClick: () => void
  badge?: number
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? 'page' : undefined}
      className={`press no-drag relative flex h-10 w-full items-center gap-3 rounded-control px-3 text-left ${selected ? 'text-on-nav-selected' : 'text-label hover:bg-fill-tertiary'}`}
    >
      {selected && (
        <motion.span
          layoutId="sidebar-selection"
          transition={spring}
          className="absolute inset-0 rounded-control bg-nav-selected shadow-nav"
        />
      )}
      <Icon
        size={18}
        strokeWidth={1.8}
        aria-hidden
        className={`relative shrink-0 ${selected ? '' : 'text-label-secondary'}`}
      />
      <span className={`relative flex-1 truncate font-semibold ${selected ? '' : 'font-medium'}`}>{label}</span>
      {badge ? (
        <span
          className={`tabular relative min-w-6 rounded-full px-2 text-center text-xs font-bold leading-6 ${selected ? 'bg-white/20' : 'bg-accent-tint text-accent-ink'}`}
          aria-label={`${badge} pendentes`}
        >
          {badge}
        </span>
      ) : null}
    </button>
  )
}

/** Títulos de seção: 12/700, discretos, na fonte da marca. */
function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-1 mt-5 px-3 text-xs font-bold text-label-tertiary first:mt-1">{children}</h2>
}

/** Source list no estilo do Finder, sobre o material translúcido da janela. */
export function Sidebar({
  selection,
  onSelect,
  accounts,
  lastSyncAt,
  syncing,
  onSync,
  reviewCount
}: {
  selection: Selection
  onSelect: (selection: Selection) => void
  accounts: Account[]
  lastSyncAt: string | null
  syncing: boolean
  onSync: () => void
  reviewCount: number
}) {
  const is = (screen: Screen, accountId?: number) =>
    selection.screen === screen && selection.accountId === accountId

  return (
    <nav
      aria-label="Navegação"
      className="drag flex w-[240px] shrink-0 flex-col bg-[var(--sidebar-background)] px-3 pb-3 [html[data-platform=darwin]_&]:bg-transparent"
    >
      {/* Faixa da barra de título: marca à esquerda (no macOS, depois dos semáforos). */}
      <div className="flex h-[68px] shrink-0 items-center gap-2.5 px-2 [html[data-platform=darwin]_&]:pl-[76px]">
        <MoniaMark size={28} />
        <MoniaWordmark size={20} />
      </div>
      <div className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
        <SectionTitle>Visão geral</SectionTitle>
        <SidebarItem icon={LayoutDashboard} label="Painel" selected={is('dashboard')} onClick={() => onSelect({ screen: 'dashboard' })} />
        <SidebarItem icon={ListFilter} label="Transações" selected={is('transactions')} onClick={() => onSelect({ screen: 'transactions' })} />
        <SidebarItem icon={PiggyBank} label="Investimentos" selected={is('investments')} onClick={() => onSelect({ screen: 'investments' })} />

        {accounts.length > 0 && <SectionTitle>Contas</SectionTitle>}
        {accounts.map((account) => (
          <SidebarItem
            key={account.id}
            icon={account.type === 'credit' ? CreditCard : Landmark}
            label={account.name}
            selected={is('transactions', account.id)}
            onClick={() => onSelect({ screen: 'transactions', accountId: account.id })}
          />
        ))}

        <SectionTitle>Organizar</SectionTitle>
        <SidebarItem
          icon={Inbox}
          label="Revisar"
          badge={reviewCount}
          selected={is('review')}
          onClick={() => onSelect({ screen: 'review' })}
        />
        <SidebarItem icon={Tags} label="Categorias" selected={is('categories')} onClick={() => onSelect({ screen: 'categories' })} />
        <SidebarItem icon={ListOrdered} label="Regras" selected={is('rules')} onClick={() => onSelect({ screen: 'rules' })} />
        <SidebarItem icon={Settings} label="Configurações" selected={is('settings')} onClick={() => onSelect({ screen: 'settings' })} />
      </div>

      {/* Sincronizar: cartão fixo no rodapé, com a hora da última sincronização. */}
      <button
        type="button"
        onClick={onSync}
        disabled={syncing}
        className="press no-drag mt-3 flex items-center gap-3 rounded-[20px] bg-control-bg p-2.5 pr-3 text-left shadow-card hover:shadow-control disabled:opacity-80"
      >
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-control bg-accent-tint text-accent-ink">
          <RefreshCw size={17} strokeWidth={1.8} aria-hidden className={syncing ? 'animate-spin' : ''} />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-bold">{syncing ? 'Sincronizando…' : 'Sincronizar'}</span>
          <span className="block truncate text-xs text-label-secondary">
            {lastSyncAt ? `Última: ${formatDateTime(lastSyncAt)}` : 'Nunca sincronizado'}
          </span>
        </span>
      </button>
    </nav>
  )
}
