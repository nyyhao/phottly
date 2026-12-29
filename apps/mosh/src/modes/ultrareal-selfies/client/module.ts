import { Aperture } from '@/components/mosh/icons';
import { defineClientModule } from '../../_kit/module';
export const clientModule = defineClientModule({
  key: 'ultrareal_selfies',
  screen: {
    slug: 'ultrareal',
    nav: { label: 'UltraReal Selfies', icon: Aperture, order: 20, requiresPaidPlan: true },
  },
  library: { label: 'UltraReal selfies', order: 80 },
});
