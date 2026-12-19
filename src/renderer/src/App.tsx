import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Sidebar, type Selection } from './components/Sidebar'
import { errorMessage, useAsync } from './lib/useAsync'
import { Categories } from './screens/Categories'
import { Dashboard } from './screens/Dashboard'
import { Investments } from './screens/Investments'
import { Review } from './screens/Review'
import { Rules } from './screens/Rules'
import { SettingsScreen } from './screens/Settings'
import { SyncSheet, type SyncState } from './screens/SyncSheet'
import { Transactions } from './screens/Transactions'

export function App() {
  const [selection, setSelection] = useState<Selection>({ screen: 'dashboard' })
  /** Incrementa quando os dados mudam (sync, recategorização), para as telas recarregarem. */
  const [dataVersion, setDataVersion] = useState(0)
  const [syncOpen, setSyncOpen] = useState(false)
  const [syncState, setSyncState] = useState<SyncState>({ status: 'idle' })
  const searchRef = useRef<HTMLInputElement>(null)

  const accounts = useAsync(() => window.api.listAccounts(), [dataVersion])
  const categories = useAsync(() => window.api.listCategories(), [dataVersion])
  const settings = useAsync(() => window.api.getSettings(), [dataVersion])
  const reviewGroups = useAsync(() => window.api.listReviewGroups(), [dataVersion])
  const bumpData = useCallback(() => setDataVersion((v) => v + 1), [])

  // Plataforma: decide o material da janela (vidro, Mica ou sólido) no CSS.
  useEffect(() => {
    void window.api.getAppearance().then(({ platform }) => {
      document.documentElement.dataset['platform'] = platform
    })
  }, [])

  /** `automatic` = disparada pelo app ao abrir, não por um clique. */
  const startSync = useCallback(async (automatic = false) => {
    setSyncOpen(true)
    setSyncState({ status: 'running', step: 'Iniciando…', startedAt: Date.now(), automatic })
    try {
      const result = await window.api.sync()
      setSyncState({ status: 'done', result, automatic })
      bumpData()
    } catch (error) {
      setSyncState({ status: 'failed', message: errorMessage(error) })
    }
  }, [bumpData])

  useEffect(
    () =>
      window.api.onSyncProgress(({ step }) =>
        setSyncState((state) =>
          state.status === 'running' ? { ...state, step } : { status: 'running', step, startedAt: Date.now() }
        )
      ),
    []
  )

  // Ao abrir o app, sincroniza sozinho (uma vez por abertura), se a Pluggy já estiver configurada.
  // O ref evita a segunda chamada do StrictMode e as recargas de `settings` depois do sync.
  const autoSyncStarted = useRef(false)
  useEffect(() => {
    const current = settings.data
    if (!current || autoSyncStarted.current) return
    autoSyncStarted.current = true
    if (current.pluggyConfigured && current.pluggyItemIds.length > 0) void startSync(true)
  }, [settings.data, startSync])

  // Sync automático que terminou sem avisos: o resumo fica um instante na tela e o sheet fecha sozinho.
  useEffect(() => {
    if (syncState.status !== 'done' || !syncState.automatic || syncState.result.errors.length > 0) return
    const timer = setTimeout(() => setSyncOpen(false), 2500)
    return () => clearTimeout(timer)
  }, [syncState])

  const openSync = useCallback(() => {
    setSyncState((state) => (state.status === 'running' ? state : { status: 'idle' }))
    setSyncOpen(true)
  }, [])

  // Comandos do menu de aplicativo (atalhos de teclado).
  useEffect(
    () =>
      window.api.onMenuCommand((command) => {
        switch (command) {
          case 'sync':
            openSync()
            break
          case 'settings':
            setSelection({ screen: 'settings' })
            break
          case 'search':
            setSelection((s) => (s.screen === 'transactions' ? s : { screen: 'transactions' }))
            setTimeout(() => searchRef.current?.focus(), 50)
            break
          case 'navigate-dashboard':
            setSelection({ screen: 'dashboard' })
            break
          case 'navigate-transactions':
            setSelection({ screen: 'transactions' })
            break
          case 'navigate-review':
            setSelection({ screen: 'review' })
            break
          case 'navigate-rules':
            setSelection({ screen: 'rules' })
            break
        }
      }),
    [openSync]
  )

  const categoryList = categories.data ?? []
  const accountList = accounts.data ?? []
  // Muda quando o filtro muda, para Transações remontar com o filtro novo (ou sem nenhum).
  const filterKey = selection.filter ? `${selection.filter.month}-${selection.filter.categoryId}` : ''
  const screenKey = `${selection.screen}-${selection.accountId ?? ''}-${filterKey}`

  return (
    <div className="flex h-full">
      <Sidebar
        selection={selection}
        onSelect={setSelection}
        accounts={accountList}
        lastSyncAt={settings.data?.lastSyncAt ?? null}
        syncing={syncState.status === 'running'}
        onSync={openSync}
        reviewCount={reviewGroups.data?.length ?? 0}
      />

      <main className="relative flex min-w-0 flex-1 flex-col bg-content-bg">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={screenKey}
            className="flex min-h-0 flex-1 flex-col"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
          >
            {selection.screen === 'dashboard' && (
              <Dashboard
                categories={categoryList}
                dataVersion={dataVersion}
                hasAccounts={accountList.length > 0}
                onSync={openSync}
                onOpenCategory={(month, categoryId) =>
                  setSelection({ screen: 'transactions', filter: { month, categoryId } })
                }
              />
            )}
            {selection.screen === 'transactions' && (
              <Transactions
                accounts={accountList}
                categories={categoryList}
                accountId={selection.accountId}
                initialFilter={selection.filter}
                dataVersion={dataVersion}
                onDataChanged={bumpData}
                searchRef={searchRef}
                onSync={openSync}
              />
            )}
            {selection.screen === 'investments' && <Investments dataVersion={dataVersion} onSync={openSync} />}
            {selection.screen === 'review' && (
              <Review categories={categoryList} dataVersion={dataVersion} onDataChanged={bumpData} />
            )}
            {selection.screen === 'categories' && (
              <Categories categories={categoryList} dataVersion={dataVersion} onDataChanged={bumpData} />
            )}
            {selection.screen === 'rules' && <Rules categories={categoryList} onDataChanged={bumpData} />}
            {selection.screen === 'settings' && settings.data && (
              <SettingsScreen settings={settings.data} onSaved={bumpData} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <SyncSheet
        open={syncOpen}
        state={syncState}
        onClose={() => setSyncOpen(false)}
        onStart={() => void startSync()}
        onOpenSettings={() => {
          setSyncOpen(false)
          setSelection({ screen: 'settings' })
        }}
      />
    </div>
  )
}
