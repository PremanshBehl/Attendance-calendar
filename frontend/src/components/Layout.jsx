import { useState } from 'react';
import { Menu, KeyRound, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ navItems, activeTab, onSelectTab, onOpenPasswordModal, children }) {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const initial = user?.name ? user.name.charAt(0).toUpperCase() : '?';

  function handleNavClick(id) {
    onSelectTab(id);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setCollapsed(true);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="hamburger-btn"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((c) => !c)}
          >
            <Menu size={20} />
          </button>
          <div className="brand-wrap">
            <img src="/sapl-vision-logo.png" alt="SAPL VISION" />
            <span className="company-title">Sensing Automations Private Limited</span>
          </div>
        </div>

        <div className="topbar-right">
          <div className="user-chip">
            <div className="avatar-circle">{initial}</div>
            <div className="user-chip-text" style={{ lineHeight: 1.2 }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{user?.name}</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                {user?.employeeId} · {user?.role}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
            <LogOut size={15} /> Logout
          </button>
        </div>
      </header>

      <div className="app-body">
        {!collapsed && (
          <div className="mobile-drawer-backdrop" onClick={() => setCollapsed(true)} />
        )}
        <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
          <nav className="drawer-nav">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  className={`drawer-link ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => handleNavClick(item.id)}
                >
                  <Icon size={19} style={{ flexShrink: 0 }} />
                  {!collapsed && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>

          <div className="drawer-footer">
            <button
              type="button"
              title="Change Password"
              className="drawer-link"
              onClick={onOpenPasswordModal}
            >
              <KeyRound size={19} style={{ flexShrink: 0 }} />
              {!collapsed && <span>Change Password</span>}
            </button>
            <button
              type="button"
              title="Logout"
              className="drawer-link"
              onClick={logout}
              style={{ color: 'var(--red)' }}
            >
              <LogOut size={19} style={{ flexShrink: 0 }} />
              {!collapsed && <span>Logout</span>}
            </button>
          </div>
        </aside>

        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
