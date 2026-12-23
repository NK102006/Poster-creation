import { appPath } from '../lib/appPath';
import { useState } from 'react';
import 'datatables.net-dt/css/dataTables.dataTables.css';
import { apiRequest } from '../lib/apiClient';
import { canAccessPage, clearAuth, readAuth, writeAuth } from '../lib/authSession';
import StaffLogin from './StaffLogin';
import { validatePassword } from '../features/auth/validators';
import UsersDoctorsBoard from './UsersDoctorsBoard';
import styles from './AdminPortal.module.css';
import BrandIcon from '../components/BrandIcon';

export default function AdminPortal() {
  const [auth, setAuth] = useState(() => readAuth('admin'));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginFieldErrors, setLoginFieldErrors] = useState({});
  const [boardContext, setBoardContext] = useState({ backLabel: '', onNavigateBack: null });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isLoggedIn = canAccessPage(auth, 'admin');

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginError('');

    const errors = {};
    if (!username.trim()) errors.username = 'Username is required';
    const loginPasswordError = validatePassword(password);
    if (loginPasswordError) errors.password = loginPasswordError;
    if (Object.keys(errors).length > 0) {
      setLoginFieldErrors(errors);
      return;
    }
    setLoginFieldErrors({});
    try {
      const result = await apiRequest('/admin/login', {
        method: 'POST',
        body: { username, password },
      });
      if (result.success) {
        setAuth(writeAuth(result.auth, 'admin'));
      }
    } catch (err) {
      setLoginError(err.message || 'Login failed');
    }
  };

  const handleLogout = () => {
    clearAuth('admin');
    setAuth(null);
    setUsername('');
    setPassword('');
    setLoginError('');
    setLoginFieldErrors({});
    apiRequest('/logout', { method: 'POST' }).catch(() => {});
  };

  if (!isLoggedIn) {
    return (
      <StaffLogin
        subtitle="Admin"
        error={loginError}
        username={username}
        password={password}
        onUsername={(val) => {
          setUsername(val);
          if (loginFieldErrors.username) setLoginFieldErrors((prev) => ({ ...prev, username: null }));
        }}
        onPassword={(val) => {
          setPassword(val);
          if (loginFieldErrors.password) setLoginFieldErrors((prev) => ({ ...prev, password: null }));
        }}
        onSubmit={handleLogin}
        fieldErrors={loginFieldErrors}
      />
    );
  }

  return (
    <div className={styles.shell}>
      <div 
        className={`${styles.sidebarOverlay} ${sidebarOpen ? styles.open : ''} ${styles.mobileOnly}`} 
        onClick={() => setSidebarOpen(false)}
      />
      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.open : ''}`}>
        <div className={styles.sidebarTop} onClick={() => { window.location.href = appPath('/'); }} style={{ cursor: 'pointer' }}>
          <div className={styles.brandMark}><BrandIcon size={30} /></div>
          <div>
            <div className={styles.brandName}>MediFeed</div>
            <div className={styles.brandSub}>Admin</div>
          </div>
        </div>
        <nav className={styles.nav}>
          <p className={styles.navLabel}>Collections</p>
          <button type="button" className={`${styles.navItem} ${styles.navActive}`} onClick={() => setSidebarOpen(false)}>
            <span className={styles.navIcon}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '18px', height: '18px' }}>
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
            </span>Employees
          </button>
          <div id="topbar-actions-mobile" className={styles.mobileOnly} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px', padding: '0 8px' }} />
        </nav>

        <div className={`${styles.sidebarMobileActions} ${styles.mobileOnly}`}>
          <button type="button" className={styles.sidebarLogout} onClick={handleLogout}>
            Log out
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <button 
            type="button" 
            className={`${styles.hamburgerBtn} ${styles.mobileOnly}`} 
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
          <div id="topbar-left" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {boardContext.backLabel && (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => boardContext.onNavigateBack?.()}
              >
                {boardContext.backLabel}
              </button>
            )}
          </div>
          <div className={styles.topbarRight}>
            <div id="topbar-actions" className={styles.desktopOnly} style={{ gap: '10px' }} />
            <span className={styles.adminBadge}>
              {auth.role === 'superadmin' ? 'Superadmin' : auth.username || 'Admin'}
            </span>
            <button type="button" className={`${styles.logoutBtn} ${styles.desktopOnly}`} onClick={handleLogout}>
              Log out
            </button>
          </div>
        </header>
        <section className={styles.panel}>
          <UsersDoctorsBoard
            showAdminColumn={auth.role === 'superadmin'}
            adminName={auth.username || 'Admin'}
            onContextChange={setBoardContext}
          />
        </section>
      </div>
    </div>
  );
}
