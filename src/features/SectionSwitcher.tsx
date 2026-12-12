import { Check, Dumbbell, Scale, Utensils } from 'lucide-react'
import { useState } from 'react'
import { AppDialog } from './AppDialog'
import './section-switcher.css'

const currentSection = { name: 'Alimentación', icon: Utensils, active: true }
const sections = [
  currentSection,
  { name: 'Entrenamiento', icon: Dumbbell, active: false },
  { name: 'Peso', icon: Scale, active: false },
]

export function SectionSwitcher() {
  const [open, setOpen] = useState(false)
  const CurrentIcon = currentSection.icon

  return (
    <>
      <button
        className="section-switcher-trigger"
        type="button"
        aria-label={`Cambiar de sección. Actual, ${currentSection.name}`}
        title="Cambiar de sección"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <CurrentIcon size={18} strokeWidth={1.65} aria-hidden="true" />
      </button>
      {open && (
        <AppDialog title="Secciones" className="section-switcher-dialog" onClose={() => setOpen(false)}>
          <ul className="section-switcher-list">
            {sections.map(({ name, icon: Icon, active }) => (
              <li key={name} aria-current={active ? 'true' : undefined} className="section-switcher-item">
                <Icon size={18} strokeWidth={1.65} aria-hidden="true" />
                <span>{name}</span>
                {active ? <Check size={17} aria-hidden="true" /> : <small>Próximamente</small>}
              </li>
            ))}
          </ul>
        </AppDialog>
      )}
    </>
  )
}
