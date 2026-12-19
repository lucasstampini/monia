import { AnimatePresence, motion } from 'framer-motion'
import { Wand2, X } from 'lucide-react'
import { useEffect } from 'react'
import { spring } from '../lib/motion'

/** Aviso flutuante em pílula navy, no rodapé da tela. Some sozinho depois de alguns segundos. */
export function Toast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(onClose, 4500)
    return () => clearTimeout(timer)
  }, [message, onClose])

  return (
    <AnimatePresence>
      {message && (
        <motion.div
          role="status"
          className="pointer-events-auto absolute bottom-6 left-1/2 z-30 flex max-w-[80%] -translate-x-1/2 items-center gap-3 rounded-full bg-primary py-2 pl-3 pr-2 text-on-primary shadow-panel"
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10 }}
          transition={spring}
        >
          <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-mint text-brand-ink">
            <Wand2 size={14} strokeWidth={2} aria-hidden />
          </span>
          <span className="truncate font-semibold">{message}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar aviso"
            className="press no-drag inline-flex size-7 shrink-0 items-center justify-center rounded-full opacity-70 hover:bg-white/10 hover:opacity-100"
          >
            <X size={14} strokeWidth={2} aria-hidden />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
