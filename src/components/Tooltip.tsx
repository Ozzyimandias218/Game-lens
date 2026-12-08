import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

interface TooltipContextValue {
  isWarm: () => boolean;
  notifyOpen: () => void;
  notifyClose: () => void;
}

const TooltipContext = createContext<TooltipContextValue>({
  isWarm: () => false,
  notifyOpen: () => {},
  notifyClose: () => {},
});

export function TooltipGroup({ children }: { children: React.ReactNode }) {
  const warmUntilRef = useRef<number>(0);

  const isWarm = useCallback(() => Date.now() < warmUntilRef.current, []);

  const notifyOpen = useCallback(() => {
    warmUntilRef.current = Date.now() + 60_000;
  }, []);

  const notifyClose = useCallback(() => {
    warmUntilRef.current = Date.now() + 450;
  }, []);

  return (
    <TooltipContext.Provider value={{ isWarm, notifyOpen, notifyClose }}>
      {children}
    </TooltipContext.Provider>
  );
}

interface TooltipProps {
  label: string;
  children: React.ReactNode;
  placement?: 'top' | 'bottom';
}

export function Tooltip({ label, children, placement = 'top' }: TooltipProps) {
  const { isWarm, notifyOpen, notifyClose } = useContext(TooltipContext);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearPending = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleEnter = () => {
    clearPending();
    if (isWarm()) {
      notifyOpen();
      setVisible(true);
    } else {
      timerRef.current = window.setTimeout(() => {
        notifyOpen();
        setVisible(true);
      }, 450);
    }
  };

  const handleLeave = () => {
    clearPending();
    if (visible) {
      notifyClose();
    }
    setVisible(false);
  };

  const posClass =
    placement === 'bottom'
      ? 'top-full left-1/2 -translate-x-1/2 mt-2'
      : 'bottom-full left-1/2 -translate-x-1/2 mb-2';

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={handleEnter}
      onBlur={handleLeave}
    >
      {children}
      {visible && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-md border border-slate-200 bg-slate-900 px-2.5 py-1 text-xs font-medium text-white shadow-md dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900 animate-enter-scale ${posClass}`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
