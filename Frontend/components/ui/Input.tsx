import React from 'react';
import { TRANSITION_CLASS } from '../../constants';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, error, className = '', ...props }) => {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label className="text-sm font-medium text-white ml-1">{label}</label>}
      <input
        className={`bg-spotGray border-transparent focus:border-spotGreen focus:ring-0 text-white rounded-md px-4 py-3 outline-none ring-1 ring-transparent focus:bg-spotDark ${TRANSITION_CLASS} placeholder-gray-500 ${className} ${error ? 'ring-red-500' : ''}`}
        {...props}
      />
      {error && <span className="text-xs text-red-500 ml-1">{error}</span>}
    </div>
  );
};