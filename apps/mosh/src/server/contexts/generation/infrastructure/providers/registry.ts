import { falModule } from './fal/module';
import { waveSpeedModule } from './wavespeed/module';
import { deepseekModule } from './deepseek/module';
import { kieModule } from './kie/module';
import type { ProviderModule } from './kit/provider-module';
import { poyoModule } from './poyo/module';
import { replicateModule } from './replicate/module';
export const PROVIDER_MODULES: readonly ProviderModule[] = [
  poyoModule,
  kieModule,
  replicateModule,
  deepseekModule,
  falModule,
  waveSpeedModule,
];
