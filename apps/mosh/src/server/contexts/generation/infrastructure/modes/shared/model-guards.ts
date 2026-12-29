import {
  IMAGE_MODEL_KEYS,
  VIDEO_MODEL_KEYS,
  type ImageModelKey,
  type VideoModelKey,
} from '../../../domain/models/model-keys';
export function isImageModel(model: string): model is ImageModelKey {
  return (IMAGE_MODEL_KEYS as readonly string[]).includes(model);
}
export function isVideoModel(model: string): model is VideoModelKey {
  return (VIDEO_MODEL_KEYS as readonly string[]).includes(model);
}
