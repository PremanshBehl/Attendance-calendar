import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  FileCheck2,
  ClipboardList,
  Users,
  Settings,
  UserPlus,
  Download,
  Copy,
  KeyRound,
  Trash2,
  Check,
  X,
  CalendarDays,
  UserCheck,
  Building2,
  MapPin,
  CheckCircle2,
  XCircle,
  CalendarPlus,
  FileText,
} from 'lucide-react';
import Layout from '../components/Layout';
import ChangePasswordModal from '../components/ChangePasswordModal';
import AttendanceCalendar from '../components/AttendanceCalendar';
import WindowCountdown from '../components/WindowCountdown';
import { apiFetch, localToday } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const NAV_ITEMS = [
  { id: 'overview', label: 'Dashboard & Stats', icon: LayoutDashboard },
  { id: 'my-attendance', label: 'My Attendance', icon: UserCheck },
  { id: 'calendar', label: 'Team Calendar', icon: CalendarDays },
  { id: 'leaves', label: 'Leave Approvals', icon: FileCheck2 },
  { id: 'attendance', label: 'Attendance Logs', icon: ClipboardList },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [pwModalOpen, setPwModalOpen] = useState(false);

  const [stats, setStats] = useState({ total: 0, present: 0, absent: 0, notMarked: 0, pendingLeaves: 0 });
  const [employees, setEmployees] = useState([]);
  const [records, setRecords] = useState([]);
  const [leaves, setLeaves] = useState([]);

  // Team Calendar state
  const [calEmployeeId, setCalEmployeeId] = useState('');
  const [allRecordsForCal, setAllRecordsForCal] = useState([]);
  const [allLeavesForCal, setAllLeavesForCal] = useState([]);

  // Admin's own attendance & leave state
  const [myRecords, setMyRecords] = useState([]);
  const [myLeaves, setMyLeaves] = useState([]);
  const [myWorkMode, setMyWorkMode] = useState('office');
  const [myMarking, setMyMarking] = useState(false);
  const [myLeaveModalOpen, setMyLeaveModalOpen] = useState(false);
  const [myLeaveStart, setMyLeaveStart] = useState(localToday());
  const [myLeaveEnd, setMyLeaveEnd] = useState(localToday());
  const [myLeaveRemarks, setMyLeaveRemarks] = useState('');
  const [myLeaveError, setMyLeaveError] = useState('');
  const [mySubmittingLeave, setMySubmittingLeave] = useState(false);

  // Attendance filters & sort
  const [filterName, setFilterName] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterMode, setFilterMode] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  // Leave filter
  const [leaveFilter, setLeaveFilter] = useState('pending');

  // Settings
  const [winEnabled, setWinEnabled] = useState(false);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [leaveExpiryDays, setLeaveExpiryDays] = useState(10);
  const [weeklyOffDays, setWeeklyOffDays] = useState([0]);
  const [now, setNow] = useState(new Date());

  // Holidays
  const [holidays, setHolidays] = useState([]);
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayName, setHolidayName] = useState('');

  // Add Employee / Admin modal + generated credentials copy box
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('employee');
  const [addError, setAddError] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');

  // Reset Employee Password modal
  const [resetTarget, setResetTarget] = useState(null);
  const [resetCustomPw, setResetCustomPw] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  // Leave Review modal
  const [reviewTarget, setReviewTarget] = useState(null);
  const [adminRemarks, setAdminRemarks] = useState('');

  async function loadOverviewAndEmployees() {
    const [s, e] = await Promise.all([
      apiFetch('/api/attendance/stats'),
      apiFetch('/api/employees'),
    ]);
    setStats(s);
    setEmployees(e.employees || []);
  }

  async function loadAttendance() {
    const params = new URLSearchParams();
    if (filterName.trim()) params.set('name', filterName.trim());
    if (filterDate) params.set('date', filterDate);
    if (filterStatus) params.set('status', filterStatus);
    if (filterMode) params.set('workMode', filterMode);
    if (sortBy) params.set('sort', sortBy);
    const data = await apiFetch(`/api/attendance?${params.toString()}`);
    setRecords(data.records || []);
  }

  async function loadLeaves(status = leaveFilter) {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const data = await apiFetch(`/api/leaves${qs}`);
    setLeaves(data.leaves || []);
  }

  async function loadSettings() {
    const data = await apiFetch('/api/settings');
    setWinEnabled(Boolean(data.window?.enabled));
    setStartTime(data.window?.startTime || '09:00');
    setEndTime(data.window?.endTime || '18:00');
    setLeaveExpiryDays(data.leaveExpiryDays || 10);
    setWeeklyOffDays(Array.isArray(data.weeklyOffDays) ? data.weeklyOffDays : [0]);
  }

  async function loadMyAttendance() {
    const [attRes, leaveRes] = await Promise.all([
      apiFetch('/api/attendance/me'),
      apiFetch('/api/leaves/me'),
    ]);
    setMyRecords(attRes.records || []);
    setMyLeaves(leaveRes.leaves || []);
  }

  async function loadTeamCalendarData() {
    const [attRes, leaveRes] = await Promise.all([
      apiFetch('/api/attendance'),
      apiFetch('/api/leaves'),
    ]);
    setAllRecordsForCal(attRes.records || []);
    setAllLeavesForCal(leaveRes.leaves || []);
  }

  async function loadHolidays() {
    const data = await apiFetch('/api/holidays');
    setHolidays(data.holidays || []);
  }

  useEffect(() => {
    Promise.all([
      loadOverviewAndEmployees(),
      loadAttendance(),
      loadLeaves('pending'),
      loadSettings(),
      loadMyAttendance(),
      loadTeamCalendarData(),
      loadHolidays(),
    ]).catch((err) => showToast(err.message, 'error'));
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!calEmployeeId && employees.length > 0) {
      setCalEmployeeId(employees[0].id);
    }
  }, [employees, calEmployeeId]);

  async function handleAdminMarkSelf(status) {
    setMyMarking(true);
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
          workMode: status === 'present' ? myWorkMode : null,
          location,
        }),
      });
      showToast(
        status === 'present'
          ? `Marked Present (${myWorkMode === 'onsite' ? 'On-Site' : 'Office'})!`
          : 'Marked Absent.',
        status === 'present' ? 'success' : 'info'
      );
      await loadMyAttendance();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setMyMarking(false);
    }
  }

  useEffect(() => {
    loadAttendance().catch(() => {});
  }, [filterName, filterDate, filterStatus, filterMode, sortBy]);

  useEffect(() => {
    loadLeaves(leaveFilter).catch(() => {});
  }, [leaveFilter]);

  async function handleAdminApplyLeave(e) {
    e.preventDefault();
    setMyLeaveError('');
    if (!myLeaveStart || !myLeaveEnd || !myLeaveRemarks.trim()) {
      return setMyLeaveError('Please fill in From Date, To Date, and Remarks.');
    }
    setMySubmittingLeave(true);
    try {
      await apiFetch('/api/leaves', {
        method: 'POST',
        body: JSON.stringify({
          startDate: myLeaveStart,
          endDate: myLeaveEnd,
          remarks: myLeaveRemarks.trim(),
        }),
      });
      showToast('Leave application submitted for another admin to approve!', 'success');
      setMyLeaveModalOpen(false);
      setMyLeaveRemarks('');
      await Promise.all([loadMyAttendance(), loadLeaves(), loadOverviewAndEmployees()]);
    } catch (err) {
      setMyLeaveError(err.message);
    } finally {
      setMySubmittingLeave(false);
    }
  }

  function buildCredentialMessage({ name, employeeId, username, password, role = 'employee', isReset = false }) {
    const portalUrl = window.location.origin;
    const roleLabel = role === 'admin' ? 'Admin' : 'Employee';
    if (isReset) {
      return `Hello ${name},\nYour SAPL VISION Attendance Portal password has been reset.\nEmployee ID: ${employeeId}\nRole: ${roleLabel}\nUsername: ${username}\nNew Password: ${password}\nPortal URL: ${portalUrl}\nPlease log in and change your password.`;
    }
    return `Welcome to Sensing Automations Private Limited (SAPL VISION)!\nYour attendance portal account is ready:\nEmployee ID: ${employeeId}\nRole: ${roleLabel}\nUsername: ${username}\nTemporary Password: ${password}\nPortal URL: ${portalUrl}\nPlease log in and reset your password.`;
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied message to clipboard!', 'success');
    } catch {
      showToast('Copy failed — please copy manually.', 'error');
    }
  }

  async function handleCreateEmployee(e) {
    e.preventDefault();
    setAddError('');
    if (!newName.trim()) {
      return setAddError('Full name is required.');
    }
    try {
      const res = await apiFetch('/api/employees', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          username: newUsername.trim() || undefined,
          password: newPassword.trim() || undefined,
          role: newRole,
        }),
      });
      const msg = buildCredentialMessage({
        name: res.employee.name,
        employeeId: res.employee.employeeId,
        username: res.employee.username,
        password: res.generatedPassword,
        role: res.employee.role,
      });
      setInviteMessage(msg);
      showToast(`${res.employee.role === 'admin' ? 'Admin' : 'Employee'} ${res.employee.employeeId} created!`, 'success');
      await loadOverviewAndEmployees();
    } catch (err) {
      setAddError(err.message);
    }
  }

  async function handleResetEmployeePw(e) {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      const res = await apiFetch(`/api/employees/${resetTarget.id}/password`, {
        method: 'PUT',
        body: JSON.stringify({ newPassword: resetCustomPw.trim() || undefined }),
      });
      setResetMessage(
        buildCredentialMessage({
          name: resetTarget.name,
          employeeId: resetTarget.employeeId,
          username: resetTarget.username,
          password: res.generatedPassword,
          isReset: true,
        })
      );
      showToast(`Password reset for ${resetTarget.name}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleDeleteEmployee(emp) {
    if (!window.confirm(`Delete ${emp.name} (${emp.employeeId}) and all their records?`)) return;
    try {
      await apiFetch(`/api/employees/${emp.id}`, { method: 'DELETE' });
      showToast(`Deleted ${emp.name}.`, 'info');
      await Promise.all([loadOverviewAndEmployees(), loadAttendance(), loadLeaves()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleReviewLeave(decision) {
    if (!reviewTarget) return;
    try {
      await apiFetch(`/api/leaves/${reviewTarget.id}/review`, {
        method: 'PUT',
        body: JSON.stringify({ decision, adminRemarks: adminRemarks.trim() }),
      });
      showToast(`Leave ${decision}!`, 'success');
      setReviewTarget(null);
      setAdminRemarks('');
      await Promise.all([loadLeaves(), loadOverviewAndEmployees(), loadAttendance()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    try {
      await apiFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          window: { enabled: winEnabled, startTime, endTime },
          leaveExpiryDays: Number(leaveExpiryDays),
          weeklyOffDays,
        }),
      });
      showToast('Settings saved!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleAddHoliday(e) {
    e.preventDefault();
    if (!holidayDate || !holidayName.trim()) {
      return showToast('Please select a date and enter holiday name.', 'error');
    }
    try {
      await apiFetch('/api/holidays', {
        method: 'POST',
        body: JSON.stringify({ date: holidayDate, name: holidayName.trim() }),
      });
      setHolidayDate('');
      setHolidayName('');
      showToast('Holiday added!', 'success');
      await loadHolidays();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleDeleteHoliday(h) {
    try {
      await apiFetch(`/api/holidays/${h.id}`, { method: 'DELETE' });
      showToast(`Removed holiday "${h.name}".`, 'info');
      await loadHolidays();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function handleExportCsv() {
    const rows = [
      ['Employee ID', 'Name', 'Username', 'Date', 'Time', 'Status', 'Work Mode', 'Latitude', 'Longitude', 'Maps URL'],
    ];
    records.forEach((r) => {
      rows.push([
        r.employeeId || '',
        r.userName || '',
        r.username || '',
        r.date,
        r.time,
        r.status,
        r.workMode || '',
        r.location ? r.location.lat : '',
        r.location ? r.location.lng : '',
        r.location ? r.location.mapsUrl : '',
      ]);
    });
    const csv = rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sapl_attendance_${localToday()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported filtered attendance CSV!', 'success');
  }

  return (
    <Layout
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onOpenPasswordModal={() => setPwModalOpen(true)}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--brand-navy)' }}>Admin Dashboard</h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Sensing Automations Private Limited · Staff, Attendance & Leave Control
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setNewName('');
            setNewUsername('');
            setNewPassword('');
            setNewRole('employee');
            setAddError('');
            setInviteMessage('');
            setAddModalOpen(true);
          }}
        >
          <UserPlus size={17} /> Add Staff / Admin
        </button>
      </div>

      {/* Top Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{stats.total}</div>
          <div className="stat-label">Total Employees</div>
        </div>
        <div className="stat-card green">
          <div className="stat-value">{stats.present}</div>
          <div className="stat-label">Present Today</div>
        </div>
        <div className="stat-card red">
          <div className="stat-value">{stats.absent}</div>
          <div className="stat-label">Absent Today</div>
        </div>
        <div className="stat-card orange">
          <div className="stat-value">{stats.pendingLeaves}</div>
          <div className="stat-label">Pending Leave Requests</div>
        </div>
      </div>

      {/* 1. Overview & Per-Employee Attendance Stats */}
      {activeTab === 'overview' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <LayoutDashboard size={18} color="var(--brand-blue)" /> Employee Attendance Statistics
            </span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Employee</th>
                  <th>Today</th>
                  <th>Present Days</th>
                  <th>Absent Days</th>
                  <th>Approved Leaves</th>
                  <th>Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {employees.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 28 }}>
                      No employees yet. Click Add Employee to create one.
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => (
                    <tr key={emp.id}>
                      <td><strong>{emp.employeeId}</strong></td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {emp.name}{' '}
                          <span className={`badge ${emp.role === 'admin' ? 'badge-approved' : 'badge-mode'}`} style={{ marginLeft: 4 }}>
                            {emp.role}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>@{emp.username}</div>
                      </td>
                      <td>
                        {emp.todayStatus === 'present' ? (
                          <span className="badge badge-present">
                            Present {emp.todayWorkMode ? `(${emp.todayWorkMode})` : ''}
                          </span>
                        ) : emp.todayStatus === 'absent' ? (
                          <span className="badge badge-absent">Absent</span>
                        ) : (
                          <span className="badge badge-pending">Not Marked</span>
                        )}
                      </td>
                      <td><strong style={{ color: 'var(--green)' }}>{emp.stats?.presentCount ?? 0}</strong></td>
                      <td><strong style={{ color: 'var(--red)' }}>{emp.stats?.absentCount ?? 0}</strong></td>
                      <td>{emp.stats?.approvedLeaveDays ?? 0} days</td>
                      <td><strong>{emp.stats?.attendanceRate ?? 0}%</strong></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 1b. Admin's Own Attendance & Calendar */}
      {activeTab === 'my-attendance' && (() => {
        const todayISO = localToday();
        const myToday = myRecords.find((r) => r.date === todayISO) || null;
        return (
          <>
            {!myToday && (
              <WindowCountdown windowSettings={{ enabled: winEnabled, startTime, endTime }} now={now} />
            )}
            {myToday ? (
              <div className={`banner ${myToday.status === 'present' ? 'green' : 'red'}`}>
                {myToday.status === 'present' ? <CheckCircle2 size={22} /> : <XCircle size={22} />}
                <div>
                  <strong>
                    You marked {myToday.status === 'present' ? 'Present' : 'Absent'} today
                    {myToday.workMode ? ` (${myToday.workMode === 'onsite' ? 'On-Site' : 'Office'})` : ''}
                  </strong>
                  <div style={{ fontSize: '0.82rem' }}>
                    Time: {myToday.time} &nbsp;|&nbsp; Date: {myToday.date}
                    {myToday.location?.mapsUrl && (
                      <>
                        {' '}|{' '}
                        <a href={myToday.location.mapsUrl} target="_blank" rel="noreferrer">
                          View GPS Location ({myToday.location.lat.toFixed(4)}, {myToday.location.lng.toFixed(4)})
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
                    <UserCheck size={18} color="var(--brand-blue)" /> Mark My Attendance (Admin)
                  </span>
                </div>
                <div className="mode-toggle-group">
                  <button
                    type="button"
                    className={`mode-pill ${myWorkMode === 'office' ? 'active' : ''}`}
                    onClick={() => setMyWorkMode('office')}
                  >
                    <Building2 size={16} /> Office
                  </button>
                  <button
                    type="button"
                    className={`mode-pill ${myWorkMode === 'onsite' ? 'active' : ''}`}
                    onClick={() => setMyWorkMode('onsite')}
                  >
                    <MapPin size={16} /> On-Site
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  <button
                    type="button"
                    className="btn btn-success btn-lg"
                    disabled={myMarking}
                    onClick={() => handleAdminMarkSelf('present')}
                  >
                    <CheckCircle2 size={18} />
                    {myMarking ? 'Capturing Location…' : `Mark Present (${myWorkMode === 'onsite' ? 'On-Site' : 'Office'})`}
                  </button>
                </div>
              </div>
            )}

            <div className="card">
              <div className="card-header">
                <span className="card-title">
                  <FileText size={18} color="var(--brand-blue)" /> My Leave Applications
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setMyLeaveStart(localToday());
                    setMyLeaveEnd(localToday());
                    setMyLeaveRemarks('');
                    setMyLeaveError('');
                    setMyLeaveModalOpen(true);
                  }}
                >
                  <CalendarPlus size={16} /> Apply for Leave
                </button>
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 14 }}>
                Admin leave applications require approval from another admin within <strong>{leaveExpiryDays} days</strong>.
              </p>
              {myLeaves.length === 0 ? (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No leave applications submitted yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {myLeaves.map((l) => (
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
                        {l.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <AttendanceCalendar records={myRecords} leaves={myLeaves} holidays={holidays} weeklyOffDays={weeklyOffDays} title="My Attendance Calendar" />
          </>
        );
      })()}

      {/* 1c. Team Calendar View */}
      {activeTab === 'calendar' && (() => {
        const selectedEmp = employees.find((e) => e.id === calEmployeeId) || null;
        const empRecords = allRecordsForCal.filter((r) => r.userId === calEmployeeId);
        const empLeaves = allLeavesForCal.filter((l) => l.userId === calEmployeeId);
        return (
          <>
            <div className="card">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <span className="card-title">
                  <CalendarDays size={18} color="var(--brand-blue)" /> Select Employee to Visualize Calendar
                </span>
                <select
                  className="form-control"
                  style={{ width: 'auto', minWidth: 240 }}
                  value={calEmployeeId}
                  onChange={(e) => setCalEmployeeId(e.target.value)}
                >
                  {employees.length === 0 ? (
                    <option value="">No employees yet</option>
                  ) : (
                    employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.employeeId})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {selectedEmp && (
              <AttendanceCalendar
                records={empRecords}
                leaves={empLeaves}
                holidays={holidays}
                weeklyOffDays={weeklyOffDays}
                title={`${selectedEmp.name} (${selectedEmp.employeeId})`}
              />
            )}
          </>
        );
      })()}

      {/* 2. Leave Approvals */}
      {activeTab === 'leaves' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <FileCheck2 size={18} color="var(--brand-blue)" /> Leave Applications
            </span>
            <select
              className="form-control"
              style={{ width: 'auto' }}
              value={leaveFilter}
              onChange={(e) => setLeaveFilter(e.target.value)}
            >
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="expired">Expired</option>
              <option value="">All</option>
            </select>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Leave Dates</th>
                  <th>Remarks</th>
                  <th>Applied On</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {leaves.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 28 }}>
                      No leave applications found.
                    </td>
                  </tr>
                ) : (
                  leaves.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {l.userName} ({l.employeeId})
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>@{l.username}</div>
                      </td>
                      <td>{l.startDate === l.endDate ? l.startDate : `${l.startDate} → ${l.endDate}`}</td>
                      <td style={{ maxWidth: 260 }}>{l.remarks}</td>
                      <td>{l.createdAt}</td>
                      <td>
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
                          {l.status}
                        </span>
                      </td>
                      <td>
                        {l.status === 'pending' ? (
                          l.userId === currentUser?.id ? (
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              Needs another admin
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                setReviewTarget(l);
                                setAdminRemarks('');
                              }}
                            >
                              Review
                            </button>
                          )
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {l.adminRemarks || '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Attendance Logs (Filters + Sorting + CSV Export) */}
      {activeTab === 'attendance' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <ClipboardList size={18} color="var(--brand-blue)" /> Attendance Records ({records.length})
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleExportCsv}>
              <Download size={15} /> Export CSV
            </button>
          </div>

          <div className="filter-bar">
            <div>
              <label className="form-label">Search</label>
              <input
                type="text"
                className="form-control"
                placeholder="Name, username, or SAPL-ID…"
                value={filterName}
                onChange={(e) => setFilterName(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Date</label>
              <input
                type="date"
                className="form-control"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Status</label>
              <select className="form-control" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="">All</option>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
              </select>
            </div>
            <div>
              <label className="form-label">Work Mode</label>
              <select className="form-control" value={filterMode} onChange={(e) => setFilterMode(e.target.value)}>
                <option value="">All</option>
                <option value="office">Office</option>
                <option value="onsite">On-Site</option>
              </select>
            </div>
            <div>
              <label className="form-label">Sort By</label>
              <select className="form-control" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name_asc">Name (A → Z)</option>
                <option value="name_desc">Name (Z → A)</option>
              </select>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setFilterName('');
                setFilterDate('');
                setFilterStatus('');
                setFilterMode('');
                setSortBy('newest');
              }}
            >
              Clear
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Work Mode</th>
                  <th>Location</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 28 }}>
                      No records match the filters.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {r.userName} <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>({r.employeeId})</span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>@{r.username}</div>
                      </td>
                      <td>{r.date}</td>
                      <td>{r.time}</td>
                      <td>
                        <span className={`badge ${r.status === 'present' ? 'badge-present' : 'badge-absent'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td>
                        {r.workMode ? (
                          <span className="badge badge-mode">{r.workMode === 'onsite' ? 'On-Site' : 'Office'}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {r.location?.mapsUrl ? (
                          <a href={r.location.mapsUrl} target="_blank" rel="noreferrer">
                            {r.location.lat.toFixed(4)}, {r.location.lng.toFixed(4)}
                          </a>
                        ) : (
                          'No location'
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Employees Management */}
      {activeTab === 'employees' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <Users size={18} color="var(--brand-blue)" /> Staff Directory ({employees.length})
            </span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 28 }}>
                      No employees yet.
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => (
                    <tr key={emp.id}>
                      <td><strong>{emp.employeeId}</strong></td>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {emp.name}{' '}
                        <span className={`badge ${emp.role === 'admin' ? 'badge-approved' : 'badge-mode'}`} style={{ marginLeft: 4 }}>
                          {emp.role}
                        </span>
                      </td>
                      <td>@{emp.username}</td>
                      <td>{emp.createdAt}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            title="Reset Password"
                            onClick={() => {
                              setResetTarget(emp);
                              setResetCustomPw('');
                              setResetMessage('');
                            }}
                          >
                            <KeyRound size={14} /> Reset Password
                          </button>
                          {emp.id !== currentUser?.id && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ color: 'var(--red)' }}
                              onClick={() => handleDeleteEmployee(emp)}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Configurable Settings */}
      {activeTab === 'settings' && (
        <>
          <div className="card">
          <div className="card-header">
            <span className="card-title">
              <Settings size={18} color="var(--brand-blue)" /> Configurable System Settings
            </span>
          </div>
          <form onSubmit={handleSaveSettings} style={{ maxWidth: 520 }}>
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={winEnabled}
                  onChange={(e) => setWinEnabled(e.target.checked)}
                />
                <strong>Enable Daily Attendance Time Window</strong>
              </label>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Window Opens At</label>
                <input
                  type="time"
                  className="form-control"
                  disabled={!winEnabled}
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Window Closes At</label>
                <input
                  type="time"
                  className="form-control"
                  disabled={!winEnabled}
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Pending Leave Auto-Expiry (Days)</label>
              <input
                type="number"
                min={1}
                max={60}
                className="form-control"
                value={leaveExpiryDays}
                onChange={(e) => setLeaveExpiryDays(e.target.value)}
              />
              <small style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                Pending leave requests not approved within this many days automatically turn into Absent.
              </small>
            </div>
            <div className="form-group">
              <label className="form-label">Default Weekly Off Days</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label, idx) => {
                  const active = weeklyOffDays.includes(idx);
                  return (
                    <button
                      key={label}
                      type="button"
                      className={`btn btn-sm ${active ? 'btn-primary' : 'btn-ghost'}`}
                      onClick={() =>
                        setWeeklyOffDays((prev) =>
                          prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]
                        )
                      }
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <small style={{ color: 'var(--text-muted)', fontSize: '0.78rem', display: 'block', marginTop: 6 }}>
                Selected days (e.g. Sunday) are treated as default holidays across the calendar and leave checks.
              </small>
            </div>
            <button type="submit" className="btn btn-primary">
              Save Settings
            </button>
          </form>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <CalendarDays size={18} color="var(--brand-blue)" /> Company Holidays ({holidays.length})
            </span>
          </div>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 16 }}>
            Employees will not be marked Absent on configured holiday dates.
          </p>
          <form onSubmit={handleAddHoliday} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', marginBottom: 18 }}>
            <div style={{ minWidth: 160 }}>
              <label className="form-label">Holiday Date</label>
              <input
                type="date"
                className="form-control"
                value={holidayDate}
                onChange={(e) => setHolidayDate(e.target.value)}
              />
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label className="form-label">Holiday Name</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Republic Day, Diwali"
                value={holidayName}
                onChange={(e) => setHolidayName(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Add Holiday
            </button>
          </form>

          {holidays.length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No holidays added yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {holidays.map((h) => (
                <div
                  key={h.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <strong style={{ color: '#7c3aed' }}>{h.date}</strong> — <span>{h.name}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--red)' }}
                    onClick={() => handleDeleteHoliday(h)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        </>
      )}

      {/* Add Employee / Admin Modal */}
      {addModalOpen && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setAddModalOpen(false)}>
          <div className="modal-box">
            <h2 className="modal-title">Add New Staff / Admin</h2>
            {inviteMessage ? (
              <div>
                <div className="banner green" style={{ padding: '10px 12px' }}>
                  Account created! Copy and send the credentials message below:
                </div>
                <div className="copy-box">{inviteMessage}</div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setAddModalOpen(false)}>
                    Close
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => copyText(inviteMessage)}>
                    <Copy size={15} /> Copy Message
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateEmployee}>
                {addError && <div className="banner red" style={{ padding: '10px 12px' }}>{addError}</div>}
                <div className="form-group">
                  <label className="form-label">Role</label>
                  <select className="form-control" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                    <option value="employee">Employee</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Riya Sharma"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Username (leave blank to auto-generate)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Auto-generated from name if left empty"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Password (leave blank to auto-generate)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Auto-generated if left empty"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Employee ID (e.g. SAPL-001) will be generated automatically.
                </p>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setAddModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Create Employee
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Reset Employee Password Modal */}
      {resetTarget && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setResetTarget(null)}>
          <div className="modal-box">
            <h2 className="modal-title">Reset Password — {resetTarget.name}</h2>
            {resetMessage ? (
              <div>
                <div className="banner green" style={{ padding: '10px 12px' }}>
                  Password reset! Copy and share this message with the employee:
                </div>
                <div className="copy-box">{resetMessage}</div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setResetTarget(null)}>
                    Close
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => copyText(resetMessage)}>
                    <Copy size={15} /> Copy Message
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleResetEmployeePw}>
                <div className="form-group">
                  <label className="form-label">New Password (leave blank to auto-generate)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Auto-generated if left empty"
                    value={resetCustomPw}
                    onChange={(e) => setResetCustomPw(e.target.value)}
                  />
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setResetTarget(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Generate & Reset
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Review Leave Modal */}
      {reviewTarget && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setReviewTarget(null)}>
          <div className="modal-box">
            <h2 className="modal-title">Review Leave Application</h2>
            <p style={{ fontSize: '0.88rem', marginBottom: 8 }}>
              <strong>{reviewTarget.userName}</strong> ({reviewTarget.employeeId})
            </p>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
              Dates: <strong>{reviewTarget.startDate} → {reviewTarget.endDate}</strong>
              <br />
              Reason: {reviewTarget.remarks}
            </p>
            <div className="form-group">
              <label className="form-label">Admin Remarks (Optional)</label>
              <textarea
                className="form-control"
                rows={2}
                value={adminRemarks}
                onChange={(e) => setAdminRemarks(e.target.value)}
                placeholder="Optional note for employee…"
              />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setReviewTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={() => handleReviewLeave('rejected')}>
                <X size={15} /> Reject
              </button>
              <button type="button" className="btn btn-success" onClick={() => handleReviewLeave('approved')}>
                <Check size={15} /> Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Apply for Leave Modal */}
      {myLeaveModalOpen && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setMyLeaveModalOpen(false)}>
          <div className="modal-box">
            <h2 className="modal-title">Apply for Leave</h2>
            {myLeaveError && <div className="banner red" style={{ padding: '10px 12px' }}>{myLeaveError}</div>}
            <form onSubmit={handleAdminApplyLeave}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">From Date</label>
                  <input
                    type="date"
                    className="form-control"
                    min={localToday()}
                    value={myLeaveStart}
                    onChange={(e) => setMyLeaveStart(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">To Date</label>
                  <input
                    type="date"
                    className="form-control"
                    min={myLeaveStart || localToday()}
                    value={myLeaveEnd}
                    onChange={(e) => setMyLeaveEnd(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Remarks / Reason</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={myLeaveRemarks}
                  onChange={(e) => setMyLeaveRemarks(e.target.value)}
                  placeholder="Explain why you need leave…"
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setMyLeaveModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={mySubmittingLeave}>
                  {mySubmittingLeave ? 'Submitting…' : 'Submit Application'}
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
