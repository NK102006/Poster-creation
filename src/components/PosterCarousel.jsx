import { canvasRatioFor, posterImageUrl } from '../lib/posterFields';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mapThemeToRiskFactor, themePageStyle } from '../lib/posterExport';
import { apiRequest } from '../lib/apiClient';
import RiskFactorPoster from './RiskFactorPoster';
import PosterFooterOverlay from './PosterFooterOverlay';
import PosterFieldsOverlay from './PosterFieldsOverlay';
import { fitPosterScale } from '../lib/posterFooterLayout';
import styles from './PosterCarousel.module.css';

function posterLabel(poster) {
  return poster.label || 'Poster';
}

function posterSendLabel(index) {
  return `Day ${index + 1}`;
}

function ScaledRiskFactorPoster({
  isCaptureTarget,
  theme,
  doctorFields,
}) {
  const hostRef = useRef(null);
  const [scale, setScale] = useState(0.35);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const measure = () => {
      const { width, height } = host.getBoundingClientRect();
      if (width < 1 || height < 1) return;
      setScale(fitPosterScale(width, height));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  const riskTheme = mapThemeToRiskFactor(theme?.id);

  return (
    <div ref={hostRef} className={styles.componentFit}>
      <div
        className={styles.componentScaler}
        style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        <RiskFactorPoster
          logo={doctorFields.logo}
          doctorName={doctorFields.doctorName}
          doctorDegree={doctorFields.doctorDegree}
          clinicName={doctorFields.clinicName}
          phone={doctorFields.phone}
          theme={riskTheme}
          id={isCaptureTarget ? 'risk-factor-poster' : undefined}
        />
      </div>
    </div>
  );
}

export function PosterPage({
  poster,
  label,
  pageStyle,
  isCaptureTarget,
  theme,
  doctorFields,
}) {
  const [squareImage, setSquareImage] = useState(''); // the image known to be square, if any

  if (poster.template === 'risk-factor') {
    return (
      <div
        className={`${styles.blankPage} ${styles.componentPage}`}
        style={pageStyle}
        id={isCaptureTarget ? 'doctor-poster-capture' : undefined}
      >
        <ScaledRiskFactorPoster
          isCaptureTarget={isCaptureTarget}
          theme={theme}
          doctorFields={doctorFields}
        />
      </div>
    );
  }

  if (poster.kind === 'video') {
    return (
      <div
        className={`${styles.blankPage} ${styles.componentPage}`}
        style={{ ...pageStyle, background: '#000' }}
        id={isCaptureTarget ? 'doctor-poster-capture' : undefined}
      >
        <video
          src={posterImageUrl(poster.videoUrl)}
          autoPlay
          loop
          muted
          playsInline
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <span className={styles.blankLabel} style={{ position: 'absolute', bottom: 10, right: 10, color: 'rgba(255,255,255,0.7)' }}>{label}</span>
      </div>
    );
  }

  const rawImage = poster.image || poster.src || poster.imageUrl;
  if (rawImage) {
    const imageSrc = posterImageUrl(rawImage);
    const isSquare = squareImage === imageSrc;
    return (
      <div
        className={`${styles.blankPage} ${styles.componentPage}`}
        style={{ ...pageStyle, position: 'relative', overflow: 'hidden', ...(isSquare ? { aspectRatio: '1 / 1' } : null) }}
        data-square={isSquare ? '' : undefined}
        id={isCaptureTarget ? 'doctor-poster-capture' : undefined}
      >
        <img
          src={imageSrc}
          alt={label}
          onLoad={(e) => setSquareImage(canvasRatioFor(e.currentTarget) === 1 ? imageSrc : '')}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          crossOrigin="anonymous"
        />
        {poster.fields?.length > 0 ? (
          <PosterFieldsOverlay fields={poster.fields} values={doctorFields?.values || {}} />
        ) : (
          <PosterFooterOverlay
            logo={doctorFields?.logo}
            doctorName={doctorFields?.doctorName}
            doctorDegree={doctorFields?.doctorDegree}
            clinicName={doctorFields?.clinicName}
            phone={doctorFields?.phone}
          />
        )}
      </div>
    );
  }

  return (
    <div
      className={styles.blankPage}
      style={pageStyle}
      id={isCaptureTarget ? 'doctor-poster-capture' : undefined}
    >
      <span className={styles.blankSheen} aria-hidden="true" />
      <span className={styles.blankLabel}>{label}</span>
    </div>
  );
}

function ScrollView({
  slides,
  safeIndex,
  goTo,
  pageStyle,
  theme,
  doctorFields,
}) {
  const viewportRef = useRef(null);
  const [stageWidth, setStageWidth] = useState(0);
  const [slideWidth, setSlideWidth] = useState(280);
  const animLock = useRef(false);
  const indexRef = useRef(safeIndex);
  indexRef.current = safeIndex;
  const gap = 20;

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;
    const measure = () => {
      const width = viewport.clientWidth;
      setStageWidth(width);
      setSlideWidth(Math.min(300, Math.max(210, width * 0.4)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  const lockedGoTo = useCallback(
    (index) => {
      const next = Math.max(0, Math.min(slides.length - 1, index));
      if (next === indexRef.current || animLock.current) return;
      animLock.current = true;
      goTo(next);
      window.setTimeout(() => {
        animLock.current = false;
      }, 520);
    },
    [goTo, slides.length]
  );

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        lockedGoTo(indexRef.current - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        lockedGoTo(indexRef.current + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lockedGoTo]);

  const trackOffset =
    stageWidth > 0
      ? stageWidth / 2 - slideWidth / 2 - safeIndex * (slideWidth + gap)
      : 0;

  const active = slides[safeIndex];
  const sendLabel = active
    ? posterSendLabel(safeIndex)
    : '';

  return (
    <>
      <p className={styles.keyHint}>Use ← → keys or arrows to slide</p>

      <div
        className={styles.scrollStage}
        style={{
          '--slide-w': `${slideWidth}px`,
          '--slide-gap': `${gap}px`,
          '--carousel-accent': theme?.accentColor || '#4a9fd4',
        }}
      >
        <button
          type="button"
          className={`${styles.arrow} ${styles.arrowLeft}`}
          onClick={() => lockedGoTo(safeIndex - 1)}
          disabled={safeIndex <= 0}
          aria-label="Previous poster"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M15 5L8 12l7 7"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <div className={styles.scrollViewport} ref={viewportRef}>
          <div className={styles.fadeLeft} aria-hidden="true" />
          <div className={styles.fadeRight} aria-hidden="true" />
          <div
            className={styles.scrollTrack}
            style={{ transform: `translate3d(${trackOffset}px, 0, 0)` }}
          >
            {slides.map((poster, index) => {
              const distance = Math.abs(index - safeIndex);
              const sideClass =
                distance === 0
                  ? styles.slideActive
                  : distance === 1
                    ? styles.slideNear
                    : styles.slideFar;
              const label = posterLabel(poster);

              return (
                <button
                  key={poster.id}
                  type="button"
                  className={`${styles.scrollSlide} ${sideClass}`}
                  onClick={(e) => {
                    lockedGoTo(index);
                    if (onPosterClick) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      onPosterClick(poster, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
                    }
                  }}
                  aria-label={label}
                  aria-current={distance === 0 ? 'true' : undefined}
                >
                  <PosterPage
                    poster={poster}
                    label={label}
                    pageStyle={pageStyle}
                    isCaptureTarget={distance === 0}
                    theme={theme}
                    doctorFields={doctorFields}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          className={`${styles.arrow} ${styles.arrowRight}`}
          onClick={() => lockedGoTo(safeIndex + 1)}
          disabled={safeIndex >= slides.length - 1}
          aria-label="Next poster"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M9 5l7 7-7 7"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className={styles.scrollSendBar}>
        <span className={styles.scrollSendLabel}>Send to doctor</span>
        <strong className={styles.scrollSendValue}>{sendLabel}</strong>
      </div>

      <div className={styles.dots} role="tablist" aria-label="Poster pages">
        {slides.map((poster, index) => (
          <button
            key={poster.id}
            type="button"
            role="tab"
            aria-selected={index === safeIndex}
            className={`${styles.dot} ${index === safeIndex ? styles.dotActive : ''}`}
            onClick={() => lockedGoTo(index)}
            aria-label={`Go to ${posterLabel(poster)}`}
          />
        ))}
      </div>
    </>
  );
}

export default function PosterCarousel({
  activeIndex = 0,
  onIndexChange,
  theme,
  variant = 'grid',
  onPosterClick,
  onSlidesChange,
  selectedIds = [],
  onSelectedIdsChange,
  selectionEnabled = false,
  // Category ('all' or a name) and month ('' = every month), chosen in the side panel.
  filter = 'all',
  month: selectedMonth = '',
  doctorFields = {
    clinicName: '',
    doctorName: '',
    doctorDegree: '',
    phone: '',
    logo: null,
  },
}) {
  const [masterPosters, setMasterPosters] = useState([]);

  useEffect(() => {
    const fetchMasterPosters = async () => {
      try {
        const query = selectedMonth ? `?month=${selectedMonth}` : '';
        const res = await apiRequest(`/posters${query}`);
        if (res.posters) {
          setMasterPosters(res.posters.map((p, idx) => ({
            id: p._id,
            kind: 'master',
            image: p.posterlink,
            category: p.category,
            month: p.month,
            color: p.color,
            fields: p.fields || [],
            label: `Poster-${idx + 1}`
          })));
        }
      } catch (err) {
        console.error('Error fetching master posters:', err);
      }
    };
    fetchMasterPosters();
  }, [selectedMonth]);

  const slides = useMemo(() => {
    let combined = [...masterPosters];

    if (filter && filter !== 'all') {
      const target = filter.toLowerCase().trim();
      combined = combined.filter((p) => {
        if (!p.category) return false;
        const pCat = p.category.toLowerCase().trim();
        return (
          pCat === target ||
          (target === 'festivals' && pCat.includes('festival')) ||
          (target === 'festival' && pCat.includes('festival')) ||
          (target === 'videos' && pCat.includes('video')) ||
          (target === 'video' && pCat.includes('video')) ||
          (target === 'education' && (pCat.includes('education') || pCat.includes('gk')))
        );
      });
    }

    if (theme) {
      const themeStr = `${theme.id} ${theme.name}`.toLowerCase();
      combined = combined.filter((p) => {
        if (!p.color || p.color.trim() === '') return true; // Show for all if no color
        const c = p.color.toLowerCase().trim();
        return themeStr.includes(c) || c.includes(themeStr);
      });
    }

    return combined;
  }, [filter, masterPosters, theme]);

  useEffect(() => {
    if (onSlidesChange) {
      onSlidesChange(slides);
    }
  }, [slides, onSlidesChange]);

  const safeIndex = Math.max(0, Math.min(activeIndex, Math.max(slides.length - 1, 0)));
  const pageStyle = themePageStyle(theme);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const canSelect = selectionEnabled && typeof onSelectedIdsChange === 'function';

  const toggleSelected = (posterId) => {
    if (!canSelect) return;
    if (selectedSet.has(posterId)) {
      onSelectedIdsChange(selectedIds.filter((id) => id !== posterId));
      return;
    }
    onSelectedIdsChange([...selectedIds, posterId]);
  };

  const goTo = useCallback(
    (index) => {
      onIndexChange?.(index);
    },
    [onIndexChange]
  );

  return (
    <div className={styles.carousel}>
      {slides.length === 0 ? (
        <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--color-text-muted)', background: 'linear-gradient(180deg, #f4f9fc 0%, var(--color-surface) 100%)', borderRadius: 16, border: '1px solid rgba(31, 111, 159, 0.14)' }}>
          No previews available in this category yet.
        </div>
      ) : variant === 'scroll' ? (
        <ScrollView
          slides={slides}
          safeIndex={safeIndex}
          goTo={goTo}
          pageStyle={pageStyle}
          theme={theme}
          doctorFields={doctorFields}
        />
      ) : (
        <div className={styles.posterGridBox}>
          {slides.map((poster, index) => {
            const label = posterLabel(poster);
            const sendLabel = posterSendLabel(index);
            const isActive = index === safeIndex;
            const isSelected = selectedSet.has(poster.id);

            return (
              <div
                key={poster.id}
                className={`${styles.gridCard} ${isActive ? styles.gridCardActive : ''} ${isSelected ? styles.gridCardSelected : ''}`}
              >
                {canSelect ? (
                  <label className={styles.selectCheck}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelected(poster.id)}
                      aria-label={`Select ${label}`}
                    />
                  </label>
                ) : null}
                <button
                  type="button"
                  className={styles.gridCardHit}
                  onClick={(e) => {
                    goTo(index);
                    if (onPosterClick) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      onPosterClick(poster, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
                    }
                  }}
                  aria-label={label}
                  aria-current={isActive ? 'true' : undefined}
                >
                  <PosterPage
                    poster={poster}
                    label={label}
                    pageStyle={pageStyle}
                    isCaptureTarget={isActive}
                    theme={theme}
                    doctorFields={doctorFields}
                  />
                  <p className={styles.sendDate}>
                    Send <strong>{sendLabel}</strong>
                  </p>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
