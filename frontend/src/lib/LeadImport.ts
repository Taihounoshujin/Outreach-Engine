import { parseCsv } from './csv';
import type { CreateLeadRequest } from '../api/types';

type Field = keyof CreateLeadRequest;

const HEADER_ALIASES: Record<string, Field> = {
  email: 'email',
  emailaddress: 'email',
  contactname: 'contactName',
  name: 'contactName',
  fullname: 'contactName',
  firstname: 'contactName',
  company: 'companyName',
  companyname: 'companyName',
  business: 'companyName',
  website: 'website',
  url: 'website',
  industry: 'industry',
  city: 'city',
  state: 'region',
  region: 'region',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ParsedImport {
  leads: CreateLeadRequest[];
  mappedColumns: { header: string; field: Field }[];
  ignoredColumns: string[];
  invalidRows: { line: number; reason: string }[];
  duplicateRows: number;
}

export class ImportError extends Error {}

export function parseLeadCsv(text: string): ParsedImport {
  const rows = parseCsv(text);
  if (rows.length < 2) {
    throw new ImportError('The file needs a header row and at least one lead.');
  }

  const header = rows[0].cells;
  const data = rows.slice(1);
  const columnFields: (Field | null)[] = header.map(
    (h) => HEADER_ALIASES[h.toLowerCase().replace(/[\s_-]/g, '')] ?? null,
  );

  if (!columnFields.includes('email')) {
    throw new ImportError('No "email" column found. Add a header row with an email column.');
  }

  const mappedColumns: ParsedImport['mappedColumns'] = [];
  const ignoredColumns: string[] = [];
  const seenFields = new Set<Field>();
  header.forEach((h, i) => {
    const field = columnFields[i];
    if (field && !seenFields.has(field)) {
      seenFields.add(field);
      mappedColumns.push({ header: h, field });
    } else {
      columnFields[i] = null;
      if (h.trim()) ignoredColumns.push(h);
    }
  });

  const leads: CreateLeadRequest[] = [];
  const invalidRows: ParsedImport['invalidRows'] = [];
  const seenEmails = new Set<string>();
  let duplicateRows = 0;

  data.forEach(({ line, cells }) => {
    const lead: CreateLeadRequest = { email: '' };

    columnFields.forEach((field, i) => {
      const value = (cells[i] ?? '').trim();
      if (field && value) lead[field] = value;
    });

    const email = lead.email.toLowerCase();
    if (!email) {
      invalidRows.push({ line, reason: 'missing email' });
    } else if (!EMAIL.test(email)) {
      invalidRows.push({ line, reason: `"${lead.email}" isn't an email address` });
    } else if (seenEmails.has(email)) {
      duplicateRows++;
    } else {
      seenEmails.add(email);
      leads.push({ ...lead, email });
    }
  });

  return { leads, mappedColumns, ignoredColumns, invalidRows, duplicateRows };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}