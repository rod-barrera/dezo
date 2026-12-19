import { Check, Dumbbell, Scale, Utensils } from 'lucide-react'
import { useState } from 'react'
import { AppDialog } from './AppDialog'
import './section-switcher.css'

const currentSection = { name: 'Alimentación', icon: Utensils }
const sections = [
  currentSection,
  { name: 'Entrenamiento', icon: Dumbbell },
  { name: 'Peso', icon: Scale },
]

export function SectionSwitcher({ training, onChange }: { training: boolean; onChange: (value: boolean) => void }) {
  const [open, setOpen] = useState(false)
  const selected = sections[training ? 1 : 0]
  const CurrentIcon = selected.icon

  return (
    <>
      <button
        className="section-switcher-trigger"
        type="button"
        aria-label={`Cambiar de sección. Actual, ${selected.name}`}
        title="Cambiar de sección"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <CurrentIcon size={20} strokeWidth={1.65} aria-hidden="true" />
      </button>
      {open && (
        <AppDialog title="Secciones" className="section-switcher-dialog" onClose={() => setOpen(false)}>
          <ul className="section-switcher-list">
            {sections.map(({ name, icon: Icon }, index) => (
              <li key={name}>
                <button className="section-switcher-item" aria-current={name === selected.name || undefined}
                  disabled={index === 2} onClick={() => {
                    setOpen(false)
                    if (name !== selected.name) onChange(index === 1)
                  }}>
                <Icon size={18} strokeWidth={1.65} aria-hidden="true" />
                <span>{name}</span>
                {name === selected.name ? <Check size={17} aria-hidden="true" /> : <small>{index === 2 ? 'Próximamente' : index === 1 ? 'Beta' : ''}</small>}
                </button>
              </li>
            ))}
          </ul>
        </AppDialog>
      )}
    </>
  )
}
