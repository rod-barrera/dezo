// DIA-003. The last segment replaces the same fraction of the full bar.
export function goalProgress(consumed: number, target?: number) {
  if (target === undefined || target <= 0) return null
  const ratio = consumed / target
  return {
    target,
    value: Math.min(consumed, target),
    greenPercent: Math.max(0, Math.min(ratio, 2 - ratio)) * 100,
    excess: ratio <= 1 ? null : ratio > 1.1 ? 'red' : 'amber',
  }
}
