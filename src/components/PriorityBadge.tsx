import React from 'react';
import type { PriorityShape, StrategicPriority } from '../types/mia';

interface ShapeProps {
  shape: PriorityShape;
  className?: string;
}

export const PriorityShapeGraphic: React.FC<ShapeProps> = ({ shape, className = 'w-6 h-6' }) => {
  switch (shape) {
    case 'circle':
    case 'dots':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
        </svg>
      );
    case 'triangle':
    case 'triangles':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <polygon points="12,3 22,20 2,20" />
        </svg>
      );
    case 'semicircle':
    case 'semicircles':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M2 8 H22 A10 10 0 0 1 2 8 Z" />
        </svg>
      );
    case 'square':
    case 'squares':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2" />
        </svg>
      );
  }
};

interface PriorityBadgeProps {
  priority: StrategicPriority;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({ priority }) => {
  return (
    <span
      style={{ backgroundColor: priority.color }}
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-blanco-puro font-label text-label-sm shrink-0"
    >
      <PriorityShapeGraphic shape={priority.shape} className="w-3 h-3 opacity-95" />
      <span>{priority.name}</span>
    </span>
  );
};

export const PriorityIcons: React.FC<{ priorities: StrategicPriority[] }> = ({ priorities }) => {
  if (priorities.length === 0) return null;
  return (
    <span className="inline-flex items-center gap-1 shrink-0 mr-1.5 align-middle">
      {priorities.map((p) => (
        <span
          key={p.id}
          title={p.name}
          aria-label={p.name}
          style={{ color: p.color }}
          className="inline-flex items-center"
        >
          <PriorityShapeGraphic shape={p.shape} className="w-3.5 h-3.5" />
        </span>
      ))}
    </span>
  );
};
