import { boolean, date, integer, jsonb, numeric, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core"
import type { Lead } from "@/components/lead-card"

export type LeadData = Omit<Lead, "id" | "stage">
export type ContactMethod = { id: string; kind: "messenger" | "phone" | "email"; provider?: string; value: string }
export type CompanyContactMethod = { id: string; kind: "phone" | "email"; label: string; value: string }

export const companies = pgTable("companies", {
  id: serial("id").primaryKey(),
  legalName: text("legal_name").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }),
  createdBy: text("created_by"),
  leadAmount: numeric("lead_amount", { mode: "number" }),
  contractAmount: numeric("contract_amount", { mode: "number" }),
  customerDebt: numeric("customer_debt", { mode: "number" }),
  contactMethods: jsonb("contact_methods").$type<CompanyContactMethod[]>().notNull().default([]),
})

export const leads = pgTable("leads", {
  id: text("id").primaryKey(),
  stage: text("stage").notNull(),
  position: integer("position").notNull().default(0),
  data: jsonb("data").$type<LeadData>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export type DealData = { company: string; objectName: string; service: string; value: string; owner: string; city: string; direction?: string }

// A deal is created from a lead once the basis for starting work is chosen; one lead produces at most one deal.
export const crmDeals = pgTable("crm_deals", {
  id: text("id").primaryKey(),
  leadId: text("lead_id").notNull().unique(),
  stage: text("stage").notNull(),
  position: integer("position").notNull().default(0),
  basis: text("basis").notNull(),
  data: jsonb("data").$type<DealData>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const leadTasks = pgTable("lead_tasks", {
  id: serial("id").primaryKey(),
  leadId: text("lead_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  dueDate: text("due_date").notNull().default(""),
  owner: text("owner").notNull().default(""),
  priority: text("priority").notNull().default("Средний"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const leadContacts = pgTable("lead_contacts", {
  id: serial("id").primaryKey(),
  leadId: text("lead_id").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull().default(""),
  role: text("role").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  contactMethods: jsonb("contact_methods").$type<ContactMethod[]>().notNull().default([]),
  comment: text("comment").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

// One row is one period of a contact's relationship with a company. A row without ended_at is the active period;
// ended periods stay forever so the company history of a contact is never overwritten.
export const contactCompanyLinks = pgTable("contact_company_links", {
  id: serial("id").primaryKey(),
  contactKey: text("contact_key").notNull(),
  companyName: text("company_name").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  isPrimary: boolean("is_primary").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

// Organization structure ("Департаменты и сотрудники"). Units, positions and employees are separate entities;
// an assignment links an employee to a position and is closed (ended_at) instead of deleted so history is kept.
export const orgUnits = pgTable("org_units", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  number: text("number"),
  type: text("type").notNull(),
  parentId: integer("parent_id"),
  ckp: text("ckp"),
  headEmployeeId: integer("head_employee_id"),
  // Optional: any employee may be a deputy regardless of their own position.
  deputyEmployeeId: integer("deputy_employee_id"),
  status: text("status").notNull().default("active"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const orgEmployees = pgTable("org_employees", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  status: text("status").notNull().default("active"),
  isKey: boolean("is_key").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const orgPositions = pgTable("org_positions", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id").notNull(),
  name: text("name").notNull(),
  headcount: integer("headcount"),
  status: text("status").notNull().default("active"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const orgAssignments = pgTable("org_assignments", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  positionId: integer("position_id").notNull(),
  startedAt: date("started_at", { mode: "string" }).notNull(),
  endedAt: date("ended_at", { mode: "string" }),
  // Stays null until the rule for choosing a primary assignment is approved.
  isPrimary: boolean("is_primary"),
  createdBy: text("created_by").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const orgSubstitutions = pgTable("org_substitutions", {
  id: serial("id").primaryKey(),
  substitutedEmployeeId: integer("substituted_employee_id").notNull(),
  substituteEmployeeId: integer("substitute_employee_id").notNull(),
  // Null when the substituted manager has no position in the unit (the manager is set on the unit itself).
  positionId: integer("position_id"),
  unitId: integer("unit_id").notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  basis: text("basis").notNull().default(""),
  comment: text("comment").notNull().default(""),
  manualStatus: text("manual_status"),
  createdBy: text("created_by").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: text("updated_by").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const orgHistory = pgTable("org_history", {
  id: serial("id").primaryKey(),
  objectType: text("object_type").notNull(),
  objectId: text("object_id").notNull(),
  unitId: integer("unit_id"),
  eventType: text("event_type").notNull(),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  actor: text("actor").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export type EmployeeMessenger = { id: string; name: string; url: string }

export const orgEmployeeProfiles = pgTable("org_employee_profiles", {
  employeeId: integer("employee_id").primaryKey(),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  messengers: jsonb("messengers").$type<EmployeeMessenger[]>().notNull().default([]),
  registration: jsonb("registration").$type<Record<string, string>>().notNull().default({}),
  photoData: text("photo_data"),
  photoUpdatedAt: timestamp("photo_updated_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})
