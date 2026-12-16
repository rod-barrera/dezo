import { createContext, useContext } from 'react'
import { formatMacro, formatNumber } from '../model'

export const MacroDecimals = createContext(false)

function wholeGrams(value: number) {
  return formatNumber(value, 0)
}

export function useMacroDisplay() {
  return useContext(MacroDecimals) ? formatMacro : wholeGrams
}
