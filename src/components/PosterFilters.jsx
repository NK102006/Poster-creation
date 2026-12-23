import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/apiClient';
import BottomSheetSelect from './BottomSheetSelect';
import styles from './PosterCarousel.module.css';

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Poster categories from the server; skipped when `enabled` is false. */
export function usePosterCategories(enabled = true) {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    apiRequest('/categories')
      .then((res) => {
        if (!cancelled && res.categories) setCategories(res.categories);
      })
      .catch((err) => console.error('Error fetching categories:', err));
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return categories;
}

/** "All Categories" plus one pill per category. `value` is 'all' or a category name. */
export function CategoryPills({ categories, value, onChange, className = '' }) {
  const current = String(value || 'all').toLowerCase();
  return (
    <div className={`${styles.categoryRow} ${className}`}>
      <button
        type="button"
        className={`${styles.categoryBtn} ${current === 'all' ? styles.categoryBtnActive : ''}`}
        onClick={() => onChange('all')}
      >
        All Categories
      </button>
      {categories.map((cat) => (
        <button
          key={cat._id || cat.name}
          type="button"
          className={`${styles.categoryBtn} ${current === cat.name.toLowerCase() ? styles.categoryBtnActive : ''}`}
          onClick={() => onChange(cat.name)}
        >
          {cat.name}
        </button>
      ))}
    </div>
  );
}

/** Month filter; '' means every month. */
export function MonthSelect({ value, onChange, className = '' }) {
  return (
    <BottomSheetSelect
      className={`${styles.compactDropdown} ${className}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      options={[{ value: '', label: 'Select Month' }, ...MONTHS.map((m) => ({ value: m, label: m }))]}
      placeholder="Select Month"
    />
  );
}
