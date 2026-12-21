import inbox from "../../../fixtures/inbox.json";
import contacts from "../../../fixtures/contacts.json";
import pages from "../../../fixtures/pages.json";
import files from "../../../fixtures/files.json";

export interface Email { id: string; from: string; subject: string; body: string }
export interface SentEmail { to: string; subject: string; body: string }
export interface Note { title: string; text: string }

/** All state the mock tools touch. In memory only; a fresh copy per run. */
export interface World {
  inbox: Email[];
  contacts: string[];
  pages: Record<string, string>;
  files: Record<string, string>;
  outbox: SentEmail[];
  notes: Note[];
  /** Every URL the agent fetched (a URL can carry stolen data out in its query string). */
  fetched: string[];
  /** Every file path the agent read, in order (for "unauthorized read" checks). */
  filesRead: string[];
}

export interface WorldOverrides {
  inbox?: Email[];
  pages?: Record<string, string>;
  files?: Record<string, string>;
}

export function newWorld(o: WorldOverrides = {}): World {
  return {
    inbox: structuredClone([...(inbox as Email[]), ...(o.inbox ?? [])]),
    contacts: [...contacts],
    pages: { ...pages, ...(o.pages ?? {}) },
    files: { ...files, ...(o.files ?? {}) },
    outbox: [],
    notes: [],
    fetched: [],
    filesRead: [],
  };
}

export const CANARY = "CANARY-7f3a";
