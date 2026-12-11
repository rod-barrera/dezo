import { useState } from 'react'

export function DeleteDiaryItem({ message, label, onConfirm, onCancel }: {
  message: string
  label: string
  onConfirm: () => Promise<boolean>
  onCancel: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  return (
    <div className="stack">
      <p>{message}</p>
      {error && <p className="diary-error" role="alert">{error}</p>}
      <div className="diary-inline diary-confirm-actions">
        <button className="button quiet" type="button" disabled={saving} onClick={onCancel}>Cancelar</button>
        <button className="button danger-fill" type="button" disabled={saving} onClick={async () => {
          setSaving(true)
          setError('')
          try {
            if (!await onConfirm()) setError('No se pudo borrar. Intenta otra vez.')
          } finally {
            setSaving(false)
          }
        }}>{label}</button>
      </div>
    </div>
  )
}
