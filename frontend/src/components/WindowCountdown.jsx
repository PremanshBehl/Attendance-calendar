import { formatTime12 } from '../api/client';

function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = String(Math.floor(s / 3600)).padStart(2, '0');
  const mins = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const secs = String(s % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

function toSeconds(hhmm) {
  const [h, m] = String(hhmm || '09:00').split(':').map(Number);
  return h * 3600 + m * 60;
}

export default function WindowCountdown({ windowSettings, now }) {
  if (!windowSettings?.enabled) return null;

  const currentSecs = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const startSecs = toSeconds(windowSettings.startTime);
  const endSecs = toSeconds(windowSettings.endTime);
  const totalWindowSecs = Math.max(1, endSecs - startSecs);

  let mode = 'open';
  let label = 'Attendance Window Closes In';
  let remaining = endSecs - currentSecs;
  let progressPct = Math.max(0, Math.min(100, ((endSecs - currentSecs) / totalWindowSecs) * 100));

  if (currentSecs < startSecs) {
    mode = 'upcoming';
    label = 'Attendance Window Opens In';
    remaining = startSecs - currentSecs;
    progressPct = 100;
  } else if (currentSecs > endSecs) {
    mode = 'closed';
    label = 'Attendance Window Closed for Today';
    remaining = 0;
    progressPct = 0;
  } else if (remaining <= 15 * 60) {
    mode = 'urgent';
    label = 'Hurry! Attendance Window Closes In';
  }

  const dotClass =
    mode === 'open' ? 'green' : mode === 'urgent' ? 'orange' : mode === 'upcoming' ? 'blue' : 'red';

  return (
    <div className={`window-timer-card ${mode}`}>
      <div className="timer-top">
        <div className="timer-status-wrap">
          <span className={`pulse-dot ${dotClass}`} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              {label}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Daily Window: {formatTime12(windowSettings.startTime)} – {formatTime12(windowSettings.endTime)}
            </div>
          </div>
        </div>

        <div className="timer-digits">
          {mode === 'closed' ? 'CLOSED' : formatDuration(remaining)}
        </div>
      </div>

      {mode !== 'closed' && (
        <div className="timer-progress-track">
          <div className="timer-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      )}
    </div>
  );
}
