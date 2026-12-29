import { Smiley } from '@/components/mosh/icons';
import { defineClientModule } from '../../_kit/module';
export const clientModule = defineClientModule({
  key: 'ugc_reaction',
  screen: { slug: 'ugc', nav: { label: 'UGC Reaction', icon: Smiley, order: 50 } },
  library: { label: 'UGC Reaction', order: 50 },
});
