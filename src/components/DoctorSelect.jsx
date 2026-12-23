import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/apiClient';
import styles from './DoctorSelect.module.css';

const PAGE_SIZE = 20;
const AVATAR_TONES = [styles.toneRed, styles.toneMint, styles.toneViolet, styles.toneBlue];

function initials(name = '') {
  const parts = name.replace(/^dr\.?\s+/i, '').trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || '') || 'Dr';
}

function Avatar({ doc, index = 0 }) {
  if (doc?.logo) return <img className={styles.avatar} src={doc.logo} alt="" />;
  return (
    <span className={`${styles.avatar} ${AVATAR_TONES[index % AVATAR_TONES.length]}`}>
      {initials(doc?.name)}
    </span>
  );
}

/** Searchable dropdown of the user's doctors. */
export default function DoctorSelect({ value = null, onChange, autoOpen = false, variant = 'default' }) {
  const [open, setOpen] = useState(autoOpen);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const rootRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(query.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (debounced) params.set('q', debounced);
    setLoading(true);
    setError('');
    apiRequest(`/doctors?${params}`, { signal: controller.signal })
      .then((res) => {
        const list = res?.doctors || [];
        setDoctors((prev) => (page === 1 ? list : [...prev, ...list]));
        setTotalPages(res?.totalPages || 0);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setError(err?.message || 'Could not load doctors.');
        setLoading(false);
      });
    return () => controller.abort();
  }, [open, page, debounced]);

  // Focus the search box when opening; close on outside click or Escape.
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => searchRef.current?.focus(), 30);
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pick = (doc) => {
    setOpen(false);
    setQuery('');
    if (doc.id !== value?.id) onChange?.(doc);
  };

  const hasMore = page < totalPages;

  return (
    <div className={`${styles.root} ${styles[variant] || ''}`} ref={rootRef}>
      <button
        type="button"
        className={`${styles.trigger} ${open ? styles.triggerOpen : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {value ? (
          <>
            <Avatar doc={value} />
            <span className={styles.body}>
              <b>{value.name}</b>
              <small>
                {[value.doctorDegree, value.clinicName].filter(Boolean).join(' · ') || 'Doctor'}
              </small>
            </span>
          </>
        ) : (
          <span className={styles.placeholder}>Select a doctor</span>
        )}
        <svg className={styles.chevron} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>

      {open && (
        <div className={styles.panel}>
          <label className={styles.search}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input
              ref={searchRef}
              type="search"
              placeholder="Search by name, clinic or number"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>

          <div className={styles.list} role="listbox">
            {doctors.map((doc, i) => (
              <button
                key={doc.id}
                type="button"
                role="option"
                aria-selected={doc.id === value?.id}
                className={`${styles.row} ${doc.id === value?.id ? styles.rowActive : ''}`}
                onClick={() => pick(doc)}
              >
                <Avatar doc={doc} index={i} />
                <span className={styles.body}>
                  <b>{doc.name}</b>
                  <small>
                    {[doc.doctorDegree, doc.clinicName].filter(Boolean).join(' · ') || 'Doctor'}
                  </small>
                </span>
              </button>
            ))}

            {!loading && !error && doctors.length === 0 && (
              <div className={styles.empty}>
                {debounced ? `No doctors match “${debounced}”.` : 'No doctors yet.'}
              </div>
            )}
            {error && <div className={styles.empty}>{error}</div>}
            {loading && <div className={styles.loading}>Loading…</div>}
            {!loading && hasMore && (
              <button type="button" className={styles.more} onClick={() => setPage((p) => p + 1)}>
                Load more
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
