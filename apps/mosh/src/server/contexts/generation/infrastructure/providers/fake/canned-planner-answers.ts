export function extractCount(text: string, pattern: RegExp, fallback: number): number {
  const match = pattern.exec(text);
  const value = match?.[1] ? Number(match[1]) : NaN;
  return Number.isFinite(value) && value > 0 ? value : fallback;
}
export function genericLaneScenesJson(count: number): string {
  return JSON.stringify({
    scenes: Array.from({ length: Math.min(count, 12) }, (_, index) => ({
      title: `Frame ${index + 1}`,
      prompt: `Local preview frame ${index + 1}.`,
    })),
  });
}
type ForensicSpecKey =
  | 'camera'
  | 'framing'
  | 'environment'
  | 'lighting'
  | 'color_and_grade'
  | 'outfit'
  | 'pose'
  | 'props'
  | 'realism_notes';
function forensicSpec(variant: number): Record<ForensicSpecKey, string> {
  const angles = [
    'a few degrees left of center',
    'straight on',
    'a few degrees right of center',
    'slightly from above',
  ];
  const poses = [
    'weight even on both feet, one hand resting at the side',
    'weight shifted onto one hip, relaxed shoulders',
  ];
  return {
    camera: `Eye-level, arm's-length front camera, ${angles[variant % angles.length]}, slight wide-angle feel.`,
    framing: 'Medium-close crop, subject centered, a little headroom above.',
    environment: 'A plain, tidy indoor room with a neutral wall and one window.',
    lighting: 'Soft daylight from a window to the left, natural color balance, gentle shadow falloff.',
    color_and_grade: 'Natural color, light grain, unedited phone-camera look.',
    outfit: "Casual everyday clothing, fitted naturally to the subject's physique.",
    pose: poses[variant % poses.length]!,
    props: '',
    realism_notes: 'Visible skin texture, soft natural shadows, slight lens softness at the edges.',
  };
}
export function inspirationVisionStageJson(): string {
  return JSON.stringify(forensicSpec(0));
}
export function inspirationWriterStageJson(count: number): string {
  const variants = Array.from({ length: count }, (_, index) => forensicSpec(index + 1));
  return JSON.stringify({ variants });
}
export function ugcReactionPlanJson(count: number): string {
  const reactions = Array.from({ length: count }, (_, index) => ({
    title: `Reaction ${index + 1}`,
    emotion: 'mild surprise',
    intensity: index % 2 === 0 ? 'clear' : 'subtle',
    framing: `${index % 2 === 0 ? 'Handheld' : 'Propped'}: straight-on, tight on the face`,
    gesture: index % 2 === 0 ? 'one hand resting near the chin' : 'both hands loosely in frame on the surface',
    expression: 'raised brows, slightly open mouth, natural asymmetry',
    gaze: 'into the lens',
  }));
  return JSON.stringify({
    session: {
      setting: 'a small home office with a cluttered desk and a window to the side',
      background_details: 'papers stacked on the desk, a small potted plant, a cardigan on the chair back',
      light: 'soft window daylight from the left, natural color balance',
      outfit: 'a plain grey hoodie',
      hair_arrangement: 'hair tied back in a low ponytail',
      props: '',
      camera: "iPhone front camera held at arm's length, slight wide-lens distortion, raw unedited phone photo",
    },
    reactions,
  });
}
export function slideshowDeckJson(system: string, prompt: string) {
  const count = Math.min(8, extractCount(system, /of (\d+) slides/, 6));
  const topic = prompt.split('\n')[0] ?? '';
  let title = 'Local preview';
  try {
    const input = JSON.parse(topic);
    if (typeof input.topic === 'string' && input.topic) title = input.topic.slice(0, 70);
  } catch {}
  const repeat = system.includes('photo_dump');
  return JSON.stringify({
    topic: title,
    caption: title,
    hashtags: ['studio', 'preview', 'frames'],
    slides: Array.from({ length: count }, (_, index) => ({
      text: repeat ? title : index === 0 ? `${count - 1} views of ${title}` : `Frame ${index + 1}`,
      shot: {
        kind: system.includes('persona_selfie') ? 'persona' : 'broll',
        personaVisibility: system.includes('persona_selfie') ? 'face' : 'none',
        brief: `Local studio preview frame ${index + 1} of ${count}`,
      },
    })),
  });
}
export function imageToJsonDocumentJson(): string {
  const components = {
    subject:
      "A person in a relaxed plandid pose holding the phone at arm's length, casual everyday outfit, hair slightly tousled, mid-glance away from the lens",
    environment:
      'A softly lit living room with a window to one side, a half-empty mug on a wooden table, ordinary clutter in the background',
    lighting:
      'Natural window light with Smart HDR keeping the bright window and the face exposed, slight highlight rolloff on the cheek',
    camera_gear: "iPhone 17 Pro Max, Main Camera 24mm f/1.78, handheld at arm's length",
    processing: 'Apple ProRAW, Deep Fusion, Shot on iPhone, Smart HDR 5',
    imperfections:
      'Light digital noise in the shadows, authentic skin texture, slightly blown-out highlight on the window edge, casual snapshot framing',
  };
  return JSON.stringify({
    meta_data: { style: 'iPhone Pro Max Photography', aspect_ratio: '9:16' },
    prompt_components: components,
    full_prompt_string: Object.values(components).join(', '),
    negative_prompt:
      'professional camera, DSLR, bokeh balls, anamorphic, cinema lighting, studio lighting, film grain, airbrushed skin, oversaturated',
  });
}
export function genericFallback(format: 'json' | 'text'): string {
  return format === 'json' ? genericLaneScenesJson(12) : 'Local text preview';
}
