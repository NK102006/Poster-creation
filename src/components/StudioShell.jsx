import { createContext, useContext, useEffect, useState } from 'react';
import styles from './StudioShell.module.css';
import BrandIcon from './BrandIcon';

/** Lets the app supply navbar navigation (e.g. the doctor list) to every page using the shell. */
export const ShellNavContext = createContext(null);

const HomeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  </svg>
);

const ListIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="8" r="4" />
    <path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1" />
    <path d="M16 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.7" />
  </svg>
);

const SignOutIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5M21 12H9" />
  </svg>
);

/** True while the page is being scrolled down; false again when scrolling back up or near the top. */
function useScrollingDown() {
  const [down, setDown] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      if (y < 40) setDown(false);
      else if (y > lastY + 6) setDown(true);
      else if (y < lastY - 6) setDown(false);
      else return; // tiny movement: keep the current state and the old reference point
      lastY = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return down;
}

function userInitial(user) {
  const source = String(user?.empid || user?.username || user?.name || 'E');
  return source.trim().charAt(0).toUpperCase() || 'E';
}

export default function StudioShell({
  user,
  userLabel = 'Employee',
  onLogout,
  children,
  onBrandClick,
  onBack = null,
  backLabel = 'Back',
  headerActions = null,
  subheaderActions = null,
  subheaderExtra = null,
  wide = false,
}) {
  const showSubheader = Boolean(onBack || subheaderActions || subheaderExtra);
  const nav = useContext(ShellNavContext);
  const onHome = nav?.activeView === 'hub';
  const onDoctors = nav?.activeView === 'existing';
  const userText = `${userLabel}${user?.empid ? ` ${user.empid}` : ''}`;
  const compactTabs = useScrollingDown();

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <button type="button" className={styles.brandGroup} onClick={onBrandClick}>
            <span className={styles.logoIcon} aria-hidden="true">
              <BrandIcon className={styles.logoMark} />
            </span>
            <span className={styles.brandName}>MediFeed</span>
          </button>

          <nav className={styles.navLinks} aria-label="Main">
            <button
              type="button"
              className={`${styles.navLink} ${onHome ? styles.navLinkActive : ''}`}
              onClick={onBrandClick}
              aria-current={onHome ? 'page' : undefined}
            >
              Home
            </button>
            {nav?.onDoctorList ? (
              <button
                type="button"
                className={`${styles.navLink} ${onDoctors ? styles.navLinkActive : ''}`}
                onClick={nav.onDoctorList}
                aria-current={onDoctors ? 'page' : undefined}
              >
                Doctor list
              </button>
            ) : null}
          </nav>

          <div className={styles.userNav}>
            {headerActions}
            <span className={styles.userBadge} title={userText}>
              <span className={styles.userAvatar} aria-hidden="true">{userInitial(user)}</span>
              <span className={styles.userText}>{userText}</span>
            </span>
            <button type="button" className={styles.logoutBtn} onClick={onLogout} id="logout-button">
              Sign out
            </button>
          </div>
        </div>
      </header>

      {showSubheader ? (
        <div className={`${styles.subheader} ${wide ? styles.subheaderWide : ''}`}>
          <div className={styles.subheaderLeft}>
            {onBack ? (
              <button type="button" className={styles.headerBack} onClick={onBack}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
                {backLabel}
              </button>
            ) : null}
            {subheaderExtra}
          </div>
          {subheaderActions ? (
            <div className={styles.subheaderRight}>{subheaderActions}</div>
          ) : null}
        </div>
      ) : null}

      <main className={`${styles.main} ${wide ? styles.mainWide : ''}`}>{children}</main>

      {/* Phone navigation: the same actions as the top bar, within thumb reach. */}
      <nav className={`${styles.tabBar} ${compactTabs ? styles.tabBarCompact : ''}`} aria-label="Main">
        <button
          type="button"
          className={`${styles.tab} ${onHome ? styles.tabActive : ''}`}
          onClick={onBrandClick}
          aria-current={onHome ? 'page' : undefined}
        >
          <HomeIcon />
          <span>Home</span>
        </button>
        {nav?.onDoctorList ? (
          <button
            type="button"
            className={`${styles.tab} ${onDoctors ? styles.tabActive : ''}`}
            onClick={nav.onDoctorList}
            aria-current={onDoctors ? 'page' : undefined}
          >
            <ListIcon />
            <span>Doctors</span>
          </button>
        ) : null}
        <button type="button" className={styles.tab} onClick={onLogout}>
          <SignOutIcon />
          <span>Sign out</span>
        </button>
      </nav>
    </div>
  );
}
