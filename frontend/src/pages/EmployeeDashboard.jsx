import { useEffect, useState } from 'react';
import {
  Building2,
  MapPin,
  CheckCircle2,
  XCircle,
  CalendarPlus,
  CalendarDays,
  FileText,
  Clock,
  LayoutDashboard,
} from 'lucide-react';
import Layout from '../components/Layout';
import ChangePasswordModal from '../components/ChangePasswordModal';
import AttendanceCalendar from '../components/AttendanceCalendar';
import WindowCountdown from '../components/WindowCountdown';
import { apiFetch, localToday } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const NAV_ITEMS = [
  { id: 'all', label: 'All Overview', icon: LayoutDashboard },
  { id: 'attendance', label: 'Mark Attendance', icon: CheckCircle2 },
  { id: 'leaves', label: 'Leave Applications', icon: FileText },
  { id: 'calendar', label: 'Attendance Calendar', icon: CalendarDays },
];

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('all');
  const [pwModalOpen, setPwModalOpen] = useState(false);

  const [records, setRecords] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [settings, setSettings] = useState({
    window: { enabled: false, startTime: '09:00', endTime: '18:00' },
    leaveExpiryDays: 10,
    weeklyOffDays: [0],
  });

  const [now, setNow] = useState(new Date());
  const [workMode, setWorkMode] = useState('office');
  const [marking, setMarking] = useState(false);

  // Leave modal state
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [startDate, setStartDate] = useState(localToday());
  const [endDate, setEndDate] = useState(localToday());
  const [remarks, setRemarks] = useState('');
  const [leaveError, setLeaveError] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);

  async function loadAll() {
    try {
      const [attRes, leaveRes, setRes, holRes] = await Promise.all([
        apiFetch('/api/attendance/me'),
        apiFetch('/api/leaves/me'),
        apiFetch('/api/settings'),
        apiFetch('/api/holidays'),
      ]);
      setRecords(attRes.records || []);
      setLeaves(leaveRes.leaves || []);
      setHolidays(holRes.holidays || []);
      setSettings({
        window: setRes.window || { enabled: false, startTime: '09:00', endTime: '18:00' },
        leaveExpiryDays: setRes.leaveExpiryDays || 10,
        weeklyOffDays: Array.isArray(setRes.weeklyOffDays) ? setRes.weeklyOffDays : [0],
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  useEffect(() => {
    loadAll();
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const todayISO = localToday();
  const todayRecord = records.find((r) => r.date === todayISO) || null;
  const todayHoliday = holidays.find((h) => h.date === todayISO) || null;
  const isTodayWeeklyOff = settings.weeklyOffDays.includes(now.getDay());

  function getLeaveForDate(dateISO) {
    const prio = { approved: 3, pending: 2, rejected: 1, expired: 1 };
    let best = null;
    for (const l of leaves) {
      if (dateISO >= l.startDate && dateISO <= l.endDate) {
        if (!best || (prio[l.status] || 0) > (prio[best.status] || 0)) best = l;
      }
    }
    return best;
  }

  const todayLeave = getLeaveForDate(todayISO);

  // Attendance window check
  const win = settings.window;
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const windowAllowed = !win.enabled || (hhmm >= win.startTime && hhmm <= win.endTime);

  async function handleMark(status) {
    setMarking(true);
    let location = null;

    if (status === 'present' && navigator.geolocation) {
      try {
        const pos = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 })
        );
        location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      } catch {
        showToast('Location access denied. Marking present without GPS.', 'info');
      }
    }

    try {
      await apiFetch('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({
          status,
          workMode: status === 'present' ? workMode : null,
          location,
        }),
      });
      showToast(
        status === 'present'
          ? `Marked Present (${workMode === 'onsite' ? 'On-Site' : 'Office'})!`
          : 'Marked Absent.',
        status === 'present' ? 'success' : 'info'
      );
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setMarking(false);
    }
  }

  async function handleLeaveSubmit(e) {
    e.preventDefault();
    setLeaveError('');
    if (!startDate || !endDate || !remarks.trim()) {
      return setLeaveError('Please fill in From Date, To Date, and Remarks.');
    }
    setSubmittingLeave(true);
    try {
      await apiFetch('/api/leaves', {
        method: 'POST',
        body: JSON.stringify({ startDate, endDate, remarks: remarks.trim() }),
      });
      showToast('Leave application sent to Admin for approval!', 'success');
      setLeaveModalOpen(false);
      setRemarks('');
      await loadAll();
    } catch (err) {
      setLeaveError(err.message);
    } finally {
      setSubmittingLeave(false);
    }
  }

  // Stats
  const presentCount = records.filter((r) => r.status === 'present').length;
  const absentCount = records.filter((r) => r.status === 'absent').length;
  const approvedLeaveCount = leaves.filter((l) => l.status === 'approved').length;
  const pendingLeaveCount = leaves.filter((l) => l.status === 'pending').length;

  const showSection = (name) => activeTab === 'all' || activeTab === name;

  return (
    <Layout
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onOpenPasswordModal={() => setPwModalOpen(true)}
    >
      {/* 1. Employee Details + Live Clock */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--brand-navy)' }}>
            Welcome, {user?.name}
          </h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 6, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <span><strong>ID:</strong> {user?.employeeId}</span>
            <span><strong>Username:</strong> @{user?.username}</span>
            <span><strong>Joined:</strong> {user?.createdAt}</span>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--brand-navy)', fontVariantNumeric: 'tabular-nums' }}>
            {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </div>
        </div>
      </div>

      {/* 2. Mark Attendance Section */}
      {showSection('attendance') && (
        <>
          {(todayHoliday || isTodayWeeklyOff) && (
            <div className="banner blue" style={{ background: 'rgba(139, 92, 246, 0.08)', borderColor: 'rgba(139, 92, 246, 0.28)', color: '#7c3aed' }}>
              <div>
                <strong>
                  {todayHoliday ? `Company Holiday Today: ${todayHoliday.name}` : 'Weekly Off Today'}
                </strong>
                <div style={{ fontSize: '0.82rem' }}>
                  No absence will be recorded today.
                </div>
              </div>
            </div>
          )}

          {!todayRecord && <WindowCountdown windowSettings={win} now={now} />}

          {todayRecord ? (
            <div className={`banner ${todayRecord.status === 'present' ? 'green' : 'red'}`}>
              {todayRecord.status === 'present' ? <CheckCircle2 size={22} /> : <XCircle size={22} />}
              <div>
                <strong>
                  Marked {todayRecord.status === 'present' ? 'Present' : 'Absent'} today
                  {todayRecord.workMode ? ` (${todayRecord.workMode === 'onsite' ? 'On-Site' : 'Office'})` : ''}
                </strong>
                <div style={{ fontSize: '0.82rem' }}>
                  Time: {todayRecord.time} &nbsp;|&nbsp; Date: {todayRecord.date}
                  {todayRecord.location?.mapsUrl && (
                    <>
                      {' '}|{' '}
                      <a href={todayRecord.location.mapsUrl} target="_blank" rel="noreferrer">
                        View GPS Location ({todayRecord.location.lat.toFixed(4)}, {todayRecord.location.lng.toFixed(4)})
                      </a>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="card-header">
                <span className="card-title">
                  <CheckCircle2 size={18} color="var(--brand-blue)" /> Mark Today&apos;s Attendance
                </span>
              </div>

              {todayLeave && (todayLeave.status === 'pending' || todayLeave.status === 'approved') && (
                <div className={`banner ${todayLeave.status === 'approved' ? 'blue' : 'amber'}`}>
                  <div>
                    <strong>
                      {todayLeave.status === 'approved'
                        ? 'You have an Approved Leave today'
                        : 'You have a Leave Pending Admin Approval today'}
                    </strong>
                    <div style={{ fontSize: '0.82rem' }}>
                      Reason: {todayLeave.remarks} — You can still mark Present below if you are working today.
                    </div>
                  </div>
                </div>
              )}

              <div style={{ marginBottom: 14, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Select your work location mode:
              </div>

              <div className="mode-toggle-group">
                <button
                  type="button"
                  className={`mode-pill ${workMode === 'office' ? 'active' : ''}`}
                  onClick={() => setWorkMode('office')}
                >
                  <Building2 size={16} /> Office
                </button>
                <button
                  type="button"
                  className={`mode-pill ${workMode === 'onsite' ? 'active' : ''}`}
                  onClick={() => setWorkMode('onsite')}
                >
                  <MapPin size={16} /> On-Site
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <button
                  type="button"
                  className="btn btn-success btn-lg"
                  disabled={!windowAllowed || marking}
                  onClick={() => handleMark('present')}
                >
                  <CheckCircle2 size={18} />
                  {marking ? 'Capturing Location…' : `Mark Present (${workMode === 'onsite' ? 'On-Site' : 'Office'})`}
                </button>
              </div>

              <p style={{ marginTop: 12, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Marking Present captures your GPS coordinates automatically. Attendance can be marked once per day.
              </p>
            </div>
          )}
        </>
      )}

      {/* 3. Leave Applications Section */}
      {showSection('leaves') && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <FileText size={18} color="var(--brand-blue)" /> Leave Applications
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setStartDate(localToday());
                setEndDate(localToday());
                setRemarks('');
                setLeaveError('');
                setLeaveModalOpen(true);
              }}
            >
              <CalendarPlus size={16} /> Apply for Leave
            </button>
          </div>

          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 16 }}>
            Leave requests go to Admin for approval. Pending leaves must be approved within{' '}
            <strong>{settings.leaveExpiryDays} days</strong>, otherwise they automatically convert to{' '}
            <strong>Absent</strong>.
          </p>

          {leaves.length === 0 ? (
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              No leave applications submitted yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {leaves.map((l) => (
                <div
                  key={l.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {l.startDate === l.endDate ? l.startDate : `${l.startDate} → ${l.endDate}`}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                      {l.remarks}
                    </div>
                    {l.adminRemarks && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>
                        Admin note: {l.adminRemarks}
                      </div>
                    )}
                  </div>
                  <span
                    className={`badge ${
                      l.status === 'approved'
                        ? 'badge-approved'
                        : l.status === 'pending'
                        ? 'badge-pending'
                        : l.status === 'rejected'
                        ? 'badge-absent'
                        : 'badge-expired'
                    }`}
                  >
                    {l.status === 'pending'
                      ? 'Pending Approval'
                      : l.status === 'approved'
                      ? 'Approved'
                      : l.status === 'rejected'
                      ? 'Rejected'
                      : `Expired (${settings.leaveExpiryDays}+ days)`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Stats Summary */}
      {showSection('all') && (
        <div className="stats-grid">
          <div className="stat-card green">
            <div className="stat-value">{presentCount}</div>
            <div className="stat-label">Total Present Days</div>
          </div>
          <div className="stat-card red">
            <div className="stat-value">{absentCount}</div>
            <div className="stat-label">Total Absent Days</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{approvedLeaveCount}</div>
            <div className="stat-label">Approved Leaves</div>
          </div>
          <div className="stat-card orange">
            <div className="stat-value">{pendingLeaveCount}</div>
            <div className="stat-label">Pending Approval</div>
          </div>
        </div>
      )}

      {/* 4. Attendance Calendar */}
      {showSection('calendar') && (
        <AttendanceCalendar
          records={records}
          leaves={leaves}
          holidays={holidays}
          weeklyOffDays={settings.weeklyOffDays}
          title="My Attendance Calendar"
        />
      )}

      {/* Leave Application Modal */}
      {leaveModalOpen && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setLeaveModalOpen(false)}>
          <div className="modal-box">
            <h2 className="modal-title">Apply for Leave</h2>
            {leaveError && <div className="banner red" style={{ padding: '10px 12px' }}>{leaveError}</div>}
            <form onSubmit={handleLeaveSubmit}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">From Date</label>
                  <input
                    type="date"
                    className="form-control"
                    min={todayISO}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">To Date</label>
                  <input
                    type="date"
                    className="form-control"
                    min={startDate || todayISO}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Remarks / Reason</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Explain why you need leave…"
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setLeaveModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submittingLeave}>
                  {submittingLeave ? 'Submitting…' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ChangePasswordModal open={pwModalOpen} onClose={() => setPwModalOpen(false)} />
    </Layout>
  );
}
