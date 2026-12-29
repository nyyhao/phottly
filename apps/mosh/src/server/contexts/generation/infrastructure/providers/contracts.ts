import type { ImageModelKey, VideoModelKey } from '../../domain/models/model-keys';
import type { ImageResolution, VideoQuality } from '../../domain/models/render-spec';
import type { ProviderTask } from '../../application/ports';
export type RenderControl = {
  readonly resume: ProviderTask | null;
  readonly onSubmitted: (task: ProviderTask) => Promise<void>;
  readonly signal?: AbortSignal;
};
export type ProviderRenderResult =
  | {
      readonly kind: 'output';
      readonly url: string;
      readonly task: ProviderTask;
    }
  | {
      readonly kind: 'refused';
      readonly task: ProviderTask | null;
    }
  | {
      readonly kind: 'failed';
      readonly detail: string;
      readonly task: ProviderTask | null;
    };
export type ImageRenderRequest = {
  readonly prompt: string;
  readonly referenceUrls: readonly string[];
  readonly aspectRatio: string;
  readonly resolution: ImageResolution;
};
export interface ImageModel {
  readonly key: ImageModelKey;
  render(request: ImageRenderRequest, control: RenderControl): Promise<ProviderRenderResult>;
}
export type VideoRenderRequest = {
  readonly prompt: string;
  readonly startFrameUrl: string | null;
  readonly aspectRatio: string;
  readonly quality: VideoQuality;
  readonly durationSeconds: number;
};
export interface VideoModel {
  readonly key: VideoModelKey;
  render(request: VideoRenderRequest, control: RenderControl): Promise<ProviderRenderResult>;
}
export type TextGenerationRequest = {
  readonly system?: string;
  readonly prompt: string;
  readonly imageUrls?: readonly string[];
  readonly temperature?: number;
  readonly maxOutputTokens?: number;
  readonly format: 'text' | 'json';
  readonly signal?: AbortSignal;
};
export interface TextModel {
  readonly name: string;
  generate(request: TextGenerationRequest): Promise<string>;
}
