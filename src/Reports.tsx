import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { getListingSummary, getPhoto, getReport, getReports, hideListing, updateReport } from './api';
import type { AdminReport, Listing, ReportStatus } from './api';
import './reports.css';

const statuses: ReportStatus[] = ['open', 'reviewing', 'resolved', 'rejected'];
const sellerRemovedLabel = 'Removed by seller';
const labels: Record<Listing['state'], string> = {
  live: 'Active',
  deleted: 'Deleted',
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
const listingLabel = (state: Listing['state']) => labels[state] ?? tidy(state);
const closed = (s: ReportStatus) => s === 'resolved' || s === 'rejected';
const removed = (report: AdminReport) => report.resolution === 'removed_by_seller';
const privateQuery = {
  gcTime: 0,
  staleTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
};

export function Reports({ userId }: { userId: string }) {
  const client = useQueryClient();
  const [filter, setFilter] = useState('');
  const [pages, setPages] = useState<string[]>([]);
  const [selected, setSelected] = useState('');
  const cursor = pages.at(-1);
  const list = useQuery({
    ...privateQuery,
    queryKey: ['reports', userId, filter, cursor],
    queryFn: () => getReports(filter, cursor, userId),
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
              if (current) setSelected(current.id);
              setFeedback('');
              void client.invalidateQueries({ queryKey: ['report', userId] });
              void client.invalidateQueries({ queryKey: ['report-product', userId] });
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
            aria-pressed={current?.id === item.id}
            disabled={busy}
            onClick={() => choose(item.id)}
          >
            <span>
              <strong>
                {removed(item)
                  ? sellerRemovedLabel
                  : item.listing?.name || item.targetType + ' · ' + item.targetId}
              </strong>
              <b className={'report-badge ' + item.status}>{item.status}</b>
            </span>
            {!removed(item) && <span>{tidy(item.reason)}</span>}
            <span>
              {removed(item) ? (
                <small>Listing report</small>
              ) : (
                item.listing && <small>{listingLabel(item.listing.state)}</small>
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
            setBusy={(value) => {
              if (value) setSelected(current.id);
              setBusy(value);
            }}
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
    queryFn: () => getReport(id, userId),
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
  if (removed(report)) {
    const closedAt = report.resolvedAt ?? listing?.removedAt;
    return (
      <section className="content-section report-detail" aria-label="Report details">
        <span className="eyebrow">Listing report</span>
        <h3>{sellerRemovedLabel}</h3>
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
  return <Review key={query.dataUpdatedAt} userId={userId} {...callbacks} {...query.data} />;
}

function Photo({ id, index, userId }: { id: string; index: number; userId: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = '';
    getPhoto(id, index, controller.signal, userId)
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
  }, [id, index, userId]);
  if (!url || url === 'missing') return <small>{url ? 'Photo unavailable' : 'Loading photo…'}</small>;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt={'View listing photo ' + (index + 1)} onError={() => setUrl('missing')} />
    </a>
  );
}

function ListingSummary({ id, userId }: { id: string; userId: string }) {
  const summary = useQuery({
    ...privateQuery,
    queryKey: ['report-product', userId, id],
    queryFn: () => getListingSummary(id, userId),
  });
  if (summary.isPending) return <p role="status">Loading listing…</p>;
  if (summary.isError) return <p>Listing details unavailable.</p>;
  const { name, description, price } = summary.data;
  return (
    <>
      <h3>{name || 'Listing'}</h3>
      {typeof price === 'number' && <p>£{price.toFixed(2)}</p>}
      {description && <p>{description}</p>}
    </>
  );
}

function Review({
  report,
  listing,
  userId,
  setBusy,
  setFeedback,
}: { report: AdminReport; listing?: Listing | null; userId: string } & Callbacks) {
  const client = useQueryClient();
  const [status, setStatus] = useState(report.status);
  const [note, setNote] = useState(report.adminNote ?? '');
  const closing = !closed(report.status) && closed(status);
  const dirty = status !== report.status || note.trim() !== (report.adminNote ?? '');
  const basicProduct = report.targetType === 'product' && listing === undefined;
  const clearingNote = listing === undefined && !!report.adminNote && !note.trim();
  const noteOnlyOnDecision =
    (listing === undefined || report.targetType !== 'product') &&
    closed(report.status) &&
    status === report.status &&
    dirty;
  const missingListing = listing?.state === 'unavailable' || listing?.state === 'deleted';
  const save = useMutation({
    gcTime: 0,
    networkMode: 'always',
    mutationFn: async (hide: boolean) => {
      // Older servers ignore expected.updatedAt. Re-read before acting and
      // keep sending the version for servers that check it atomically.
      const latest = await getReport(report.id, userId);
      const saved = latest.report;
      if (
        saved.updatedAt !== report.updatedAt ||
        saved.status !== report.status ||
        saved.targetId !== report.targetId ||
        saved.targetType !== report.targetType ||
        saved.adminNote !== report.adminNote ||
        removed(saved)
      ) {
        throw new Error('Report changed');
      }
      if (hide) {
        if (closed(saved.status) || latest.listing?.state !== 'live') throw new Error('Listing changed');
        return hideListing(report.targetId, userId);
      }
      return updateReport(report, status, note.trim(), userId);
    },
    onMutate: () => {
      setBusy(true);
      setFeedback('');
    },
    onSuccess: async (_, hide) => {
      setFeedback(hide ? 'Listing hidden. The report status is unchanged.' : 'Report updated.');
      await Promise.all(
        [['reports', userId], ['report', userId], ['admin-products']].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
    onSettled: () => setBusy(false),
  });
  return (
    <section className="content-section report-detail" aria-label="Report details">
      <div className="section-heading">
        <span className="eyebrow">{report.targetType} report</span>
        {listing && <b className="listing-state">{listingLabel(listing.state)}</b>}
      </div>
      {basicProduct ? (
        <ListingSummary id={report.targetId} userId={userId} />
      ) : (
        <h3>{listing?.name || report.targetId}</h3>
      )}
      <p className="report-meta">
        {typeof listing?.price === 'number' && '£' + listing.price.toFixed(2) + ' · '}
        {listing?.userId && 'Seller ' + listing.userId + ' · '}Reported {date(report.createdAt)}
      </p>
      {!!listing?.imageCount && (
        <div className="report-photos">
          {Array.from({ length: listing.imageCount }, (_, index) => (
            <Photo key={index} id={report.id} index={index} userId={userId} />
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
          if (dirty && !save.isPending && !clearingNote && !noteOnlyOnDecision) save.mutate(false);
        }}
      >
        <label>
          Report status
          <select
            disabled={save.isPending}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ReportStatus);
            }}
          >
            {statuses.map((s) => (
              <option key={s} value={s} disabled={missingListing && !closed(s)}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Admin note
          <textarea
            disabled={save.isPending}
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Record the decision without personal details"
          />
        </label>
        {clearingNote && <p role="alert">Replace the existing note with text to save it.</p>}
        {noteOnlyOnDecision && <p role="alert">Change the decision to update this closed report.</p>}
        {closing && report.targetType === 'product' && listing !== undefined && (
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
            disabled={save.isPending || !dirty || clearingNote || noteOnlyOnDecision}
          >
            Save changes
          </button>
          {listing?.state === 'live' && !closed(report.status) && (
            <button
              type="button"
              disabled={save.isPending || dirty}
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
