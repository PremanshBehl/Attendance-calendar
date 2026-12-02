import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { localToday } from '../api/client';

export default function AttendanceCalendar({
  records = [],
  leaves = [],
  holidays = [],
  weeklyOffDays = [0],
  title = 'Attendance Calendar',
}) {
  const todayISO = localToday();
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const { year, month } = viewDate;
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = new Date(year, month, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const recMap = Object.fromEntries(records.map((r) => [r.date, r]));
  const holidayMap = Object.fromEntries(holidays.map((h) => [h.date, h]));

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

  function shiftMonth(delta) {
    setViewDate((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">
          <CalendarDays size={18} color="var(--brand-blue)" /> {title} — {monthLabel}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              const d = new Date();
              setViewDate({ year: d.getFullYear(), month: d.getMonth() });
            }}
          >
            Today
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 14 }}>
        <span>● <strong style={{ color: 'var(--green)' }}>Present</strong></span>
        <span>● <strong style={{ color: 'var(--orange)' }}>Pending Approval</strong></span>
        <span>● <strong style={{ color: 'var(--brand-blue-dark)' }}>Approved Leave</strong></span>
        <span>● <strong style={{ color: '#7c3aed' }}>Holiday / Weekly Off</strong></span>
        <span>● <strong style={{ color: 'var(--red)' }}>Absent</strong></span>
      </div>

      <div className="calendar-grid">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <div key={d} className="cal-label">{d}</div>
        ))}
        {Array.from({ length: firstDayOffset }).map((_, idx) => (
          <div key={`empty-${idx}`} className="cal-day empty" />
        ))}
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const dateISO = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const rec = recMap[dateISO];
          const leave = getLeaveForDate(dateISO);
          const holiday = holidayMap[dateISO];
          const dow = new Date(year, month, day).getDay();
          const isWeeklyOff = weeklyOffDays.includes(dow);

          let cls = 'cal-day';
          let tip = dateISO;
          if (dateISO === todayISO) cls += ' today';

          if (rec?.status === 'present') {
            cls += ' present';
            tip = `${dateISO}: Present (${rec.workMode === 'onsite' ? 'On-Site' : 'Office'})`;
          } else if (holiday) {
            cls += ' holiday';
            tip = `${dateISO}: Holiday — ${holiday.name}`;
          } else if (isWeeklyOff) {
            cls += ' holiday';
            tip = `${dateISO}: Weekly Off`;
          } else if (rec?.status === 'absent') {
            cls += ' absent';
            tip = `${dateISO}: Absent`;
          } else if (leave?.status === 'approved') {
            cls += ' approved';
            tip = `${dateISO}: Approved Leave (${leave.remarks})`;
          } else if (leave?.status === 'pending') {
            cls += ' pending';
            tip = `${dateISO}: Pending Admin Approval (${leave.remarks})`;
          }

          return (
            <div key={dateISO} className={cls} title={tip}>
              {day}
            </div>
          );
        })}
      </div>
    </div>
  );
}
