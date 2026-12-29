import {
  BarChart3,
  Film,
  Flag,
  FolderOpen,
  HardDrive,
  ImagePlus,
  Layers,
  ListX,
  Plug,
  UserFocus,
  Users,
  Workflow,
} from '@/components/mosh/icons';
import type { NavItem } from './Sidebar.types';
const isStudioPath = (p: string) => p === '/app' || p === '/app/ai-studio';
export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Content Studio',
    href: '/app/ai-studio',
    icon: UserFocus,
    matches: (p, tab) => isStudioPath(p) && (tab === null || tab === 'conversation'),
  },
  {
    label: 'My assets',
    href: '/app/ai-studio?tab=products',
    icon: FolderOpen,
    matches: (p, tab) => isStudioPath(p) && tab === 'products',
  },
  {
    label: 'Provider usage',
    href: '/app/ai-studio?tab=provider-stats',
    icon: BarChart3,
    matches: (p, tab) => isStudioPath(p) && tab === 'provider-stats',
  },
];
export const CREATION_NAV_ITEMS: NavItem[] = [
  {
    label: 'Image',
    href: '/app/create?tab=image',
    icon: ImagePlus,
    matches: (p, tab) => p.startsWith('/app/create') && tab !== 'video',
  },
  {
    label: 'Video',
    href: '/app/create?tab=video',
    icon: Film,
    matches: (p, tab) => p.startsWith('/app/create') && tab === 'video',
    requiresPaidPlan: true,
  },
  {
    label: 'Workflows',
    href: '/app/workflow',
    icon: Workflow,
    matches: (p) => p.startsWith('/app/workflow'),
  },
];
export const ADMIN_NAV_ITEMS: NavItem[] = [
  {
    label: 'Users',
    href: '/admin/users',
    icon: Users,
    matches: (p) => p.startsWith('/admin/users'),
  },
  {
    label: 'Queue',
    href: '/admin/jobs',
    icon: ListX,
    matches: (p) => p.startsWith('/admin/jobs'),
  },
  {
    label: 'Assets',
    href: '/admin/assets',
    icon: FolderOpen,
    matches: (p) => p.startsWith('/admin/assets'),
  },
  {
    label: 'R2 Storage',
    href: '/admin/r2',
    icon: HardDrive,
    matches: (p) => p.startsWith('/admin/r2'),
  },
  {
    label: 'Reports',
    href: '/admin/reports',
    icon: Flag,
    matches: (p) => p.startsWith('/admin/reports'),
  },
  {
    label: 'Modes',
    href: '/admin/modes',
    icon: Layers,
    matches: (p) => p.startsWith('/admin/modes'),
  },
  {
    label: 'Providers',
    href: '/admin/providers',
    icon: Plug,
    matches: (p) => p.startsWith('/admin/providers'),
  },
];
