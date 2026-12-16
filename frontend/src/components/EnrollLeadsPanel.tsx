import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { listLeads } from '../api/leads';
import { enrollLeads } from '../api/enrollments';
import { ApiError } from '../api/client';
import type { EnrollmentResponse, LeadResponse } from '../api/types';

const PICKER_LIMIT = 100;

interface Props {
  campaignId: string;
  alreadyEnrolled: Set<string>; // lead IDs
  onEnrolled: (created: EnrollmentResponse[], requested: number) => void;
  onCancel: () => void;
}

export function EnrollLeadsPanel({ campaignId, alreadyEnrolled, onEnrolled, onCancel }: Props) {
  const [leads, setLeads] = useState<LeadResponse[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    listLeads(0, PICKER_LIMIT)
      .then((page) => {
        if (ignore) return;
        setLeads(page.content);
        setHasMore(page.totalElements > page.content.length);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err instanceof ApiError ? err.message : 'Could not load leads.');
      });
    return () => {
      ignore = true;
    };
  }, []);

  const available = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (leads ?? [])
      .filter((lead) => !alreadyEnrolled.has(lead.id))
      .filter(
        (lead) =>
          !query ||
          [lead.email, lead.contactName, lead.companyName, lead.city]
            .some((value) => value?.toLowerCase().includes(query)),
      );
  }, [leads, alreadyEnrolled, search]);

  const allVisibleSelected = available.length > 0 && available.every((l) => selected.has(l.id));

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current); // new Set
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelected((current) => {
      const next = new Set(current);
      for (const lead of available) {
        if (allVisibleSelected) next.delete(lead.id);
        else next.add(lead.id);
      }
      return next;
    });
  }

  async function handleEnroll() {
    setError(null);
    setSubmitting(true);
    try {
      const ids = [...selected];
      const created = await enrollLeads(campaignId, ids);
      onEnrolled(created, ids.length);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not enroll leads.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="panel">
      <h2>Enroll leads</h2>

      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {loadError && (
        <div className="form-error" role="alert">
          {loadError}
        </div>
      )}

      {leads === null && !loadError && <p className="muted">Loading leads…</p>}

      {leads !== null && leads.length === 0 && (
        <p className="muted">
          You don't have any leads yet. <Link to="/leads">Add some on the Leads page</Link>, then come back.
        </p>
      )}

      {leads !== null && leads.length > 0 && (
        <>
          <div className="picker-toolbar">
            <input
              type="search"
              placeholder="Search by email, name, company or city"
              aria-label="Search leads"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={toggleAllVisible}
                disabled={available.length === 0}
              />
              Select all shown
            </label>
          </div>

          {available.length === 0 ? (
            <p className="muted">
              {search ? 'No leads match that search.' : 'Every lead is already enrolled in this campaign.'}
            </p>
          ) : (
            <ul className="picker-list">
              {available.map((lead) => (
                <li key={lead.id}>
                  <label className="checkbox">
                    <input type="checkbox" checked={selected.has(lead.id)} onChange={() => toggle(lead.id)} />
                    <span>
                      <span className="strong">{lead.email}</span>
                      {(lead.contactName || lead.companyName) && (
                        <span className="muted small">
                          {' '}
                          · {[lead.contactName, lead.companyName].filter(Boolean).join(', ')}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}

          {hasMore && (
            <p className="hint">Showing your {PICKER_LIMIT} most recent leads.</p>
          )}
        </>
      )}

      <div className="form-actions">
        <button type="button" className="secondary" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="button" onClick={handleEnroll} disabled={submitting || selected.size === 0}>
          {submitting ? 'Enrolling…' : enrollLabel(selected.size)}
        </button>
      </div>
    </div>
  );
}

function enrollLabel(count: number): string {
  if (count === 0) return 'Enroll leads';
  return `Enroll ${count} ${count === 1 ? 'lead' : 'leads'}`;
}
