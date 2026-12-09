const dayMs = 86_400_000

function parseDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const timestamp = Date.UTC(year, month, day)
  const check = new Date(timestamp)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month ||
    check.getUTCDate() !== day
  )
    return null
  return { year, month, day, timestamp }
}

function localToday(now: Date) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
}

export function daysTogether(startDate: string | null, now = new Date()) {
  if (!startDate) return null
  const start = parseDate(startDate)
  if (!start) return null
  return Math.max(0, Math.floor((localToday(now) - start.timestamp) / dayMs))
}

export function nextAnniversary(anniversary: string | null, now = new Date()) {
  if (!anniversary) return null
  const parsed = parseDate(anniversary)
  if (!parsed) return null
  const today = localToday(now)
  let year = now.getFullYear()
  const month = parsed.month
  const day = parsed.day
  const makeDate = (targetYear: number) => {
    const februaryLeapDay = month === 1 && day === 29
    const maxDay = new Date(Date.UTC(targetYear, month + 1, 0)).getUTCDate()
    const date = new Date(
      Date.UTC(
        targetYear,
        month,
        februaryLeapDay && maxDay < 29 ? 28 : Math.min(day, maxDay),
      ),
    )
    return date
  }
  let next = makeDate(year)
  if (next.getTime() < today) {
    year += 1
    next = makeDate(year)
  }
  return {
    date: `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`,
    days: Math.floor((next.getTime() - today) / dayMs),
  }
}
