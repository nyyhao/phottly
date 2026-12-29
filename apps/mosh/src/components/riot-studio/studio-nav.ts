import { FolderOpen } from '@/components/mosh/icons';
import type { NavItem } from '@/components/dashboard/Sidebar.types';
import { ADMIN_NAV_ITEMS, CREATION_NAV_ITEMS, NAV_ITEMS } from '@/components/dashboard/Sidebar.constants';
import type { IsModeVisible } from '@/modes/_kit/mode-visibility';
import { modeNavItems } from '@/modes/_kit/screens';
type StudioNavSection = {
  title?: string;
  items: NavItem[];
};
const STUDIO = NAV_ITEMS[0];
const PROVIDER_USAGE = NAV_ITEMS.find((item) => item.href === '/app/ai-studio?tab=provider-stats');
const ASSETS: NavItem = {
  label: 'Assets',
  href: '/app/assets',
  icon: FolderOpen,
  matches: (p) => p.startsWith('/app/assets'),
};
const WORKFLOWS = CREATION_NAV_ITEMS.filter((item) => item.href === '/app/workflow');
const CREATE_TOOLS = CREATION_NAV_ITEMS.filter((item) => item.href !== '/app/workflow');
export function getStudioNavSections(isAdmin: boolean, isModeVisible?: IsModeVisible): StudioNavSection[] {
  const studio: StudioNavSection = {
    items: [STUDIO, ...modeNavItems(isModeVisible), ASSETS, ...WORKFLOWS],
  };
  const create: StudioNavSection = {
    title: 'Create',
    items: CREATE_TOOLS.filter(
      (item) => !isModeVisible || isModeVisible(item.href.endsWith('video') ? 'create_video' : 'create_image'),
    ),
  };
  if (!isAdmin) {
    return [studio, ...(create.items.length ? [create] : [])];
  }
  return [
    studio,
    ...(create.items.length ? [create] : []),
    { title: 'Admin', items: [...(PROVIDER_USAGE ? [PROVIDER_USAGE] : []), ...ADMIN_NAV_ITEMS] },
  ];
}
