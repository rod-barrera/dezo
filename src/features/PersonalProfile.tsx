import { useState } from 'react'
import type { FormEvent } from 'react'
import { Pencil, UserRound } from "lucide-react"
import { recalculateWeight } from '../macroGoals'
import { formatNumberInput, parseNumber, todayKey } from '../model'
import type { AppData, UpdateData } from '../model'
import { AppDialog } from './AppDialog'

type ProfileProps = { data: AppData; update: UpdateData }

function profileFields(data: AppData) {
  return {
    name: data.profile?.name ?? '',
    weight: data.currentWeightKg === null ? '' : formatNumberInput(data.currentWeightKg),
    height: data.profile?.heightCm === undefined ? '' : formatNumberInput(data.profile.heightCm),
  }
}

export function PersonalProfile({ data, update }: ProfileProps) {
  const [editing, setEditing] = useState(false)
  const values = profileFields(data)
  const configured = Boolean(values.name || values.weight || values.height)
  const details = [values.weight && `${values.weight} kg`, values.height && `${values.height} cm`].filter(Boolean).join(' · ')

  return (
    <section aria-label="Datos personales">
      <button type="button" className="profile-card" aria-haspopup="dialog" aria-label={configured ? 'Editar perfil' : 'Configurar perfil'} onClick={() => setEditing(true)}>
        <span className="profile-avatar">{Array.from(values.name)[0]?.toLocaleUpperCase('es') || <UserRound size={22} />}</span>
        <span>{values.name || 'Datos personales'}<small>{details || 'Añade tu peso y estatura'}</small></span>
        <span>{configured ? 'Editar' : 'Configurar'} <Pencil size={16} /></span>
      </button>
      {editing && <ProfileEditor data={data} update={update} title={configured ? 'Editar perfil' : 'Configurar perfil'} onClose={() => setEditing(false)} />}
    </section>
  )
}

function ProfileEditor({ data, update, title, onClose }: ProfileProps & { title: string; onClose: () => void }) {
  const [initial] = useState(() => profileFields(data))
  const [values, setValues] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const weight = parseNumber(values.weight)
  const height = parseNumber(values.height)
  const invalidWeight = Boolean(values.weight.trim()) && (weight === null || weight <= 0)
  const invalidHeight = Boolean(values.height.trim()) && (height === null || height <= 0)

  const [review, setReview] = useState(false)
  const [problem, setProblem] = useState('')
  async function save(event?: FormEvent<HTMLFormElement>, recalculate?: boolean) {
    event?.preventDefault()
    if (saving) return
    setSubmitted(true)
    setSaveFailed(false)
    if (invalidWeight || invalidHeight) return
    const today = todayKey()
    if (weight && weight !== data.currentWeightKg && recalculate === undefined) {
      let changes = true
      setProblem('')
      try {
        changes = recalculateWeight(data, weight, today) !== data
      } catch {
        setProblem('El nuevo peso supera las calorías disponibles en alguna meta. Puedes guardar solo el peso.')
      }
      if (changes) { setReview(true); return }
    }
    setSaving(true)
    try {
      const saved = await update((current) => {
        const next = { ...(recalculate && weight ? recalculateWeight(current, weight, today) : current) }
        if (values.weight !== initial.weight) next.currentWeightKg = weight
        if (values.name !== initial.name || values.height !== initial.height) {
          const profile = { ...current.profile }
          if (values.name !== initial.name) {
            const name = values.name.trim()
            if (name) profile.name = name
            else delete profile.name
          }
          if (values.height !== initial.height) {
            if (height !== null) profile.heightCm = height
            else delete profile.heightCm
          }
          if (Object.keys(profile).length) next.profile = profile
          else delete next.profile
        }
        return next
      })
      if (saved) onClose()
      else setSaveFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppDialog title={title} onClose={onClose} closeDisabled={saving} className="goals-profile-dialog">
      {review ? <div className="stack">
        <h3>¿Recalcular las metas con {values.weight} kg?</h3>
        <p className="muted">Se actualizarán las metas en g/kg y el macro restante desde hoy, incluidas las programaciones futuras. Los días anteriores se conservan.</p>
        {problem && <p role="alert">{problem}</p>}
        {saveFailed && <p role="alert">No se pudo guardar el perfil.</p>}
        <button className="button primary" disabled={saving || !!problem} onClick={() => void save(undefined,true)}>Guardar y recalcular</button>
        <button className="button quiet" disabled={saving} onClick={() => void save(undefined,false)}>Conservar metas y guardar perfil</button>
        <button className="button quiet" disabled={saving} onClick={() => setReview(false)}>Volver</button>
      </div> : <form className="stack" onSubmit={save} noValidate>
        <p className="muted goals-note">Todos los campos son opcionales.</p>
        <label className="field">Nombre o apodo
          <input type="text" autoComplete="nickname" value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} disabled={saving} />
        </label>
        <label className="field">Peso actual (kg)
          <input type="text" inputMode="decimal" value={values.weight} onChange={(event) => setValues({ ...values, weight: event.target.value })} disabled={saving} aria-invalid={submitted && invalidWeight} />
        </label>
        <label className="field">Estatura (cm)
          <input type="text" inputMode="decimal" value={values.height} onChange={(event) => setValues({ ...values, height: event.target.value })} disabled={saving} aria-invalid={submitted && invalidHeight} />
        </label>
        {submitted && (invalidWeight || invalidHeight) && <p className="goals-error" role="alert">Si ingresas el peso o la estatura, usa un número mayor que cero.</p>}
        {saveFailed && <p className="goals-error" role="alert">No se pudo guardar el perfil. Intenta otra vez.</p>}
        <button className="button primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar perfil'}</button>
      </form>}
    </AppDialog>
  )
}
