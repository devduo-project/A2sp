"use client"

import { Fragment, useId, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"

export type EntityOption = {
  id: string
  company: string
  objectName?: string
  service?: string
}

type TaskEntitySearchProps = {
  label: string
  placeholder: string
  emptyText: string
  options: EntityOption[]
  value: string
  loading?: boolean
  failed?: boolean
  fallbackLabel: (id: string) => string
  onChange: (id: string) => void
}

const MAX_RESULTS = 50
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

function filterOptions(options: EntityOption[], terms: string[]) {
  if (!terms.length) return options
  return options.filter((option) => {
    const haystack = [option.company, option.objectName, option.service].filter(Boolean).join(" ").toLocaleLowerCase("ru-RU")
    return terms.every((term) => haystack.includes(term))
  })
}

function Highlight({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>
  const parts = text.split(new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi"))
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>{index % 2 === 1 ? <mark>{part}</mark> : part}</Fragment>
      ))}
    </>
  )
}

export function TaskEntitySearch({ label, placeholder, emptyText, options, value, loading, failed, fallbackLabel, onChange }: TaskEntitySearchProps) {
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const anchorRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const terms = useMemo(() => query.toLocaleLowerCase("ru-RU").split(/\s+/).filter(Boolean), [query])
  const results = useMemo(() => filterOptions(options, terms).slice(0, MAX_RESULTS), [options, terms])
  const selected = options.find((option) => option.id === value)

  const choose = (option: EntityOption) => {
    onChange(option.id)
    setQuery("")
    setOpen(false)
  }

  const clear = () => {
    onChange("")
    setQuery("")
    setActive(0)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      if (!open) return setOpen(true)
      if (!results.length) return
      const step = event.key === "ArrowDown" ? 1 : -1
      setActive((current) => (current + step + results.length) % results.length)
    } else if (event.key === "Enter") {
      event.preventDefault()
      if (open && results[active]) choose(results[active])
    }
  }

  if (value) {
    return (
      <div className="task-create-entity-chip" role="group" aria-label={label}>
        <Search aria-hidden="true" />
        <span className="task-create-entity-chip-text">
          {selected ? (
            <>
              <strong>{selected.company}</strong>
              {[selected.objectName, selected.service].filter(Boolean).map((part) => (
                <small key={part}>{part}</small>
              ))}
            </>
          ) : (
            <strong>{fallbackLabel(value)}</strong>
          )}
        </span>
        <button type="button" onClick={clear} aria-label={`Сбросить: ${label}`}>
          <X aria-hidden="true" />
        </button>
      </div>
    )
  }

  const showDropdown = open && !(loading && !options.length && !failed)
  const activeId = results[active] ? `${listId}-${results[active].id}` : undefined

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div ref={anchorRef} className="task-create-input-icon">
          <Search aria-hidden="true" />
          <Input
            ref={inputRef}
            type="text"
            role="combobox"
            className="task-create-entity-input"
            value={query}
            placeholder={placeholder}
            aria-label={label}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open ? activeId : undefined}
            autoComplete="off"
            onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true) }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
          />
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={4}
        className="task-create-entity-popover"
        style={{ width: "var(--radix-popover-trigger-width)" }}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => { if (anchorRef.current?.contains(event.target as Node)) event.preventDefault() }}
        onMouseDown={(event) => event.preventDefault()}
      >
        {showDropdown && (
          <ul id={listId} role="listbox" aria-label={label} className="task-create-entity-list">
            {results.map((option, index) => (
              <li
                key={option.id}
                id={`${listId}-${option.id}`}
                role="option"
                aria-selected={index === active}
                data-active={index === active}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(option)}
              >
                <strong><Highlight text={option.company} terms={terms} /></strong>
                {option.objectName && <small><Highlight text={option.objectName} terms={terms} /></small>}
                {option.service && <small><Highlight text={option.service} terms={terms} /></small>}
              </li>
            ))}
          </ul>
        )}
        {showDropdown && !results.length && <p className="task-create-entity-empty" role="status">{failed ? "Не удалось загрузить список" : emptyText}</p>}
        {!showDropdown && <p className="task-create-entity-empty" role="status">Загрузка…</p>}
      </PopoverContent>
    </Popover>
  )
}
