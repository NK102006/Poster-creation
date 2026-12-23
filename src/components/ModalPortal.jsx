import { createPortal } from 'react-dom';

/**
 * Renders a popup straight into <body>, so it is centred on the screen.
 * Inside the page, any parent with a transform, filter or backdrop-filter
 * would become the box a `position: fixed` overlay is placed in.
 */
export default function ModalPortal({ children }) {
  if (typeof document === 'undefined') return children;
  return createPortal(children, document.body);
}
