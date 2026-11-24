import { toCsv } from "@/lib/csv";
import { contactCompanyPayload } from "@/lib/hubspot/core";
import { HUBSPOT_CONTACT_FIELDS } from "@/lib/hubspot/fields";
import { leadPayload } from "@/lib/salesforce/core";
import {
  getRestaurantOpeningWindow,
  isPreOperationalStatus,
} from "@/lib/opening-estimate";

/**
 * Freshworks CRM (Freshsales) deal import, one lead per row.
 *
 * Freshworks maps CSV headers to fields in its import screen. Headers that
 * equal a default field label map on their own. The OpeningSignal columns need
 * a custom deal field each (create them before import), or the user skips them.
 * See docs/freshworks-crm-export.md.
 */

/** Lead columns beyond the shared CRM read. */
export const FRESHWORKS_DEAL_LEAD_COLUMNS = [
  "restaurant_type",
  "location_start_date",
  "opening_detected_at",
  "opening_estimate_json",
] as const;

const FIELD = Object.fromEntries(HUBSPOT_CONTACT_FIELDS.map(f => [f.name, f.label])) as Record<
  (typeof HUBSPOT_CONTACT_FIELDS)[number]["name"],
  string
>;

export const FRESHWORKS_DEAL_HEADER = [
  // Deal (default fields; Name and Deal value are required)
  "Name",
  "Deal value",
  "Expected close date",
  "Lead source",
  // Account (the deal links to an account by name)
  "Account name",
  "Address",
  "City",
  "State",
  "Zipcode",
  "Country",
  "Phone",
  "Website",
  // Primary contact
  "First name",
  "Last name",
  "Job title",
  "Email",
  "Work number",
  // OpeningSignal (custom deal fields)
  "Operational status",
  "Estimated opening start",
  "Estimated opening end",
  "Restaurant type",
  "Cuisine",
  "Instagram",
  FIELD.openingsignal_emails,
  FIELD.openingsignal_phone_numbers,
  FIELD.openingsignal_websites,
  FIELD.openingsignal_people,
  "OpeningSignal lead ID",
] as const;

/** Freshworks import accepts YYYY/MM/DD (picked on the import screen). */
function importDate(value: string | null): string {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.replace(/-/g, "/") : "";
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function statusLabel(value: unknown): string {
  const status = text(value).replace(/_/g, " ");
  return /^(unknown|not available|unavailable|none|n\/a)$/i.test(status) ? "" : status;
}

function verifiedInstagram(list?: string): string {
  // Only a verified account: the field list marks others "Instagram (unverified)".
  const fromList = list?.split("\n").find(line => line.startsWith("Instagram · "));
  const url = fromList?.match(/https:\/\/www\.instagram\.com\/[^\s/]+\//)?.[0];
  return url ?? "";
}

export function freshworksDealRow(lead: Record<string, unknown>): string[] {
  const mapped = leadPayload(lead);
  const { company, contacts } = contactCompanyPayload(lead);
  const contact = contacts[0] ?? {};
  const window = getRestaurantOpeningWindow(lead);
  const preOpen = isPreOperationalStatus(lead.operational_status);
  const row: Record<(typeof FRESHWORKS_DEAL_HEADER)[number], string | undefined> = {
    Name: mapped.LastName,
    // Required by Freshworks; the rep sets the real value.
    "Deal value": "0",
    // Close before the doors open: the opening window start, for pre-open leads only.
    "Expected close date": preOpen ? importDate(window.start) : "",
    "Lead source": "OpeningSignal",
    "Account name": mapped.Company,
    Address: mapped.Street,
    City: mapped.City,
    State: mapped.StateCode,
    Zipcode: mapped.PostalCode,
    Country: mapped.CountryCode,
    Phone: company.phone,
    Website: company.website,
    "First name": contact.firstname,
    "Last name": contact.lastname,
    "Job title": contact.jobtitle,
    Email: contact.email,
    "Work number": contact.phone,
    "Operational status": statusLabel(lead.operational_status),
    "Estimated opening start": importDate(window.start),
    "Estimated opening end": importDate(window.end),
    "Restaurant type": text(lead.restaurant_type).replace(/_/g, " "),
    Cuisine: mapped.Cuisine__c,
    Instagram: verifiedInstagram(contact.openingsignal_instagram_accounts),
    [FIELD.openingsignal_emails]: contact.openingsignal_emails,
    [FIELD.openingsignal_phone_numbers]: contact.openingsignal_phone_numbers,
    [FIELD.openingsignal_websites]: contact.openingsignal_websites,
    [FIELD.openingsignal_people]: contact.openingsignal_people,
    "OpeningSignal lead ID": String(lead.id ?? ""),
  };
  return FRESHWORKS_DEAL_HEADER.map(column => row[column] ?? "");
}

export function freshworksDealCsv(lead: Record<string, unknown>): string {
  // A UTF-8 BOM keeps accented names intact when the file opens in Excel.
  return "﻿" + toCsv(FRESHWORKS_DEAL_HEADER, [freshworksDealRow(lead)]);
}

export function freshworksDealFileName(lead: Record<string, unknown>): string {
  const slug = text(lead.restaurant_name)
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 60)
    .replace(/-+$/, "");
  return `${slug || "lead"}-freshworks-deal.csv`;
}
