import type { IconComponent } from '@/components/mosh/icons';
import type { StartableModeKey } from '../_registry/keys';
export type ModeClientModule = {
  readonly key: StartableModeKey;
  readonly screen?: {
    readonly slug: string;
    readonly nav: {
      readonly label: string;
      readonly icon: IconComponent;
      readonly order: number;
      readonly requiresPaidPlan?: boolean;
    };
  };
  readonly library?: {
    readonly label: string;
    readonly order: number;
  };
};
export function defineClientModule<const Module extends ModeClientModule>(clientModule: Module): Module {
  return clientModule;
}
