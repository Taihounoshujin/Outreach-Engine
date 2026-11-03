import { useState } from 'react';
import type { FormEvent } from 'react';
import { createLead } from '../api/leads';
import { ApiError } from '../api/client';
import type { CreateLeadRequest, LeadResponse } from '../api/types';

type Fields = Required<CreateLeadRequest>;

const EMPTY: Fields = {
  email: '',
  contactName: '',
  companyName: '',
  website: '',
  industry: '',
  city: '',
  region: '',
};

interface Props {
  onCreated: (lead: LeadResponse) => void;
  onCancel: () => void;
}

export function AddLeadForm({ onCreated, onCancel }: Props) {

  const [fields, setFields] = useState<Fields>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  function update(name: keyof Fields, value: string) {
    setFields((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setDetails([]);
    setSubmitting(true);

    const request: CreateLeadRequest = { email: fields.email.trim() };
    for (const key of Object.keys(fields) as (keyof Fields)[]) {
      const value = fields[key].trim();
      if (key !== 'email' && value) request[key] = value;
    }

    try {
      onCreated(await createLead(request));
      setFields(EMPTY); 
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.status === 409 ? 'A lead with this email already exists.' : err.message);
        setDetails(err.details);
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const input = (name: keyof Fields, label: string, type = 'text') => (
    <div className="field">
      <label htmlFor={`lead-${name}`}>{label}</label>
      <input
        id={`lead-${name}`}
        type={type}
        value={fields[name]}
        onChange={(e) => update(name, e.target.value)}
        required={name === 'email'}
      />
    </div>
  );

  return (
    <form className="panel form-grid" onSubmit={handleSubmit} noValidate>
      <h2 className="span-2">New lead</h2>

      {error && (
        <div className="form-error span-2" role="alert">
          {error}
          {details.length > 0 && (
            <ul>
              {details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {input('email', 'Email', 'email')}
      {input('contactName', 'Contact name')}
      {input('companyName', 'Company')}
      {input('website', 'Website')}
      {input('industry', 'Industry')}
      {input('city', 'City')}
      {input('region', 'State / region')}

      <p className="hint span-2">
        Only email is required. Company, industry and city fill the template placeholders, and the
        more you add, the better the AI-written opener.
      </p>

      <div className="form-actions span-2">
        <button type="button" className="secondary" onClick={onCancel} disabled={submitting}>
          Done
        </button>
        <button type="submit" disabled={submitting || !fields.email.trim()}>
          {submitting ? 'Adding…' : 'Add lead'}
        </button>
      </div>
    </form>
  );
}
