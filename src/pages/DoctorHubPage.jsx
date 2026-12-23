import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import StudioShell from '../components/StudioShell';
import PosterFieldsOverlay from '../components/PosterFieldsOverlay';
import demoDoctorPhoto from '../assets/demo-doctor.jpg';
import { apiRequest } from '../lib/apiClient';
import { upcomingHealthDays } from '../lib/healthDays';
import styles from './DoctorHubPage.module.css';

const SLIDE_MS = 6000;
// Sample doctor shown on the banner posters only; never saved anywhere.
const DEMO_DOCTOR = {
  name: 'Dr. Arjun Mehta',
  clinicName: 'City Care Clinic',
  doctorDegree: 'MBBS, MD',
  contactnumber: '9000000000',
  logo: demoDoctorPhoto,
};
const DESKTOP_QUERY = '(min-width: 768px)';

function greeting(date) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function useMediaQuery(query) {
  const get = () => typeof window !== 'undefined' && window.matchMedia(query).matches;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/** Health days strip: 3 at a time on desktop, 1 on phones; moves on by itself every 6 s. */
function HealthDaysCarousel({ days }) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const perView = isDesktop ? 3 : 1;
  const pages = Math.max(1, Math.ceil(days.length / perView));
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef(null);

  // Keep the page in range when switching between phone and desktop.
  useEffect(() => {
    setPage((p) => Math.min(p, pages - 1));
  }, [pages]);

  const go = useCallback((dir) => setPage((p) => (p + dir + pages) % pages), [pages]);

  useEffect(() => {
    if (paused || reduceMotion || pages < 2) return undefined;
    const id = window.setInterval(() => go(1), SLIDE_MS);
    return () => window.clearInterval(id);
  }, [paused, reduceMotion, pages, go, page]);

  const onTouchStart = (e) => {
    touchX.current = e.touches[0].clientX;
    setPaused(true);
  };
  const onTouchEnd = (e) => {
    if (touchX.current != null) {
      const dx = e.changedTouches[0].clientX - touchX.current;
      if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    }
    touchX.current = null;
    setPaused(false);
  };

  const first = page * perView;

  return (
    <section
      className={styles.days}
      aria-roledescription="carousel"
      aria-label="Upcoming health days"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className={styles.daysLabel}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
        Upcoming health days
      </div>
      <div className={styles.daysViewport} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div
          className={styles.daysTrack}
          style={{ '--per-view': perView, transform: `translateX(calc(${-page} * (100% + var(--days-gap))))` }}
          aria-live={paused ? 'polite' : 'off'}
        >
          {days.map((d, i) => {
            const visible = i >= first && i < first + perView;
            return (
              <div
                key={d.name}
                className={styles.day}
                aria-hidden={!visible}
                title={`${d.name} · ${d.label}`}
              >
                <i className={styles[`tone${d.tone[0].toUpperCase()}${d.tone.slice(1)}`]} aria-hidden="true">{d.icon}</i>
                <span className={styles.dayName}>{d.name}</span>
                <small>· {d.label}</small>
              </div>
            );
          })}
        </div>
      </div>
      <div className={styles.daysNav}>
        <button type="button" aria-label="Previous health days" onClick={() => go(-1)}>‹</button>
        <button type="button" aria-label="Next health days" onClick={() => go(1)}>›</button>
      </div>
    </section>
  );
}

export default function DoctorHubPage({
  user,
  onLogout,
  onAddNew,
  onAccessExisting,
  onBrandClick,
}) {
  const now = useMemo(() => new Date(), []);
  const healthDays = useMemo(() => upcomingHealthDays(12, now), [now]);
  const [heroPosters, setHeroPosters] = useState([]);

  // Show three of the published master posters in the banner.
  useEffect(() => {
    let alive = true;
    apiRequest('/posters')
      .then((res) => {
        if (!alive) return;
        setHeroPosters((res?.posters || []).filter((p) => p.posterlink).slice(0, 3));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const hello = `${greeting(now)}${user?.empid ? `, ${user.empid}` : ''}`;

  return (
    <StudioShell user={user} onLogout={onLogout} onBrandClick={onBrandClick}>
      <section className={styles.hero}>
        <div className={styles.heroText}>
          <div className={styles.kicker}>{hello}</div>
          <h1 className={styles.title}>Health posters for your doctors</h1>
          <p className={styles.subtitle}>Add a doctor once, then create and download their posters any time.</p>
        </div>

        {heroPosters.length > 0 && (
          <div className={`${styles.fan} ${styles[`fan${heroPosters.length}`]}`} aria-hidden="true">
            {heroPosters.map((poster) => (
              <div key={poster._id} className={styles.fanPoster}>
                <img src={poster.posterlink} alt="" draggable="false" />
                <div className={styles.fanFields}>
                  <PosterFieldsOverlay fields={poster.fields} values={DEMO_DOCTOR} />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className={styles.heroActions}>
          <button type="button" className={`${styles.cta} ${styles.ctaLight}`} onClick={onAddNew}>
            <span className={styles.ctaPlus} aria-hidden="true">+</span>
            Register doctor
          </button>
          <button type="button" className={`${styles.cta} ${styles.ctaGlass}`} onClick={onAccessExisting}>
            Existing doctors <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      <HealthDaysCarousel days={healthDays} />
    </StudioShell>
  );
}
