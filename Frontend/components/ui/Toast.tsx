import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';
import { ToastContextType, ToastMessage, ToastType } from '../../types';
import { TRANSITION_CLASS } from '../../constants';

const ToastContext = createContext<ToastContextType | null>(null);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const addToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);

    // Auto remove after 4 seconds
    setTimeout(() => {
      removeToast(id);
    }, 4000);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}

      {/* Toast Container */}
      <div className="fixed top-4 right-4 z-[99999] flex flex-col gap-3 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto relative min-w-[300px] max-w-sm rounded-lg shadow-2xl border border-white/10 p-4 flex items-start gap-3 transform transition-all duration-500 animate-in slide-in-from-right fade-in ${toast.type === 'success' ? 'bg-spotGreen/10 border-spotGreen/20' :
              toast.type === 'error' ? 'bg-red-500/10 border-red-500/20' :
                'bg-spotGray border-white/10'
              } backdrop-blur-xl`}
          >
            <div className="mt-0.5">
              {toast.type === 'success' && <CheckCircle size={18} className="text-spotGreen" />}
              {toast.type === 'error' && <AlertCircle size={18} className="text-red-500" />}
              {toast.type === 'info' && <Info size={18} className="text-blue-400" />}
            </div>

            <div className="flex-1">
              <h4 className={`text-sm font-semibold ${toast.type === 'success' ? 'text-spotGreen' :
                toast.type === 'error' ? 'text-red-500' : 'text-white'
                }`}>
                {toast.type === 'success' ? 'Sucesso' : toast.type === 'error' ? 'Erro' : 'Info'}
              </h4>
              <p className="text-sm text-gray-300 mt-0.5 leading-tight">{toast.message}</p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                removeToast(toast.id);
              }}
              className="relative z-50 text-gray-500 hover:text-white transition-colors cursor-pointer p-1 rounded hover:bg-white/10"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};