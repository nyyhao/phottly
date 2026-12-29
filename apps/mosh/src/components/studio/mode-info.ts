import type { ConversationComposerMode } from './studio-conversation-tab.types';
type ModeInfo = {
  title: string;
  tagline: string;
  body: string;
  adminOnly?: boolean;
};
export const MODE_INFO: Record<ConversationComposerMode, ModeInfo> = {
  photoshoot: {
    title: 'Photoshoot',
    tagline: 'Feed photoshoots',
    body: 'Choose your subject, describe the scene and select the number of frames. Leave the scene blank to let the planner compose your shoot.',
  },
  wall_text: {
    title: 'Selfies',
    tagline: 'Phone selfies',
    body: 'Choose a subject and describe the light and surroundings for a series of handheld self-portraits.',
  },
  variations: {
    title: 'Remix',
    tagline: 'More angles of one look',
    body: 'Up to 12 new angles of a photo from the thread. Same outfit, place and person.',
  },
  edit: {
    title: 'Edit',
    tagline: 'Edit with a sentence',
    body: 'Pick a photo, describe the change. Only what you describe changes.',
  },
  custom: {
    title: 'Free mode',
    tagline: 'Your prompt',
    body: 'Direct the scene with your own prompt. Each image uses credits.',
  },
  inspiration: {
    title: 'Inspiration',
    tagline: 'Any photo, with you in it',
    body: 'Scene, outfit, light and mood come from the photo you upload. The person stays yours.',
  },
  video: {
    title: 'Video',
    tagline: 'Still to short clip',
    body: 'Pick a starting frame, describe the motion and choose the clip length and quality.',
  },
};
