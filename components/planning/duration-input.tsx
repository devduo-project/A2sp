"use client"

import { useEffect, useState } from "react"
import { Input } from "@/components/ui/input"

function parse(value: string, max: number) {
  const n = Number.parseInt(value, 10)
  if (Number.isNaN(n) || n < 0) return 0
  return Math.min(n, max)
}

export function DurationInput({ value, onChange, disabled, label }: { value: number; onChange: (minutes: number) => void; disabled?: boolean; label: string }) {
  const [hours, setHours] = useState(String(Math.floor(value / 60)))
  const [minutes, setMinutes] = useState(String(value % 60))

  useEffect(() => {
    if (parse(hours, 99) * 60 + parse(minutes, 59) !== value) {
      setHours(String(Math.floor(value / 60)))
      setMinutes(String(value % 60))
    }
  }, [value, hours, minutes])

  const commit = (h: string, m: string) => onChange(parse(h, 99) * 60 + parse(m, 59))

  return (
    <div className="pl-duration" role="group" aria-label={label}>
      <label className="pl-duration-field">
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          max={99}
          value={hours}
          disabled={disabled}
          aria-label={`${label}: часы`}
          onChange={(event) => { setHours(event.target.value); commit(event.target.value, minutes) }}
        />
        <span>ч</span>
      </label>
      <label className="pl-duration-field">
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          max={59}
          step={5}
          value={minutes}
          disabled={disabled}
          aria-label={`${label}: минуты`}
          onChange={(event) => { setMinutes(event.target.value); commit(hours, event.target.value) }}
        />
        <span>мин</span>
      </label>
    </div>
  )
}
