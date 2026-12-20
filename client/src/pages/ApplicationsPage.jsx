import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { STATUSES } from '../utils/constants';
import { formatDate } from '../utils/format';
import Spinner from '../components/Spinner';
import Alert from '../components/Alert';
import Pagination from '../components/Pagination';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'company', label: 'Company A–Z' },
  { value: 'followUp', label: 'Follow-up date' },
];

export default function ApplicationsPage() {
  // Filters live in the URL so they survive refresh and can be bookmarked/linked
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page')) || 1;
  const search = params.get('search') || '';

  const [searchInput, setSearchInput] = useState(search);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const updateParams = useCallback(
    (changes) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(changes)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        // Any filter change goes back to page 1
        if (!('page' in changes)) next.delete('page');
        return next;
      });
    },
    [setParams]
  );

  // Debounce search typing so we don't fire a request on every keystroke
  useEffect(() => {
    if (searchInput === search) return;
    const t = setTimeout(() => updateParams({ search: searchInput.trim() }), 350);
    return () => clearTimeout(t);
  }, [searchInput, search, updateParams]);

  // Bumping this re-runs the fetch effect (used after delete / status change)
  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    // If filters change while a request is in flight, ignore the stale response
    let ignore = false;
    api
      .listApplications({ status, sort, page, search, limit: 10 })
      .then((res) => {
        if (ignore) return;
        setData(res);
        setError('');
      })
      .catch((err) => !ignore && setError(err.message));
    return () => { ignore = true; };
  }, [status, sort, page, search, reloadKey]);

  const handleStatusChange = async (app, newStatus) => {
    setBusyId(app._id);
    try {
      const updated = await api.updateApplication(app._id, { status: newStatus });
      setData((d) => ({ ...d, items: d.items.map((a) => (a._id === app._id ? updated : a)) }));
      // If filtering by status, the item no longer matches: reload the page
      if (status && newStatus !== status) load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (app) => {
    if (!window.confirm(`Delete your application to ${app.company} (${app.role})?`)) return;
    setBusyId(app._id);
    try {
      await api.deleteApplication(app._id);
      // Deleting the last item on a page should step back a page
      if (data.items.length === 1 && page > 1) updateParams({ page: String(page - 1) });
      else load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const [exporting, setExporting] = useState(false);
  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await api.exportApplications();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'applications.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = status || search;

  return (
    <>
      <div className="page-head">
        <h1>Applications</h1>
        <div className="row-actions">
          <button type="button" className="btn btn-ghost" onClick={handleExport} disabled={exporting}>
            {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
          <Link to="/applications/new" className="btn btn-primary">+ Add application</Link>
        </div>
      </div>

      <div className="card filters">
        <input
          type="search"
          placeholder="Search company, role or location…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Search applications"
          maxLength={100}
        />
        <select value={status} onChange={(e) => updateParams({ status: e.target.value })} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select value={sort} onChange={(e) => updateParams({ sort: e.target.value === 'newest' ? '' : e.target.value })} aria-label="Sort">
          {SORT_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        {hasFilters && (
          <button type="button" className="btn btn-ghost btn-sm"
            onClick={() => { setSearchInput(''); updateParams({ status: '', search: '' }); }}>
            Clear filters
          </button>
        )}
      </div>

      <Alert>{error}</Alert>

      {!data ? (
        !error && <Spinner />
      ) : data.items.length === 0 ? (
        <div className="card empty">
          {hasFilters ? (
            <p className="muted">No applications match these filters.</p>
          ) : (
            <>
              <p className="muted">You haven't added any applications yet.</p>
              <Link to="/applications/new" className="btn btn-primary">Add your first application</Link>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="card table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Applied</th>
                  <th>Follow up</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {data.items.map((app) => (
                  <tr key={app._id} className={busyId === app._id ? 'row-busy' : ''}>
                    <td>
                      <strong>{app.company}</strong>
                      {app.location && <div className="muted small">{app.location}</div>}
                    </td>
                    <td>
                      {app.jobUrl ? (
                        <a href={app.jobUrl} target="_blank" rel="noopener noreferrer">{app.role}</a>
                      ) : app.role}
                    </td>
                    <td>
                      <select
                        className={`status-select badge-${app.status}`}
                        value={app.status}
                        disabled={busyId === app._id}
                        onChange={(e) => handleStatusChange(app, e.target.value)}
                        aria-label={`Status for ${app.company}`}
                      >
                        {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                    </td>
                    <td>{formatDate(app.appliedDate)}</td>
                    <td>{formatDate(app.followUpDate)}</td>
                    <td>
                      <div className="row-actions">
                      <Link to={`/applications/${app._id}/edit`} className="btn btn-ghost btn-sm">Edit</Link>
                      <button type="button" className="btn btn-danger btn-sm" disabled={busyId === app._id}
                        onClick={() => handleDelete(app)}>
                        Delete
                      </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">{data.pagination.total} application{data.pagination.total === 1 ? '' : 's'}</p>
          <Pagination
            page={data.pagination.page}
            pages={data.pagination.pages}
            onChange={(p) => updateParams({ page: p > 1 ? String(p) : '' })}
          />
        </>
      )}
    </>
  );
}
