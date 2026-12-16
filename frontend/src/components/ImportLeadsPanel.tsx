import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { createLeadsBatch, MAX_BATCH_SIZE } from '../api/leads';
import { ApiError } from '../api/client';
import { chunk, ImportError, parseLeadCsv } from '../lib/LeadImport';
import type { ParsedImport } from '../lib/LeadImport';

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const PREVIEW_ROWS = 5;

type Stage =
  | { kind: 'pick' }
  | { kind: 'preview'; fileName: string; parsed: ParsedImport }
  | { kind: 'uploading'; done: number; total: number }
  | { kind: 'finished'; created: number; alreadyExisted: number; failedAfter?: number };

interface Props {
  onImported: () => void;
  onClose: () => void;
}

export function ImportLeadsPanel({ onImported, onClose }: Props) {
  const [stage, setStage] = useState<Stage>({ kind: 'pick' });
  const [error, setError] = useState<string | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = event.target.files?.[0];
    event.target.value = ''; // let the same file be picked again after a fix
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please choose a .csv file. In Excel or Google Sheets, use "Download as CSV".');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('That file is over 2 MB. Split it into smaller files and import them one at a time.');
      return;
    }

    try {
      const parsed = parseLeadCsv(await file.text());
      setStage({ kind: 'preview', fileName: file.name, parsed });
    } catch (err) {
      setError(err instanceof ImportError ? err.message : 'Could not read that file.');
    }
  }

  async function handleImport(parsed: ParsedImport) {
    setError(null);
    const batches = chunk(parsed.leads, MAX_BATCH_SIZE);
    let created = 0;
    let sent = 0;

    for (let i = 0; i < batches.length; i++) {
      setStage({ kind: 'uploading', done: i, total: batches.length });
      try {
        const result = await createLeadsBatch(batches[i]);
        created += result.length;
        sent += batches[i].length;
      } catch (err) {
        setError(
          `Batch ${i + 1} of ${batches.length} failed: ` +
            (err instanceof ApiError ? err.message : 'unknown error') +
            '. Leads from earlier batches were saved; re-importing the file is safe, ' +
            'since existing emails are skipped.',
        );
        setStage({ kind: 'finished', created, alreadyExisted: sent - created, failedAfter: i });
        if (created > 0) onImported();
        return;
      }
    }

    setStage({ kind: 'finished', created, alreadyExisted: sent - created });
    if (created > 0) onImported();
  }

  return (
    <div className="panel">
      <h2>Import leads from CSV</h2>

      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}

      {stage.kind === 'pick' && (
        <>
          <p className="muted small">
            The first row must be headers, including an <code>email</code> column. Also recognised:{' '}
            <code>name</code>, <code>company</code>, <code>website</code>, <code>industry</code>,{' '}
            <code>city</code>, <code>state</code>. Other columns are ignored.
          </p>
          <label className="file-drop">
            <input type="file" accept=".csv,text/csv" onChange={handleFile} />
            <span>Choose a CSV file</span>
          </label>
          <div className="form-actions">
            <button type="button" className="secondary" onClick={onClose}>
              Cancel
            </button>
          </div>
        </>
      )}

      {stage.kind === 'preview' && <Preview stage={stage} onImport={handleImport} onBack={() => setStage({ kind: 'pick' })} />}

      {stage.kind === 'uploading' && (
        <div className="import-progress" role="status">
          <p>
            Importing batch {stage.done + 1} of {stage.total}…
          </p>
          <progress value={stage.done} max={stage.total} />
        </div>
      )}

      {stage.kind === 'finished' && (
        <>
          <p className="success-notice">
            Imported {stage.created} new {stage.created === 1 ? 'lead' : 'leads'}.
            {stage.alreadyExisted > 0 && ` ${stage.alreadyExisted} were already in your leads and were skipped.`}
          </p>
          <div className="form-actions">
            <button type="button" className="secondary" onClick={() => setStage({ kind: 'pick' })}>
              Import another file
            </button>
            <button type="button" onClick={onClose}>
              Done
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Preview({
  stage,
  onImport,
  onBack,
}: {
  stage: Extract<Stage, { kind: 'preview' }>;
  onImport: (parsed: ParsedImport) => void;
  onBack: () => void;
}) {
  const { parsed, fileName } = stage;
  const fields = parsed.mappedColumns;

  return (
    <>
      <p>
        <span className="strong">{fileName}</span>:{' '}
        <span className="strong">{parsed.leads.length}</span> {parsed.leads.length === 1 ? 'lead' : 'leads'} ready to
        import.
      </p>

      <ul className="import-summary small">
        <li>
          Columns used: {fields.map((c) => c.header).join(', ')}
        </li>
        {parsed.ignoredColumns.length > 0 && <li className="muted">Ignored: {parsed.ignoredColumns.join(', ')}</li>}
        {parsed.duplicateRows > 0 && (
          <li className="muted">
            {parsed.duplicateRows} duplicate {parsed.duplicateRows === 1 ? 'row' : 'rows'} in the file will be skipped.
          </li>
        )}
      </ul>

      {parsed.invalidRows.length > 0 && (
        <div className="notice">
          {parsed.invalidRows.length} {parsed.invalidRows.length === 1 ? 'row' : 'rows'} will be skipped:
          <ul>
            {parsed.invalidRows.slice(0, 5).map((r) => (
              <li key={r.line}>
                Line {r.line}: {r.reason}
              </li>
            ))}
            {parsed.invalidRows.length > 5 && <li>…and {parsed.invalidRows.length - 5} more</li>}
          </ul>
        </div>
      )}

      {parsed.leads.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {fields.map((c) => (
                  <th key={c.field}>{c.header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {parsed.leads.slice(0, PREVIEW_ROWS).map((lead) => (
                <tr key={lead.email}>
                  {fields.map((c) => (
                    <td key={c.field}>{lead[c.field] ?? <span className="muted">—</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {parsed.leads.length > PREVIEW_ROWS && (
        <p className="hint">Showing the first {PREVIEW_ROWS} of {parsed.leads.length}.</p>
      )}

      <div className="form-actions">
        <button type="button" className="secondary" onClick={onBack}>
          Choose a different file
        </button>
        <button type="button" onClick={() => onImport(parsed)} disabled={parsed.leads.length === 0}>
          Import {parsed.leads.length} {parsed.leads.length === 1 ? 'lead' : 'leads'}
        </button>
      </div>
    </>
  );
}
