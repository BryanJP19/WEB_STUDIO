import { useEffect, useRef } from 'react';
import './Modal.css';

/** Diálogo nativo <dialog>: foco atrapado, Esc para cerrar y fondo inerte sin librerías. */
export default function Modal({ open, title, onClose, children, footer, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className={`modal ${wide ? 'modal--wide' : ''}`} onClose={onClose} onCancel={onClose}>
      {open && (
        <>
          <header className="modal__head">
            <h2 className="modal__title">{title}</h2>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onClose} aria-label="Cerrar">✕</button>
          </header>
          <div className="modal__body">{children}</div>
          {footer && <footer className="modal__foot">{footer}</footer>}
        </>
      )}
    </dialog>
  );
}
