import { AlertOctagon, AlertTriangle, CheckCircle2, Eye } from 'lucide-react';
import type { RiskLevel } from '../shared/types';

interface RiskStatusTextProps {
  level: RiskLevel;
  className?: string;
}

export function RiskStatusText({ level, className = '' }: RiskStatusTextProps) {
  switch (level) {
    case 'Critical':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap ${className}`}>
          <AlertOctagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Critical</span>
        </span>
      );
    case 'Warning':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap ${className}`}>
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Warning</span>
        </span>
      );
    case 'Watch':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap ${className}`}>
          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Watch</span>
        </span>
      );
    default:
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap ${className}`}>
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Nominal</span>
        </span>
      );
  }
}

export function getRiskMarkerHex(level: RiskLevel): string {
  switch (level) {
    case 'Critical':
      return '#dc2626';
    case 'Warning':
      return '#d97706';
    case 'Watch':
      return '#2563eb';
    default:
      return '#16a34a';
  }
}
