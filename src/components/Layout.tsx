import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

interface LayoutProps {
  warning: string | null;
  onDismissWarning: () => void;
  hasActiveSession: boolean;
  children: ReactNode;
}

export function Layout({
  warning,
  onDismissWarning,
  hasActiveSession,
  children,
}: LayoutProps) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <NavLink to="/" className="brand">
            جعبه لایتنر
          </NavLink>
          <nav className="nav-links" aria-label="منوی اصلی">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              مجموعه‌ها
            </NavLink>
            <NavLink
              to="/study"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              جلسه مطالعه {hasActiveSession ? '•' : ''}
            </NavLink>
            <NavLink
              to="/all-cards"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              همه کارت‌ها
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              تنظیمات
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="main-content">
        {warning && (
          <div className="banner banner-warning" role="alert">
            <span>{warning}</span>
            <button type="button" className="btn" onClick={onDismissWarning}>
              متوجه شدم
            </button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
