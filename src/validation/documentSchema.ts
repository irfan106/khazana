import { z } from 'zod';

import { DOCUMENT_TYPE_ORDER, documentTypeSpec } from '@/constants/documentTypes';
import type { DocumentRecord, DocumentType, NewDocumentInput } from '@/interfaces';
import { parseDisplayDate, toDisplayDate } from '@/utils/dates';
import { normaliseIdNumber } from '@/utils/documentNumbers';

const optionalDate = z
  .string()
  .trim()
  .refine((value) => value === '' || parseDisplayDate(value) != null, {
    message: 'Use DD/MM/YYYY.',
  });

/** Raw form values (strings, as typed). `toNewDocumentInput` converts them for storage. */
export const documentFormSchema = z
  .object({
    type: z.enum(DOCUMENT_TYPE_ORDER as [DocumentType, ...DocumentType[]]),
    title: z.string().trim().max(40, 'Keep it under 40 characters.'),
    number: z.string().trim().max(40),
    holderName: z.string().trim().max(60, 'Keep it under 60 characters.'),
    issuer: z.string().trim().max(60, 'Keep it under 60 characters.'),
    issuedOn: optionalDate,
    expiresOn: optionalDate,
    fields: z.record(z.string(), z.string().trim().max(80, 'Keep it under 80 characters.')),
    notes: z.string().trim().max(500),
    profileId: z.string().min(1),
  })
  .superRefine((values, ctx) => {
    const spec = documentTypeSpec(values.type);
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });

    if (values.type === 'custom' && !values.title) issue('title', 'Give this document a name.');

    if (!values.number) {
      if (spec.number.required) issue('number', `Enter the ${spec.number.label.toLowerCase()}.`);
    } else if (spec.number.validate && !spec.number.validate(values.number)) {
      issue('number', spec.number.invalidMessage ?? "This number doesn't look right.");
    }

    if (spec.issuerRequired && !values.issuer) {
      issue('issuer', `Enter the ${spec.issuerLabel?.toLowerCase() ?? 'issuer'}.`);
    }
    if (spec.expiry === 'required' && !values.expiresOn) {
      issue('expiresOn', 'Enter the expiry date.');
    }

    const issued = parseDisplayDate(values.issuedOn);
    const expires = parseDisplayDate(values.expiresOn);
    if (issued && expires && expires <= issued) {
      issue('expiresOn', 'Expiry must be after the issue date.');
    }

    for (const field of spec.fields) {
      const value = values.fields[field.key];
      if (field.keyboard === 'date' && value && !parseDisplayDate(value)) {
        ctx.addIssue({ code: 'custom', path: ['fields', field.key], message: 'Use DD/MM/YYYY.' });
      }
    }
  });

export type DocumentFormValues = z.infer<typeof documentFormSchema>;

export function emptyDocumentForm(type: DocumentType, profileId = 'me'): DocumentFormValues {
  return {
    profileId,
    type,
    title: '',
    number: '',
    holderName: '',
    issuer: '',
    issuedOn: '',
    expiresOn: '',
    fields: Object.fromEntries(documentTypeSpec(type).fields.map((field) => [field.key, ''])),
    notes: '',
  };
}

export function documentToForm(document: DocumentRecord): DocumentFormValues {
  const spec = documentTypeSpec(document.type);
  return {
    profileId: document.profileId,
    type: document.type,
    title: document.title === spec.label ? '' : document.title,
    number: document.number ?? '',
    holderName: document.holderName ?? '',
    issuer: document.issuer ?? '',
    issuedOn: toDisplayDate(document.issuedOn),
    expiresOn: toDisplayDate(document.expiresOn),
    fields: {
      ...Object.fromEntries(spec.fields.map((field) => [field.key, ''])),
      ...document.fields,
    },
    notes: document.notes ?? '',
  };
}

/** Validated form values → repository input. Only fields the type knows about are kept. */
export function toNewDocumentInput(values: DocumentFormValues): NewDocumentInput {
  const spec = documentTypeSpec(values.type);
  const number = values.number.trim();
  const keepsFormatting = values.type === 'insurance' || values.type === 'custom';
  const fields: Record<string, string> = {};
  for (const field of spec.fields) {
    const value = values.fields[field.key]?.trim();
    if (value) fields[field.key] = value;
  }

  return {
    type: values.type,
    title: values.title.trim() || spec.label,
    number: number ? (keepsFormatting ? number : normaliseIdNumber(number)) : null,
    holderName: values.holderName.trim() || null,
    issuer: spec.issuerLabel ? values.issuer.trim() || null : null,
    issuedOn: spec.hasIssuedOn ? parseDisplayDate(values.issuedOn) : null,
    expiresOn: spec.expiry === 'none' ? null : parseDisplayDate(values.expiresOn),
    fields,
    notes: values.notes.trim() || null,
    profileId: values.profileId,
  };
}
