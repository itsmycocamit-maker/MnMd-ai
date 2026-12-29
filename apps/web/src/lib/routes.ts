import {
  Activity,
  Bot,
  Briefcase,
  LayoutDashboard,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { COPY } from './i18n';

export type RouteKey =
  | 'overview'
  | 'auth'
  | 'brands'
  | 'creators'
  | 'agents'
  | 'studio'
  | 'admin'
  | 'account'
  | 'health';

export interface NavItem {
  readonly key: RouteKey;
  readonly path: string;
  readonly icon: LucideIcon;
  readonly labelKey: keyof (typeof COPY)['en-IN'];
  readonly mobilePrimary: boolean;
  readonly sidebarVisible: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    key: 'overview',
    path: '/',
    icon: LayoutDashboard,
    labelKey: 'navOverview',
    mobilePrimary: true,
    sidebarVisible: true,
  },
  {
    key: 'brands',
    path: '/brands',
    icon: Briefcase,
    labelKey: 'navBrands',
    mobilePrimary: true,
    sidebarVisible: true,
  },
  {
    key: 'creators',
    path: '/creators',
    icon: Users,
    labelKey: 'navCreators',
    mobilePrimary: true,
    sidebarVisible: true,
  },
  {
    key: 'agents',
    path: '/agents',
    icon: Bot,
    labelKey: 'navAgents',
    mobilePrimary: false,
    sidebarVisible: true,
  },
  {
    key: 'studio',
    path: '/studio',
    icon: Sparkles,
    labelKey: 'navStudio',
    mobilePrimary: false,
    sidebarVisible: true,
  },
  {
    key: 'admin',
    path: '/admin',
    icon: Shield,
    labelKey: 'navAdmin',
    mobilePrimary: false,
    sidebarVisible: true,
  },
  {
    key: 'health',
    path: '/health',
    icon: Activity,
    labelKey: 'navHealth',
    mobilePrimary: true,
    sidebarVisible: true,
  },
  {
    key: 'account',
    path: '/account',
    icon: UserCheck,
    labelKey: 'navAccount',
    mobilePrimary: true,
    sidebarVisible: true,
  },
  {
    key: 'auth',
    path: '/auth',
    icon: UserCheck,
    labelKey: 'navAuth',
    mobilePrimary: false,
    sidebarVisible: false,
  },
];
