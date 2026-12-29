import { ProvidersPanel } from '@/components/admin/ProvidersPanel';
import { getApp } from '@/server/composition/app';
import { loadAdminProviders } from '@/server/composition/http/admin-modes';
import { requireUser } from '@/server/composition/server-actor';
export default async function AdminProvidersPage() {
  const actor = await requireUser('/sign-in?redirectTo=/admin/providers');
  const providers = await loadAdminProviders({ generation: getApp().generation }, actor);
  return <ProvidersPanel initial={providers} />;
}
