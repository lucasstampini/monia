import { motion } from 'framer-motion'
import { useId } from 'react'
import { spring } from '../lib/motion'

interface Option<T extends string | number> {
  value: T
  label: string
}

/** Segmented control: a pílula branca selecionada desliza entre as opções. */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel
}: {
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
  ariaLabel: string
}) {
  const layoutId = useId()
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="no-drag inline-flex h-9 rounded-control bg-field-bg p-[3px]">
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={`relative rounded-[9px] px-3.5 text-sm font-semibold transition-colors ${selected ? 'text-label' : 'text-label-secondary hover:text-label'}`}
          >
            {selected && (
              <motion.span
                layoutId={layoutId}
                transition={spring}
                className="absolute inset-0 rounded-[9px] bg-control-bg shadow-nav"
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
