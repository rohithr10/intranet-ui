import {
  CalendarDays,
  ChartNoAxesCombined,
  FileText,
  Globe2,
  GraduationCap,
  LayoutGrid,
  Scale,
  ShieldCheck,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

/**
 * Services store an icon *name*, so an administrator can pick one without a
 * deploy. Only this curated set is resolvable — an unknown name falls back
 * rather than crashing the tile.
 */
const ICONS: Record<string, LucideIcon> = {
  ShieldCheck,
  GraduationCap,
  Scale,
  Globe2,
  ChartNoAxesCombined,
  CalendarDays,
  LayoutGrid,
  FileText,
  Users,
  Wrench,
};

export const ICON_NAMES = Object.keys(ICONS);

export function resolveIcon(name: string | undefined): LucideIcon {
  return (name && ICONS[name]) || LayoutGrid;
}
