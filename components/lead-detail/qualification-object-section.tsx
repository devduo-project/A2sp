"use client"

import { useId, useState } from "react"
import type { Lead } from "@/components/lead-card"
import { QualificationFileField } from "@/components/lead-detail/qualification-file-field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { formatAddress, type LeadDetails } from "@/lib/lead-details"
import { previousSurveyOptions, projectDocumentationOptions } from "@/lib/qualification-task"

const sanitizeDecimal = (value: string) => value.replace(/,/g, ".").replace(/[^\d.]/g, "").replace(/^(\d*\.\d*).*$/, "$1")
const sanitizeInteger = (value: string) => value.replace(/\D/g, "")

function ChoiceRow({ legend, name, options, value, onChange }: { legend: string; name: string; options: readonly string[]; value: string | undefined; onChange: (value: string) => void }) {
  return (
    <fieldset className="qualification-subfield">
      <legend className="qualification-legend">{legend}</legend>
      <div className="qualification-choice-row">
        {options.map((option) => (
          <label key={option} className="qualification-choice" data-selected={value === option || undefined}>
            <input className="qualification-radio-input" type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function QualificationObjectSection({ lead, onLeadChange }: { lead: Lead; onLeadChange: (patch: Partial<Lead>) => void }) {
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  const details = lead.details ?? {}
  const setDetails = (patch: Partial<LeadDetails>) => onLeadChange({ details: { ...details, ...patch } })
  const updateAddress = (value: string) => {
    const [city = "", street = "", building = "", ...rest] = value.split(",").map((part) => part.trim())
    onLeadChange({ address: { city, street, building, additional: rest.join(", ") } })
  }
  const showDocumentationFile = details.projectDocumentation === "Отправлено" || details.projectDocumentation === "Ожидается"
  const showSurveyFile = details.previousSurvey === "Есть"

  return (
    <section className="qualification-section qualification-object-section">
      <div className="qualification-title-row">
        <h3 id={`${bodyId}-title`}>Исходные данные по объекту</h3>
        <label className="qualification-toggle">
          <span>{open ? "Скрыть" : "Показать"}</span>
          <Switch checked={open} onCheckedChange={setOpen} aria-controls={bodyId} aria-expanded={open} aria-labelledby={`${bodyId}-title`} />
        </label>
      </div>
      <div className="qualification-collapse" data-open={open || undefined}>
        <div id={bodyId} className="qualification-collapse-inner" inert={!open}>
          <div className="qualification-object-body">
            <div className="qualification-object-grid">
              <label>
                <span>Название объекта</span>
                <Input value={lead.objectName ?? ""} onChange={(event) => onLeadChange({ objectName: event.target.value })} />
              </label>
              <label>
                <span>Адрес</span>
                <Input value={formatAddress(lead.address)} onChange={(event) => updateAddress(event.target.value)} />
              </label>
            </div>
            <div className="qualification-object-grid qualification-object-numbers">
              <label>
                <span>Площадь объекта, м²</span>
                <Input inputMode="decimal" value={details.area ?? ""} onChange={(event) => setDetails({ area: sanitizeDecimal(event.target.value) })} />
              </label>
              <label>
                <span>Этажность</span>
                <Input inputMode="numeric" value={details.floors ?? ""} onChange={(event) => setDetails({ floors: sanitizeInteger(event.target.value) })} />
              </label>
              <label>
                <span>Строительный объём, м³</span>
                <Input inputMode="decimal" value={details.volume ?? ""} onChange={(event) => setDetails({ volume: sanitizeDecimal(event.target.value) })} />
              </label>
            </div>
            <ChoiceRow legend="Проектная документация" name="project-documentation" options={projectDocumentationOptions} value={details.projectDocumentation} onChange={(projectDocumentation) => setDetails({ projectDocumentation })} />
            {showDocumentationFile && <QualificationFileField label="Прикрепить файл" file={details.projectDocumentationFile} onChange={(projectDocumentationFile) => setDetails({ projectDocumentationFile })} />}
            <ChoiceRow legend="Данные предыдущего обследования" name="previous-survey" options={previousSurveyOptions} value={details.previousSurvey} onChange={(previousSurvey) => setDetails({ previousSurvey })} />
            {showSurveyFile && <QualificationFileField label="Прикрепить файл" file={details.previousSurveyFile} onChange={(previousSurveyFile) => setDetails({ previousSurveyFile })} />}
            <label className="qualification-date-field qualification-wide-field">
              <span>Дополнительные сведения и комментарии</span>
              <Textarea rows={3} value={details.comment ?? ""} onChange={(event) => setDetails({ comment: event.target.value })} />
            </label>
          </div>
        </div>
      </div>
    </section>
  )
}
