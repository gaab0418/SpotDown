import React from 'react';
import { TRANSITION_CLASS } from '../../constants';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hoverEffect?: boolean;
}

export const Card: React.FC<CardProps> = ({ children, className = '', hoverEffect = false }) => {
  return (
    <div 
      className={`bg-spotGray/40 backdrop-blur-sm rounded-xl p-6 border border-white/5 ${TRANSITION_CLASS} ${hoverEffect ? 'hover:bg-spotGray/60 hover:-translate-y-1 hover:shadow-xl' : ''} ${className}`}
    >
      {children}
    </div>
  );
};