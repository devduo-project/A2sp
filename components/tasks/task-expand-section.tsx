"use client"

import { useId, useState } from "react"
import { ChevronDown } from "lucide-react"

export function ExpandSection({
  title,
  summary,
  progress,
  defaultOpen = true,
  compact = false,
  children,
}: {
  title: string
  summary?: string
  progress?: number
  defaultOpen?: boolean
  compact?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()
  return (
    <section className="tw-section" data-compact={compact}>
      <h3 className="tw-section-title">
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)}>
          <span>{title}{summary && <span className="tw-section-summary">{summary}</span>}</span>
          <ChevronDown aria-hidden="true" />
        </button>
      </h3>
      {progress !== undefined && (
        <div className="tw-progress" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
          <span data-complete={progress === 100} style={{ width: `${progress}%` }} />
        </div>
      )}
      <div id={panelId} className="tw-collapse" data-open={open} inert={!open}>
        <div><div className="tw-section-body">{children}</div></div>
      </div>
    </section>
  )
}
