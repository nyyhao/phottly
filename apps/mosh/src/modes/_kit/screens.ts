import type { NavItem } from '@/components/dashboard/Sidebar.types';
import { MODE_CLIENT_MODULES } from '../_registry/client/modules';
import type { ModeClientModule } from './module';
export type ModeScreen = NonNullable<ModeClientModule['screen']> & {
  readonly key: ModeClientModule['key'];
};
export const MODE_SCREENS: readonly ModeScreen[] = MODE_CLIENT_MODULES.flatMap((clientModule) =>
  clientModule.screen ? [{ ...clientModule.screen, key: clientModule.key }] : [],
).sort((a, b) => a.nav.order - b.nav.order);
export function modeScreenBySlug(slug: string): ModeScreen | null {
  return MODE_SCREENS.find((screen) => screen.slug === slug) ?? null;
}
export function modeNavItems(isVisible: (key: ModeScreen['key']) => boolean = () => true): NavItem[] {
  return MODE_SCREENS.filter((screen) => isVisible(screen.key)).map((screen) => {
    const href = `/app/${screen.slug}`;
    return {
      label: screen.nav.label,
      href,
      icon: screen.nav.icon,
      matches: (pathname: string) => pathname.startsWith(href),
      ...(screen.nav.requiresPaidPlan ? { requiresPaidPlan: true } : {}),
    };
  });
}
export type LibraryModeOption = {
  readonly value: string;
  readonly label: string;
  readonly order: number;
};
export const MODE_LIBRARY_OPTIONS: readonly LibraryModeOption[] = MODE_CLIENT_MODULES.flatMap((clientModule) =>
  clientModule.library
    ? [{ value: clientModule.key, label: clientModule.library.label, order: clientModule.library.order }]
    : [],
);
