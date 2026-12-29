import { Lightbulb } from '@/components/mosh/icons';
import { defineClientModule } from '../../_kit/module';
export const clientModule = defineClientModule({
  key: 'inspiration',
  screen: { slug: 'inspiration', nav: { label: 'Inspiration', icon: Lightbulb, order: 30 } },
  library: { label: 'Inspiration', order: 40 },
});
