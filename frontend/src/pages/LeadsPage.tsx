import { useEffect, useState } from 'react';
import { deleteLead, listLeads } from '../api/leads';
import { ApiError } from '../api/client';
import type { LeadResponse, Page } from '../api/types';
import { AddLeadForm } from '../components/AddLeadForm';
import { ImportLeadsPanel } from '../components/ImportLeadsPanel';

const PAGE_SIZE = 25;

export function LeadsPage() {
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  const [data, setData] = useState<Page<LeadResponse> | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestKey = `${page}:${reloadKey}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = loadedKey !== requestKey;

  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    listLeads(page, PAGE_SIZE)
      .then((result) => {
        if (ignore) return;
        setData(result);
        setLoadError(null);
        setLoadedKey(requestKey);
      })
      .catch((err) => {
        if (ignore) return;
        setLoadError(err instanceof ApiError ? err.message : 'Could not load leads.');
        setLoadedKey(requestKey);
      });
    return () => {
      ignore = true;
    };
  }, [page, requestKey]);

  function handleCreated() {
    if (page === 0) setReloadKey((k) => k + 1);
    else setPage(0);
  }

  async function handleDelete(id: string) {
    setActionError(null);
    setDeletingId(id);
    try {
      await deleteLead(id);
      setConfirmingId(null);
      if (data && data.content.length === 1 && page > 0) setPage(page - 1);
      else setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not delete the lead.');
    } finally {
      setDeletingId(null);
    }
  }

  const leads = data?.content ?? [];
  const total = data?.totalElements ?? 0;
  const totalPages = data?.totalPages ?? 0;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Leads</h1>
          <p className="muted">The prospects your campaigns send to.</p>
        </div>
        {!showForm && !showImport && (
          <div className="header-actions">
            <button className="secondary" onClick={() => setShowImport(true)}>
              Import CSV
            </button>
            <button onClick={() => setShowForm(true)}>Add lead</button>
          </div>
        )}
      </div>

      {showForm && <AddLeadForm onCreated={handleCreated} onCancel={() => setShowForm(false)} />}

      {showImport && <ImportLeadsPanel onImported={handleCreated} onClose={() => setShowImport(false)} />}

      {actionError && (
        <div className="form-error" role="alert">
          {actionError}
        </div>
      )}

      {loadError && (
        <div className="form-error" role="alert">
          {loadError}
        </div>
      )}

      {!data && loading && <p className="muted">Loading leads…</p>}

      {data && total === 0 && !showForm && !showImport && (
        <div className="empty-state">
          <h2>No leads yet</h2>
          <p className="muted">Add the businesses you want to reach, then enroll them in a campaign.</p>
          <div className="empty-actions">
            <button className="secondary" onClick={() => setShowImport(true)}>
              Import a CSV
            </button>
            <button onClick={() => setShowForm(true)}>Add your first lead</button>
          </div>
        </div>
      )}

      {leads.length > 0 && (
        <div className={`table-wrap${loading ? ' is-loading' : ''}`}>
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Contact</th>
                <th>Company</th>
                <th>Location</th>
                <th>Source</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td className="strong">{lead.email}</td>
                  <td>{lead.contactName ?? <span className="muted">—</span>}</td>
                  <td>
                    <div>{lead.companyName ?? <span className="muted">—</span>}</div>
                    {lead.industry && <div className="muted small">{lead.industry}</div>}
                  </td>
                  <td>
                    {[lead.city, lead.region].filter(Boolean).join(', ') || (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td className="muted small">{lead.source === 'CSV_IMPORT' ? 'CSV' : 'Manual'}</td>
                  <td className="row-actions">
                    {confirmingId === lead.id ? (
                      <>
                        <button
                          className="danger"
                          onClick={() => handleDelete(lead.id)}
                          disabled={deletingId === lead.id}
                        >
                          {deletingId === lead.id ? 'Deleting…' : 'Delete'}
                        </button>
                        <button className="secondary" onClick={() => setConfirmingId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        className="link-button"
                        onClick={() => setConfirmingId(lead.id)}
                        aria-label={`Delete ${lead.email}`}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <nav className="pagination" aria-label="Lead pages">
          <button className="secondary" onClick={() => setPage(page - 1)} disabled={page === 0 || loading}>
            Previous
          </button>
          <span className="muted">
            Page {page + 1} of {totalPages} · {total} leads
          </span>
          <button
            className="secondary"
            onClick={() => setPage(page + 1)}
            disabled={page >= totalPages - 1 || loading}
          >
            Next
          </button>
        </nav>
      )}
    </>
  );
}
