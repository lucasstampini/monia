import { eq } from 'drizzle-orm'
import type { FinancialAdvice } from '@shared/types'
import type { Db } from './client'
import { settings } from './schema'

const KEY = 'financialAdvice'

/** Último panorama gerado pela IA, guardado para não chamar a IA a cada abertura do painel. */
export function getStoredFinancialAdvice(db: Db): FinancialAdvice | null {
  const row = db.select().from(settings).where(eq(settings.key, KEY)).get()
  if (!row) return null
  try {
    return JSON.parse(row.value) as FinancialAdvice
  } catch {
    return null
  }
}

export function storeFinancialAdvice(db: Db, advice: FinancialAdvice): void {
  const value = JSON.stringify(advice)
  db.insert(settings).values({ key: KEY, value }).onConflictDoUpdate({ target: settings.key, set: { value } }).run()
}
