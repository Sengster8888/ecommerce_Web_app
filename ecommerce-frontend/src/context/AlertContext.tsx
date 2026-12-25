import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { SuccessAlertModal } from '../components/common/SuccessAlertModal';

interface ShowSuccessOptions {
  title: string;
  message: string;
  buttonLabel?: string;
  autoCloseMs?: number;
  onClose?: () => void;
}

interface AlertContextValue {
  showSuccessAlert: (options: ShowSuccessOptions) => void;
  closeAlert: () => void;
}

const AlertContext = createContext<AlertContextValue | undefined>(undefined);

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [alertState, setAlertState] = useState<(ShowSuccessOptions & { isOpen: boolean })>({
    isOpen: false,
    title: '',
    message: '',
  });
  const onCloseCallbackRef = useRef<(() => void) | undefined>(undefined);

  const showSuccessAlert = useCallback((options: ShowSuccessOptions) => {
    onCloseCallbackRef.current = options.onClose;
    setAlertState({
      ...options,
      isOpen: true,
    });
  }, []);

  const closeAlert = useCallback(() => {
    setAlertState((prev) => {
      if (!prev.isOpen) return prev;
      return { ...prev, isOpen: false };
    });
    const cb = onCloseCallbackRef.current;
    onCloseCallbackRef.current = undefined;
    cb?.();
  }, []);

  return (
    <AlertContext.Provider value={{ showSuccessAlert, closeAlert }}>
      {children}
      <SuccessAlertModal
        isOpen={alertState.isOpen}
        title={alertState.title}
        message={alertState.message}
        buttonLabel={alertState.buttonLabel}
        autoCloseMs={alertState.autoCloseMs}
        onClose={closeAlert}
      />
    </AlertContext.Provider>
  );
};

export const useAlert = (): AlertContextValue => {
  const ctx = useContext(AlertContext);
  if (!ctx) {
    throw new Error('useAlert must be used within an AlertProvider');
  }
  return ctx;
};
