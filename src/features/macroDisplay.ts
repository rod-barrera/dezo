import { createContext, useContext } from 'react'
import { formatMacro, formatNumber, GOAL_TARGET_FIELDS } from '../model'

export const MACROS = GOAL_TARGET_FIELDS.filter(field => field.key !== 'calories')

export const MacroDecimals = createContext(false)

function wholeGrams(value: number) {
  return formatNumber(value, 0)
}

export function useMacroDisplay() {
  return useContext(MacroDecimals) ? formatMacro : wholeGrams
}
