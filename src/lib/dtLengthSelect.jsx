import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import BottomSheetSelect from '../components/BottomSheetSelect';

function LengthPicker({ table, sizes }) {
  const [len, setLen] = useState(() => table.page.len());
  return (
    <BottomSheetSelect
      variant="pill"
      ariaLabel="Rows per page"
      value={len}
      options={sizes.map((n) => ({ value: n, label: String(n) }))}
      onChange={(e) => {
        const next = Number(e.target.value);
        setLen(next);
        table.page.len(next).draw();
      }}
    />
  );
}

/**
 * Swaps the DataTables "Show N" native <select> for our custom dropdown.
 * The native select stays in the DOM (hidden) so DataTables keeps working,
 * and the dropdown is unmounted when the table is destroyed.
 */
export function mountCustomLengthMenu(table) {
  const container = table?.table?.().container?.();
  const select = container?.querySelector('.dt-length select');
  if (!select) return;

  const sizes = Array.from(select.options)
    .map((o) => Number(o.value))
    .filter((n) => Number.isFinite(n));

  const host = document.createElement('span');
  host.className = 'dt-length-custom';
  select.style.display = 'none';
  select.after(host);

  const root = createRoot(host);
  root.render(<LengthPicker table={table} sizes={sizes} />);

  // Tables are destroyed from React effect cleanups; unmount on the next tick
  // so we never unmount a root while React is mid-commit.
  table.on('destroy', () => {
    setTimeout(() => root.unmount(), 0);
  });
}
