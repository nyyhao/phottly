import { Braces } from '@/components/mosh/icons';
import { defineClientModule } from '../../_kit/module';
export const clientModule = defineClientModule({
  key: 'image_to_json',
  screen: {
    slug: 'json',
    nav: { label: 'Image to JSON', icon: Braces, order: 60, requiresPaidPlan: true },
  },
});
