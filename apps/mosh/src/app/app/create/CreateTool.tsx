'use client';
import { useIsModeVisible } from '@/modes/_kit/mode-visibility';
import { useSearchParams } from 'next/navigation';
import { ImageCreateTab } from '@/components/create/ImageCreateTab';
import { VideoCreateTab } from '@/components/create/VideoCreateTab';
export default function CreateTool() {
  const searchParams = useSearchParams();
  const visible = useIsModeVisible();
  const image = visible('create_image'),
    video = visible('create_video');
  if (!image && !video)
    return (
      <p className="m-auto max-w-sm px-6 text-center text-mosh-muted">
        No creation models are available. Ask your administrator to connect a provider.
      </p>
    );
  const tab = video && (!image || searchParams.get('tab') === 'video') ? 'video' : 'image';
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {tab === 'video' ? <VideoCreateTab /> : <ImageCreateTab />}
    </div>
  );
}
