export function DiaryTimeField({ value, onChange }: {
  value: string
  onChange: (time: string) => void
}) {
  function useCurrentTime() {
    const now = new Date()
    onChange(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)
  }

  return (
    <div className="diary-time-field">
      <label className="field">
        <span>Hora <span className="muted">(opcional)</span></span>
        <input type="time" value={value} onChange={(event) => onChange(event.target.value)} />
      </label>
      <div className="diary-time-actions">
        <button type="button" className="diary-text-button" onClick={useCurrentTime}>Usar hora actual</button>
        {value && <button type="button" className="diary-text-button" onClick={() => onChange('')}>Quitar hora</button>}
      </div>
    </div>
  )
}
