import { useState, useCallback, useRef, useEffect } from 'react';

/**
 * Hook compartido para gestionar notificaciones flotantes (Toast)
 * con un único temporizador limpio (evita que un toast viejo cierre prematuramente uno nuevo).
 */
export function useToast(duration = 4500) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const closeToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (message, type = 'success') => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setToast({ message, type });
      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, duration);
    },
    [duration],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { toast, showToast, closeToast };
}

