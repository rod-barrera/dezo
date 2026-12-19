import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { civilDateAsUTC, getCalendarWeeks, getCivilWeek, mondayOffset, shiftCivilDate, shiftCivilMonth } from '../calendar'
import { AppDialog } from './AppDialog'
import './diary-calendar.css'

const monthFormatter = new Intl.DateTimeFormat('es-CL', { month: 'long', timeZone: 'UTC' })
const dateFormatter = new Intl.DateTimeFormat('es-CL', { dateStyle: 'full', timeZone: 'UTC' })
const weekdays = [
  ['Lun', 'Lunes'], ['Mar', 'Martes'], ['Mié', 'Miércoles'], ['Jue', 'Jueves'],
  ['Vie', 'Viernes'], ['Sáb', 'Sábado'], ['Dom', 'Domingo'],
] as const

type CalendarProps = {
  date: string
  today: string
  training?: boolean
  loggedDates: ReadonlySet<string>
  setDate: (date: string) => void
}

function CalendarPicker({ training, date, today, loggedDates, setDate, onClose }: CalendarProps & { onClose: () => void }) {
  const [active, setActive] = useState(date)
  const activeButton = useRef<HTMLButtonElement>(null)
  const moveFocus = useRef(false)
  const monthId = useId()
  const month = active.slice(0, 7)
  const monthName = monthFormatter.format(civilDateAsUTC(active))
  const monthLabel = `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} ${month.slice(0, 4)}`

  useLayoutEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    activeButton.current?.focus()
  }, [active])

  function navigateGrid(event: KeyboardEvent<HTMLButtonElement>) {
    let next: string
    switch (event.key) {
      case 'ArrowLeft': next = shiftCivilDate(active, -1); break
      case 'ArrowRight': next = shiftCivilDate(active, 1); break
      case 'ArrowUp': next = shiftCivilDate(active, -7); break
      case 'ArrowDown': next = shiftCivilDate(active, 7); break
      case 'Home': next = shiftCivilDate(active, -mondayOffset(active)); break
      case 'End': next = shiftCivilDate(active, 6 - mondayOffset(active)); break
      case 'PageUp': next = shiftCivilMonth(active, event.shiftKey ? -12 : -1); break
      case 'PageDown': next = shiftCivilMonth(active, event.shiftKey ? 12 : 1); break
      default: return
    }
    event.preventDefault()
    if (next === active) return
    moveFocus.current = true
    setActive(next)
  }

  function selectDate(value: string) {
    setDate(value)
    onClose()
  }

  return (
    <AppDialog title="Calendario" onClose={onClose} className="diary-calendar-dialog">
      <div className="diary-calendar-month">
        <button type="button" className="button quiet diary-calendar-arrow" aria-label="Mes anterior" disabled={month === '0000-01'} onClick={() => setActive(shiftCivilMonth(active, -1))}>
          <ChevronLeft size={19} aria-hidden="true" />
        </button>
        <h3 id={monthId} aria-live="polite" aria-atomic="true">{monthLabel}</h3>
        <button type="button" className="button quiet diary-calendar-arrow" aria-label="Mes siguiente" disabled={month === '9999-12'} onClick={() => setActive(shiftCivilMonth(active, 1))}>
          <ChevronRight size={19} aria-hidden="true" />
        </button>
      </div>
      <table className="diary-calendar-grid" role="grid" aria-labelledby={monthId}>
        <thead><tr>{weekdays.map(([short, full]) => <th key={full} scope="col" aria-label={full}>{short}</th>)}</tr></thead>
        <tbody>
          {getCalendarWeeks(month).map((week, index) => (
            <tr key={index}>
              {week.map((day, weekday) => {
                if (day === null) return <td key={weekday} aria-hidden="true" />
                const hasFood = day <= today && loggedDates.has(day)
                const isActive = day === active
                return (
                  <td key={weekday} role="gridcell" aria-selected={day === date}>
                    <button
                      type="button"
                      className="diary-calendar-day"
                      ref={isActive ? activeButton : undefined}
                      tabIndex={isActive ? 0 : -1}
                      aria-label={`${dateFormatter.format(civilDateAsUTC(day))}${hasFood ? training ? ', sesión completada' : ', con alimentos registrados' : ''}`}
                      aria-current={day === today ? 'date' : undefined}
                      onClick={() => selectDate(day)}
                      onFocus={() => setActive(day)}
                      onKeyDown={navigateGrid}
                    >
                      {Number(day.slice(-2))}
                      {hasFood && <span className="diary-calendar-dot" aria-hidden="true" />}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="diary-calendar-footer">
        <span className="diary-calendar-legend muted"><span className="diary-calendar-dot" aria-hidden="true" /> {training ? 'Sesión completada' : 'Con alimentos'}</span>
        {today !== date && <button type="button" className="button quiet" onClick={() => selectDate(today)}>Ir a Hoy</button>}
      </div>
    </AppDialog>
  )
}

export function DiaryCalendar({ training, date, today, loggedDates, setDate }: CalendarProps) {
  const [open, setOpen] = useState(false)
  const daysDescription = useId()
  const todayLogged = loggedDates.has(today)
  const previousTodayLogged = useRef(todayLogged)
  const currentDay = useRef<HTMLSpanElement>(null)
  const days = getCivilWeek(today).map((date, index) => {
    const [short, weekday] = weekdays[index]
    const future = date !== null && date > today
    return {
      weekday,
      initial: short[0],
      date,
      future,
      logged: date !== null && !future && loggedDates.has(date),
    }
  })

  useLayoutEffect(() => {
    if (todayLogged && !previousTodayLogged.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      currentDay.current?.animate([{ scale: '1' }, { scale: '1 1.15' }, { scale: '1' }], { duration: 300 })
    }
    previousTodayLogged.current = todayLogged
  }, [todayLogged])

  return (
    <>
      <button type="button" className="diary-week-strip" title="Abrir calendario" aria-label="Abrir calendario" aria-describedby={daysDescription} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {days.map(({ weekday, initial, date, future, logged }) => (
          <span key={weekday} ref={date === today ? currentDay : undefined} data-today={date === today ? '' : undefined}
            data-future={future ? '' : undefined} data-logged={logged} aria-hidden="true">{date && initial}</span>
        ))}
      </button>
      <span id={daysDescription} hidden>
        {days.flatMap(({ date, future, logged }) => date
          ? [`${date === today ? 'Hoy, ' : ''}${dateFormatter.format(civilDateAsUTC(date))}, ${future ? 'día futuro' : logged ? 'con registro' : 'sin registro'}`]
          : []).join('. ')}.
      </span>
      {open && <CalendarPicker training={training} date={date} today={today} loggedDates={loggedDates} setDate={setDate} onClose={() => setOpen(false)} />}
    </>
  )
}
