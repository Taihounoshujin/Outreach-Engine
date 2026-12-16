import { useEffect, useMemo, useState } from 'react';
import { listEnrollments, markReplied } from '../api/enrollments';
import { ApiError } from '../api/client';
import type { CampaignStatus, EnrollmentResponse } from '../api/types';
import { EnrollLeadsPanel } from './EnrollLeadsPanel';
import { EnrollmentStatusBadge } from './EnrollmentStatusBadge';
import { fromNow } from '../lib/time';

const POLL_MS = 30_000;

interface Props {
  campaignId: string;
  campaignStatus: CampaignStatus;
  stepCount: number;
}

export function EnrollmentsSection({ campaignId, campaignStatus, stepCount }: Props) {
  const [enrollments, setEnrollments] = useState<EnrollmentResponse[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [now, setNow] = useState(() => Date.now());

  const hasActive = enrollments?.some((e) => e.status === 'ACTIVE') ?? false;
  const shouldPoll = hasActive && campaignStatus === 'RUNNING';

  // Initial load
  useEffect(() => {
    let ignore = false;
    listEnrollments(campaignId)
      .then((data) => {
        if (!ignore) setEnrollments(data);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err instanceof ApiError ? err.message : 'Could not load enrollments.');
      });
    return () => {
      ignore = true;
    };
  }, [campaignId]);

  useEffect(() => {
    if (!shouldPoll) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      listEnrollments(campaignId)
        .then(setEnrollments)
        .catch(() => {
        });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [campaignId, shouldPoll]);

  const enrolledLeadIds = useMemo(
    () => new Set((enrollments ?? []).map((e) => e.leadId)),
    [enrollments],
  );

  function handleEnrolled(created: EnrollmentResponse[], requested: number) {
    setEnrollments((current) => [...created, ...(current ?? [])]);
    setShowPicker(false);
    const skipped = requested - created.length;
    setNotice(
      `Enrolled ${created.length} ${created.length === 1 ? 'lead' : 'leads'}.` +
        (skipped > 0
          ? ` ${skipped} skipped: unsubscribed addresses are never enrolled.`
          : ''),
    );
  }

  async function handleMarkReplied(id: string) {
    setActionError(null);
    setBusyId(id);
    try {
      const updated = await markReplied(campaignId, id);
      setEnrollments((current) => (current ?? []).map((e) => (e.id === id ? updated : e)));
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not update the enrollment.');
    } finally {
      setBusyId(null);
    }
  }

  function progress(e: EnrollmentResponse): string {
    if (e.status === 'COMPLETED') return `All ${stepCount} sent`;
    if (e.currentStepOrder === 0) return 'Not started';
    return `${e.currentStepOrder} of ${stepCount} sent`;
  }

  function nextSend(e: EnrollmentResponse): string {
    if (e.status !== 'ACTIVE' || !e.nextActionAt) return '—';
    if (campaignStatus !== 'RUNNING') return 'Paused';
    const label = fromNow(e.nextActionAt, now);
    return label === 'now' || new Date(e.nextActionAt).getTime() < now ? 'Within a minute' : label;
  }

  return (
    <section className="enrollments">
      <div className="section-header">
        <h2>Enrollments{enrollments && enrollments.length > 0 ? ` (${enrollments.length})` : ''}</h2>
        {!showPicker && (
          <button
            className="secondary"
            onClick={() => {
              setNotice(null);
              setShowPicker(true);
            }}
            disabled={stepCount === 0}
            title={stepCount === 0 ? 'Add a sequence step first' : undefined}
          >
            Enroll leads
          </button>
        )}
      </div>

      {campaignStatus !== 'RUNNING' && enrollments && enrollments.length > 0 && (
        <p className="notice">
          This campaign isn't running, so enrolled leads won't receive anything until you start it.
        </p>
      )}

      {notice && <p className="success-notice">{notice}</p>}

      {(loadError || actionError) && (
        <div className="form-error" role="alert">
          {loadError ?? actionError}
        </div>
      )}

      {showPicker && (
        <EnrollLeadsPanel
          campaignId={campaignId}
          alreadyEnrolled={enrolledLeadIds}
          onEnrolled={handleEnrolled}
          onCancel={() => setShowPicker(false)}
        />
      )}

      {enrollments === null && !loadError && <p className="muted">Loading enrollments…</p>}

      {enrollments !== null && enrollments.length === 0 && !showPicker && (
        <div className="empty-state">
          <h2>No one enrolled yet</h2>
          <p className="muted">
            {stepCount === 0
              ? 'Add at least one step to the sequence, then enroll leads.'
              : 'Enroll leads to start sending them this sequence.'}
          </p>
        </div>
      )}

      {enrollments !== null && enrollments.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Lead</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Next send</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {enrollments.map((e) => (
                <tr key={e.id}>
                  <td className="strong">{e.leadEmail}</td>
                  <td>
                    <EnrollmentStatusBadge status={e.status} />
                    {e.endReason && e.status === 'FAILED' && (
                      <div className="muted small">{e.endReason}</div>
                    )}
                  </td>
                  <td>{progress(e)}</td>
                  <td>{nextSend(e)}</td>
                  <td className="row-actions">
                    {e.status === 'ACTIVE' && (
                      <button
                        className="link-button"
                        onClick={() => handleMarkReplied(e.id)}
                        disabled={busyId === e.id}
                        title="Stop the sequence for this lead because they replied"
                      >
                        {busyId === e.id ? 'Saving…' : 'Mark replied'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {shouldPoll && <p className="hint">Updates automatically every 30 seconds.</p>}
    </section>
  );
}
