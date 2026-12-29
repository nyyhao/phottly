'use client';
import { useAiConsent } from '@/providers/AiConsentContext';
import { useState } from 'react';
import { type NodeProps } from '@xyflow/react';
import { Image as ImageIcon } from '@/components/mosh/icons';
import { Dropzone } from '@/components/mosh/dropzone';
import { uploadAssetResponse } from '@/contracts/media';
import { apiClient } from '@/features/api/client';
import { paths } from '@/features/api/paths';
import { useWorkflowStore } from '@/components/workflows/lib/store';
import { HANDLE_IMAGE, type WorkflowNode } from '@/components/workflows/lib/types';
import { NodeHandle } from './NodeHandle';
import { NodeShell } from './NodeShell';
export function ImageInputNode({ id, data, selected }: NodeProps<WorkflowNode>) {
  const { ensureConsent } = useAiConsent();
  const updateNodeData = useWorkflowStore((state) => state.updateNodeData);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleFiles = async ([file]: File[]) => {
    if (!file) return;
    setError(null);
    if (!(await ensureConsent())) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('purpose', 'workflow_input');
      if (file.name) formData.append('name', file.name.slice(0, 140));
      const asset = await apiClient.request({
        method: 'POST',
        path: paths.assets(),
        formData,
        response: uploadAssetResponse,
      });
      updateNodeData(id, {
        assetId: asset.id,
        assetUrl: paths.assetContent(asset.id, 'original'),
        thumbnailUrl: paths.assetContent(asset.id, 'thumbnail'),
      });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };
  const uploadStatus = uploading ? 'uploading' : error ? 'error' : data.assetUrl ? 'done' : 'idle';
  return (
    <NodeShell
      nodeId={id}
      label={data.label}
      nodeType="imageInput"
      status={data.status}
      selected={selected}
      icon={ImageIcon}
    >
      <Dropzone
        accept="image/*"
        status={uploadStatus}
        title="Upload image"
        error={error}
        previewUrl={typeof data.thumbnailUrl === 'string' ? data.thumbnailUrl : data.assetUrl}
        onFiles={(files) => void handleFiles(files)}
        className="nodrag p-3"
      />
      <NodeHandle kind="source" handleId={HANDLE_IMAGE} side="right" />
    </NodeShell>
  );
}
