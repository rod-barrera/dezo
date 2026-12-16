import { useState } from 'react'
import type { FormEvent } from 'react'
import { Pencil, UserRound } from "lucide-react"
import { TRAINING_TYPES, formatNumberInput, parseNumber } from '../model'
import type { AppData, UpdateData } from '../model'
import { AppDialog } from './AppDialog'

type ProfileProps = { data: AppData; update: UpdateData }

function profileFields(data: AppData) {
  return {
    trainingType: data.profile?.trainingType,
    name: data.profile?.name ?? '',
    weight: data.currentWeightKg === null ? '' : formatNumberInput(data.currentWeightKg),
    height: data.profile?.heightCm === undefined ? '' : formatNumberInput(data.profile.heightCm),
  }
}

export function PersonalProfile({ data, update }: ProfileProps) {
  const [editing, setEditing] = useState(false)
  const values = profileFields(data)
  const configured = Boolean(values.name || values.weight || values.height || values.trainingType)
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

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSubmitted(true)
    setSaveFailed(false)
    if (invalidWeight || invalidHeight) return
    setSaving(true)
    try {
      const saved = await update((current) => {
        const next = { ...current }
        if (values.weight !== initial.weight) next.currentWeightKg = weight
        if (values.name !== initial.name || values.height !== initial.height || values.trainingType !== initial.trainingType) {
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
          if (values.trainingType !== initial.trainingType) {
            if (values.trainingType) profile.trainingType = values.trainingType
            else delete profile.trainingType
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
      <form className="stack" onSubmit={save} noValidate>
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
        <label className="field">Tipo de entrenamiento
          <select disabled={saving} value={values.trainingType ?? ''} onChange={event =>
            setValues({ ...values, trainingType: TRAINING_TYPES.find(type => type === event.target.value) })}>
            <option value="">Sin definir</option>
            {TRAINING_TYPES.map(type => <option key={type}>{type}</option>)}
          </select>
        </label>
        {submitted && (invalidWeight || invalidHeight) && <p className="goals-error" role="alert">Si ingresas el peso o la estatura, usa un número mayor que cero.</p>}
        {saveFailed && <p className="goals-error" role="alert">No se pudo guardar el perfil. Intenta otra vez.</p>}
        <button className="button primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar perfil'}</button>
      </form>
    </AppDialog>
  )
}
