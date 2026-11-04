import { useEffect, useRef } from 'react';

/**
 * Componente compartido: ConfirmModal
 * Cuadro de diálogo accesible para confirmar acciones destructivas o masivas.
 * - Soporta cierre con tecla Escape.
 * - Bloquea el scroll del body mientras está abierto.
 * - Evita cierre accidental al arrastrar texto desde adentro hacia el backdrop.
 */
export default function ConfirmModal({ modal, isLoading = false, onClose }) {
  const mouseDownInsideRef = useRef(false);

  useEffect(() => {
    if (!modal) return undefined;
    mouseDownInsideRef.current = false;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isLoading && onClose) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [modal, isLoading, onClose]);

  if (!modal) return null;

  const handleBackdropMouseDown = (e) => {
    mouseDownInsideRef.current = e.target !== e.currentTarget;
  };

  const handleBackdropClick = (e) => {
    if (!isLoading && !mouseDownInsideRef.current && e.target === e.currentTarget && onClose) {
      onClose();
    }
    mouseDownInsideRef.current = false;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start gap-4 mb-4">
            {modal.iconType === 'danger' && (
              <div className="w-11 h-11 rounded-full bg-red-100 flex items-center justify-center text-red-600 shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </div>
            )}
            {modal.iconType === 'warning' && (
              <div className="w-11 h-11 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
            )}
            {modal.iconType === 'success' && (
              <div className="w-11 h-11 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
            )}
            <div>
              <h3 id="confirm-modal-title" className="text-base font-bold text-gray-900 leading-snug">
                {modal.title}
              </h3>
              {modal.subtitle && (
                <p className="text-xs text-gray-500 mt-0.5">{modal.subtitle}</p>
              )}
            </div>
          </div>

          {modal.details && modal.details.length > 0 && (
            <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-700 space-y-1 mb-6 border border-gray-100">
              {modal.details.map((detail, index) => (
                <p key={`${index}-${detail}`}>• {detail}</p>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={modal.action || modal.onConfirm}
              disabled={isLoading}
              className={`px-4 py-2 text-sm font-medium text-white rounded-lg shadow transition flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                modal.confirmClass || 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Procesando...</span>
                </>
              ) : (
                <span>{modal.confirmText || 'Confirmar'}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
