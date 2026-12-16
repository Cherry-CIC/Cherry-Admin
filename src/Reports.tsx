import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { getPhoto, getReport, getReports, hideListing, updateReport } from './api';
import type { AdminReport, Listing, ReportStatus } from './api';
import './reports.css';

const statuses: ReportStatus[] = ['open', 'reviewing', 'resolved', 'rejected'];
const labels = {
  live: 'Active',
  deleted: 'Removed by seller',
  sold: 'Sold',
  unlisted: 'Unlisted',
  hidden: 'Hidden',
  unavailable: 'Unavailable',
};
const date = (value: string) =>
  new Date(value).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/London',
  });
const tidy = (s: string) => s.replaceAll('_', ' ');
const closed = (s: ReportStatus) => s === 'resolved' || s === 'rejected';
const removed = (report: AdminReport) =>
  report.resolution === 'removed_by_seller' || report.listing?.state === 'deleted';
const privateQuery = { gcTime: 0, staleTime: 0, retry: false, refetchOnWindowFocus: false };

export function Reports({ userId }: { userId: string }) {
  const client = useQueryClient();
  const [filter, setFilter] = useState('');
  const [pages, setPages] = useState<string[]>([]);
  const [selected, setSelected] = useState('');
  const cursor = pages.at(-1);
  const list = useQuery({
    ...privateQuery,
    queryKey: ['reports', userId, filter, cursor],
    queryFn: () => getReports(filter, cursor),
  });
  const items = list.data?.reports ?? [];
  const current = items.find((item) => item.id === selected) ?? items[0];
  const next = list.data?.nextCursor;
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  function choose(id = '') {
    setSelected(id);
    setFeedback('');
  }
  return (
    <div className="reports">
      <section className="content-section queue" aria-label="Report queue">
        <div className="report-tools">
          <select
            aria-label="Filter by status"
            disabled={busy}
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPages([]);
              choose();
            }}
          >
            <option value="">All reports</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          <button
            className="icon-button"
            disabled={busy || list.isFetching}
            aria-label="Refresh reports"
            onClick={() => {
              setFeedback('');
              void client.invalidateQueries({ queryKey: ['report', userId] });
              void list.refetch();
            }}
          >
            <RefreshCw size={16} />
          </button>
        </div>
        {list.isPending ? (
          <p role="status">Loading reports…</p>
        ) : list.isError ? (
          <p role="alert">Unable to load reports. Refresh to try again.</p>
        ) : (
          !items.length && <p>No reports in this view.</p>
        )}
        {items.map((item) => (
          <button
            type="button"
            className="report-row"
            key={item.id}
            aria-pressed={current.id === item.id}
            disabled={busy}
            onClick={() => choose(item.id)}
          >
            <span>
              <strong>
                {removed(item)
                  ? labels.deleted
                  : item.listing?.name || item.targetType + ' · ' + item.targetId}
              </strong>
              <b className={'report-badge ' + item.status}>{item.status}</b>
            </span>
            {!removed(item) && <span>{tidy(item.reason)}</span>}
            <span>
              {removed(item) ? (
                <small>Listing report</small>
              ) : (
                item.listing && <small>{labels[item.listing.state]}</small>
              )}
              <time>{date(item.createdAt)}</time>
            </span>
          </button>
        ))}
        <div className="pagination">
          Page {pages.length + 1}
          <div>
            <button
              aria-label="Previous reports"
              disabled={busy || !pages.length}
              onClick={() => {
                choose();
                setPages(pages.slice(0, -1));
              }}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              aria-label="Next reports"
              disabled={busy || !next}
              onClick={() => {
                if (next) {
                  choose();
                  setPages([...pages, next]);
                }
              }}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>
      <div>
        {feedback && (
          <p role="status" className="report-success">
            {feedback}
          </p>
        )}
        {current && !list.isError && (
          <Detail
            key={current.id}
            id={current.id}
            userId={userId}
            setBusy={setBusy}
            setFeedback={setFeedback}
          />
        )}
      </div>
    </div>
  );
}

type Callbacks = { setBusy: (value: boolean) => void; setFeedback: (value: string) => void };

function Detail({ id, userId, ...callbacks }: { id: string; userId: string } & Callbacks) {
  const query = useQuery({
    ...privateQuery,
    queryKey: ['report', userId, id],
    queryFn: () => getReport(id),
  });
  if (query.isError)
    return (
      <section className="content-section">
        <p role="alert">Couldn’t load this report.</p>
        <button className="table-action" onClick={() => query.refetch()}>
          Try again
        </button>
      </section>
    );
  if (!query.data) return <p role="status">Loading details…</p>;
  const { report, listing } = query.data;
  if (removed(report) || listing?.state === 'deleted') {
    const closedAt = report.resolvedAt ?? listing?.removedAt;
    return (
      <section className="content-section report-detail" aria-label="Report details">
        <span className="eyebrow">Listing report</span>
        <h3>{labels.deleted}</h3>
        <p>
          The report closed automatically when the seller removed the listing. No further action is
          needed.
        </p>
        <p className="report-meta">
          Reported {date(report.createdAt)}
          {closedAt && (
            <>
              <br />
              Closed {date(closedAt)}
            </>
          )}
        </p>
      </section>
    );
  }
  return <Review key={query.dataUpdatedAt} {...callbacks} {...query.data} />;
}

function Photo({ id, index }: { id: string; index: number }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = '';
    getPhoto(id, index, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setUrl('missing');
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, index]);
  if (!url || url === 'missing') return <small>{url ? 'Photo unavailable' : 'Loading photo…'}</small>;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt={'View listing photo ' + (index + 1)} onError={() => setUrl('missing')} />
    </a>
  );
}

function Review({
  report,
  listing,
  setBusy,
  setFeedback,
}: { report: AdminReport; listing: Listing | null } & Callbacks) {
  const client = useQueryClient();
  const [status, setStatus] = useState(report.status);
  const [note, setNote] = useState(report.adminNote ?? '');
  const closing = !closed(report.status) && closed(status);
  const save = useMutation({
    gcTime: 0,
    mutationFn: (hide: boolean) =>
      hide ? hideListing(report.targetId) : updateReport(report, status, note.trim()),
    onMutate: () => {
      setBusy(true);
      setFeedback('');
    },
    onSuccess: async (_, hide) => {
      setFeedback(hide ? 'Listing hidden. The report status is unchanged.' : 'Report updated.');
      await Promise.all(
        ['reports', 'report', 'admin-products'].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
    onSettled: () => setBusy(false),
  });
  return (
    <section className="content-section report-detail" aria-label="Report details">
      <div className="section-heading">
        <span className="eyebrow">{report.targetType} report</span>
        {listing && <b className="listing-state">{labels[listing.state]}</b>}
      </div>
      <h3>{listing?.name || tidy(report.reason)}</h3>
      <p className="report-meta">
        {typeof listing?.price === 'number' && '£' + listing.price.toFixed(2) + ' · '}
        {listing?.userId && 'Seller ' + listing.userId + ' · '}Reported {date(report.createdAt)}
      </p>
      {!!listing?.imageCount && (
        <div className="report-photos">
          {Array.from({ length: listing.imageCount }, (_, index) => (
            <Photo key={index} id={report.id} index={index} />
          ))}
        </div>
      )}
      {listing?.description && <p>{listing.description}</p>}
      <div className="report-reason">
        <strong>{tidy(report.reason)}</strong>
        {report.message && <p>{report.message}</p>}
      </div>
      <p className="report-meta">
        Target ID {report.targetId}
        <br />
        Report ID {report.id}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!save.isPending) save.mutate(false);
        }}
      >
        <label>
          Report status
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ReportStatus);
            }}
          >
            {statuses.map((s) => (
              <option key={s} value={s} disabled={listing?.state === 'unavailable' && !closed(s)}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Admin note
          <textarea
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Record the decision without personal details"
          />
        </label>
        {closing && report.targetType === 'product' && (
          <p className="warning">
            Closing removes the reporter’s details and message unless the report is on hold.
          </p>
        )}
        {report.purgeAt && (
          <p>Scheduled for removal on {date(report.purgeAt)} unless reopened or held.</p>
        )}
        {save.isError && (
          <p role="alert">Couldn’t save this change. Refresh the report and check its current status.</p>
        )}
        <div className="report-actions">
          <button
            type="submit"
            className="primary-button"
            disabled={
              save.isPending || (status === report.status && note.trim() === (report.adminNote ?? ''))
            }
          >
            Save changes
          </button>
          {listing?.state === 'live' && !closed(report.status) && (
            <button
              type="button"
              disabled={save.isPending || note !== (report.adminNote ?? '') || status !== report.status}
              onClick={() => {
                if (window.confirm('Hide this listing from the marketplace while it is under review?'))
                  save.mutate(true);
              }}
            >
              Hide listing
            </button>
          )}
        </div>
        {listing?.state === 'live' && !closed(report.status) && (
          <small>Save any changes before hiding the listing.</small>
        )}
      </form>
    </section>
  );
}
