import {
  Activity,
  Bot,
  Briefcase,
  LayoutDashboard,
  Shield,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { COPY } from './i18n';

export type RouteKey =
  'overview' | 'brands' | 'creators' | 'agents' | 'studio' | 'admin' | 'health';

export interface NavItem {
  readonly key: RouteKey;
  readonly path: string;
  readonly icon: LucideIcon;
  readonly labelKey: keyof (typeof COPY)['en-IN'];
  readonly mobilePrimary: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    key: 'overview',
    path: '/',
    icon: LayoutDashboard,
    labelKey: 'navOverview',
    mobilePrimary: true,
  },
  { key: 'brands', path: '/brands', icon: Briefcase, labelKey: 'navBrands', mobilePrimary: true },
  { key: 'creators', path: '/creators', icon: Users, labelKey: 'navCreators', mobilePrimary: true },
  { key: 'agents', path: '/agents', icon: Bot, labelKey: 'navAgents', mobilePrimary: true },
  { key: 'studio', path: '/studio', icon: Sparkles, labelKey: 'navStudio', mobilePrimary: false },
  { key: 'admin', path: '/admin', icon: Shield, labelKey: 'navAdmin', mobilePrimary: false },
  { key: 'health', path: '/health', icon: Activity, labelKey: 'navHealth', mobilePrimary: true },
];
