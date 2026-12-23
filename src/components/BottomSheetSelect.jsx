import React, { useState, useEffect, useRef } from 'react';
import styles from './BottomSheetSelect.module.css';

export default function BottomSheetSelect({ 
  value, 
  onChange, 
  options = [], 
  placeholder = 'Please Select...',
  className = '',
  disabled = false,
  name,
  id,
  // Small caption shown inside the trigger (compact filters).
  label,
  // 'default' form field, 'compact' chip (phone poster filters) or 'pill' (table page size).
  variant = 'default',
  // Which edge the open menu lines up with ('left' | 'right').
  align = 'left',
  ariaLabel,
}) {
  const [isOpen, setIsOpen] = useState(false);
  // Menu placement worked out on open so it stays on screen (and above the phone tab bar).
  const [menuPlace, setMenuPlace] = useState({ up: false, maxHeight: 280 });
  const containerRef = useRef(null);

  const selectedOption = options.find(opt => opt.value === value) || options.find(opt => opt.value === Number(value));
  const displayValue = selectedOption ? (variant === 'compact' && selectedOption.short) || selectedOption.label : '';

  const placeMenu = () => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tabbar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tabbar-h')) || 0;
    const below = window.innerHeight - rect.bottom - tabbar - 12;
    const above = rect.top - 12;
    const up = below < 180 && above > below;
    setMenuPlace({ up, maxHeight: Math.max(140, Math.min(280, up ? above : below)) });
  };

  const openMenu = () => {
    placeMenu();
    setIsOpen(true);
  };

  const handleToggle = () => {
    if (disabled) return;
    if (isOpen) setIsOpen(false);
    else openMenu();
  };

  const handleSelect = (optionValue) => {
    if (onChange) {
      onChange({ target: { value: optionValue, name } });
    }
    setIsOpen(false);
  };

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Close on escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleTriggerKey = (e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!disabled && !isOpen) openMenu();
    }
  };

  return (
    <div
      className={`${styles.container} ${variant !== 'default' ? styles[variant] || '' : ''} ${align === 'right' ? styles.alignRight : ''} ${className}`}
      ref={containerRef}
      id={id}
    >
      {/* Mock Input Field */}
      <div 
        className={`${styles.mockInput} ${disabled ? styles.disabled : ''} ${isOpen ? styles.active : ''}`}
        onClick={handleToggle}
        onKeyDown={handleTriggerKey}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || label}
      >
        {label ? <small className={styles.caption}>{label}</small> : null}
        <span className={`${styles.valueRow} ${displayValue ? styles.value : styles.placeholder}`}>
          {selectedOption?.colorDot && (
            <span className={styles.dot} style={{ background: selectedOption.colorDot }} />
          )}
          <span className={styles.valueText}>{displayValue || placeholder}</span>
        </span>
        <svg className={`${styles.chevron} ${isOpen ? styles.rotated : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {/* Select Native fallback for standard form submission if needed */}
      <select 
        name={name} 
        value={value} 
        onChange={() => {}} 
        style={{ display: 'none' }}
        disabled={disabled}
      >
        {options.map((opt, i) => (
          <option key={i} value={opt.value}>{opt.label}</option>
        ))}
      </select>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className={`${styles.dropdownMenu} ${menuPlace.up ? styles.menuUp : ''}`}
          style={{ maxHeight: menuPlace.maxHeight }}
          role="listbox"
        >
          {options.length === 0 ? (
            <div className={styles.noOptions}>No options available</div>
          ) : (
            options.map((opt, index) => (
              <div 
                key={index} 
                role="option"
                aria-selected={String(opt.value) === String(value)}
                className={`${styles.option} ${String(opt.value) === String(value) ? styles.selected : ''}`}
                onClick={() => handleSelect(opt.value)}
              >
                {opt.colorDot && <span className={styles.dot} style={{ background: opt.colorDot }} />}
                {opt.label}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
