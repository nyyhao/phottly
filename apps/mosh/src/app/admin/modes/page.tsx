import { ModesPanel } from '@/components/admin/ModesPanel';
import { getApp } from '@/server/composition/app';
import { loadAdminModes } from '@/server/composition/http/admin-modes';
import { requireUser } from '@/server/composition/server-actor';
export default async function AdminModesPage() {
  const actor = await requireUser('/sign-in?redirectTo=/admin/modes');
  const modes = await loadAdminModes({ generation: getApp().generation }, actor);
  return <ModesPanel initialModes={modes} />;
}
