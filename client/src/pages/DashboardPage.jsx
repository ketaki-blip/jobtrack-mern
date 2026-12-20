import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { STATUSES } from '../utils/constants';
import { formatDate } from '../utils/format';
import Spinner from '../components/Spinner';
import Alert from '../components/Alert';
import StatusBadge from '../components/StatusBadge';

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getStats().then(setStats).catch((err) => setError(err.message));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!stats) return <Spinner />;

  const active = stats.counts.applied + stats.counts.interview;
  const responded = stats.counts.interview + stats.counts.offer + stats.counts.rejected;
  const sent = stats.total - stats.counts.wishlist;
  const responseRate = sent ? Math.round((responded / sent) * 100) : 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hi, {user.name.split(' ')[0]}</h1>
          <p className="muted">Here's where your job search stands.</p>
        </div>
        <Link to="/applications/new" className="btn btn-primary">+ Add application</Link>
      </div>

      {stats.total === 0 ? (
        <div className="card empty">
          <h2>No applications yet</h2>
          <p className="muted">Add the first job you've applied to, or one you want to apply to.</p>
          <Link to="/applications/new" className="btn btn-primary">Add your first application</Link>
        </div>
      ) : (
        <>
          <section className="stat-row">
            <div className="card stat"><span className="stat-value">{stats.total}</span><span className="muted">Total tracked</span></div>
            <div className="card stat"><span className="stat-value">{active}</span><span className="muted">In progress</span></div>
            <div className="card stat"><span className="stat-value">{stats.counts.offer}</span><span className="muted">Offers</span></div>
            <div className="card stat"><span className="stat-value">{responseRate}%</span><span className="muted">Response rate</span></div>
          </section>

          <section className="card">
            <h2>By status</h2>
            <ul className="status-bars">
              {STATUSES.map(({ value, label }) => {
                const count = stats.counts[value];
                const pct = stats.total ? (count / stats.total) * 100 : 0;
                return (
                  <li key={value}>
                    <Link to={`/applications?status=${value}`} className="status-bar-label">{label}</Link>
                    <div className="status-bar-track">
                      <div className={`status-bar-fill fill-${value}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="status-bar-count">{count}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card">
            <h2>Follow-ups due this week</h2>
            {stats.upcomingFollowUps.length === 0 ? (
              <p className="muted">Nothing due in the next 7 days.</p>
            ) : (
              <ul className="list">
                {stats.upcomingFollowUps.map((a) => (
                  <li key={a._id}>
                    <Link to={`/applications/${a._id}/edit`}>
                      <strong>{a.company}</strong> · {a.role}
                    </Link>
                    <span className="list-meta">
                      <StatusBadge status={a.status} /> {formatDate(a.followUpDate)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}
