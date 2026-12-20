import { useEffect, useMemo, useState } from 'react'
import { appDataSchema } from '../backup'
import { commitDiaryCorrection, reviewDiaryCorrection } from '../diaryCorrection'
import type { AppData, UpdateData } from '../model'

type CorrectionSession = { date: string; original: AppData; draft: AppData }

export function useDiaryCorrection(update: UpdateData) {
  const [session, setSession] = useState<CorrectionSession | null>(null)
  const [review, setReview] = useState<{ leave?: () => void } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const changes = useMemo(() => session ? reviewDiaryCorrection(session.original, session.draft, session.date) : [], [session])

  const dirty = changes.length > 0
  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function finish(leave?: () => void) {
    setReview(null)
    setSession(null)
    leave?.()
  }

  function requestExit(leave?: () => void) {
    if (saving) return
    if (!dirty) finish(leave)
    else {
      setError('')
      setReview({ leave })
    }
  }

  const stage: UpdateData = async (change) => {
    if (!session || review) return false
    try {
      const draft = appDataSchema.parse(change(session.draft))
      setSession({ ...session, draft })
      return true
    } catch {
      return false
    }
  }

  async function save() {
    if (!session || !review || saving) return
    setSaving(true)
    setError('')
    let failure = ''
    try {
      const saved = await update((current) => {
        try {
          if (!current.diaryPreferences?.correctPast) throw Error('Activa Permitir corregir días anteriores en Perfil.')
          return commitDiaryCorrection(current, session.original, session.draft, session.date)
        } catch (error) {
          if (error instanceof Error) failure = error.message
          throw error
        }
      })
      if (saved) finish(review.leave)
      else setError(failure || 'No se pudieron guardar los cambios. Tu borrador sigue disponible para reintentar.')
    } finally {
      setSaving(false)
    }
  }

  return {
    session, changes, review, saving, error, stage, save, requestExit,
    begin: (data: AppData, date: string) => setSession({ date, original: data, draft: data }),
    continueEditing: () => { if (!saving) setReview(null) },
    discard: () => { if (!saving) finish(review?.leave) },
  }
}
