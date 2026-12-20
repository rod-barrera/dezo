import { useState, type ReactNode } from 'react'
import { ChevronRight, LockKeyhole, Goal, type LucideIcon } from 'lucide-react'
import { type AppData, type UpdateData, NUTRITION_OBJECTIVES } from '../model'
import { AppDialog } from './AppDialog'

export function ProfileItem({ icon: Icon, title, summary, locked, children }: {
  icon: LucideIcon
  title: string
  locked?: boolean
  summary?: string
  children: ReactNode | ((close: () => void) => ReactNode)
}) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return <>
    <button type="button" className="profile-item" disabled={locked} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Icon size={21} strokeWidth={1.7} aria-hidden />
      <span>{title}{summary && <small>{summary}</small>}</span>
      {locked ? <LockKeyhole size={16} aria-hidden /> : <ChevronRight size={17} aria-hidden />}
    </button>
    {open && (typeof children === 'function' ? children(close) :
      <AppDialog title={title} onClose={close}><div className="stack">{children}</div></AppDialog>)}
  </>
}

type Props = { data: AppData; update: UpdateData }
const labels = { deficit: 'Déficit', maintenance: 'Mantenimiento', surplus: 'Volumen', unset: 'Sin definir' }

export function NutritionObjective({ data, update }: Props) {
  return <ProfileItem title="Objetivo nutricional" summary={labels[data.profile?.objective ?? 'unset']} icon={Goal}>
    {close => <ObjectiveEditor data={data} update={update} close={close} />}
  </ProfileItem>
}

function ObjectiveEditor({ data, update, close }: Props & { close: () => void }) {
  const [value, setValue] = useState(data.profile?.objective)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  async function save() {
    setSaving(true)
    const saved = await update(current => {
      const next = { ...current }
      const profile = { ...current.profile }
      if (value) profile.objective = value
      else delete profile.objective
      if (Object.keys(profile).length) next.profile = profile
      else delete next.profile
      return next
    })
    if (saved) close()
    else {
      setSaving(false)
      setError(true)
    }
  }
  return <AppDialog title="Objetivo nutricional" onClose={close} closeDisabled={saving}>
    <div className="stack">
      <fieldset className="planning-goal-modes" aria-label="Objetivo nutricional" disabled={saving}>
        {[...NUTRITION_OBJECTIVES, undefined].map(option =>
          <label key={option ?? 'unset'} className="planning-goal-mode">
            <input type="radio" name="objective" checked={option === value} onChange={() => setValue(option)} />
            {labels[option ?? 'unset']}
          </label>)}
      </fieldset>
      <p className="muted goals-note">Tu elección no modifica las calorías ni los macros que configuraste.</p>
      {error && <p role="alert">No se pudo guardar el objetivo.</p>}
      <button className="button primary" disabled={saving} onClick={save}>Guardar objetivo</button>
    </div>
  </AppDialog>
}

export function Preference({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="profile-preference">
    <span>{label}</span>
    <input className="visually-hidden" type="checkbox" role="switch" checked={checked} onChange={e => onChange(e.target.checked)}/>
    <span className="profile-switch-track" aria-hidden="true"/>
  </label>
}
