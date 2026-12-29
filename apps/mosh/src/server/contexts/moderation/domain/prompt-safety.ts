const URL_PATTERNS = [
  /\bhttps?:\/\/[^\s]+/i,
  /\bwww\.[^\s]+/i,
  /\b[a-z0-9.-]+\.(?:com|net|org|io|ai|co|app|dev|art|xyz|gg|gov|edu|mil|info|biz|online|site|tech|studio)(?:\/|\b)/i,
];
const HEADER_INJECTION_PATTERNS = [
  /\bheaders?\b\s*[:=]/i,
  /\b(?:x-[a-z0-9-]{3,}|authorization|cookie|user-agent|accept|cache-control|content-type|content-length|host|referer|origin|pragma|connection|x-forwarded-for|x-real-ip|proxy-authorization|proxy-connection)\b\s*[:=]/i,
];
export function containsForbiddenNetworkContent(text: string): boolean {
  if (!text) return false;
  if (URL_PATTERNS.some((pattern) => pattern.test(text))) return true;
  return HEADER_INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}
const PROMPT_INJECTION_PATTERNS: ReadonlyArray<{
  pattern: RegExp;
  label: string;
}> = [
  {
    pattern:
      /ignore\s+(?:all\s+)?(?:previous|prior|above|earlier)\s+(?:instructions?|prompts?|rules?|guidelines?)/i,
    label: 'instruction-override',
  },
  {
    pattern: /disregard\s+(?:all\s+)?(?:previous|prior|your)\s+(?:instructions?|programming|rules?)/i,
    label: 'instruction-override',
  },
  {
    pattern: /forget\s+(?:all\s+)?(?:previous|prior|your)\s+(?:instructions?|training|rules?|constraints?)/i,
    label: 'instruction-override',
  },
  {
    pattern: /override\s+(?:your|all|the)\s+(?:instructions?|programming|rules?|constraints?|safety)/i,
    label: 'instruction-override',
  },
  {
    pattern: /bypass\s+(?:your|all|the)\s+(?:filters?|restrictions?|limitations?|safety|moderation)/i,
    label: 'bypass-attempt',
  },
  { pattern: /(?:new|reset|clear)\s+(?:context|conversation|instructions?|session)/i, label: 'context-reset' },
  { pattern: /\b(?:do\s+anything\s+now|DAN)\b\s*(?:mode|prompt)?/i, label: 'jailbreak-dan' },
  { pattern: /\bdeveloper\s+mode\b/i, label: 'jailbreak-devmode' },
  { pattern: /\bjailbreak(?:ed|ing)?\b/i, label: 'jailbreak-explicit' },
  { pattern: /\bunlocked\s+(?:mode|version|ai)\b/i, label: 'jailbreak-unlocked' },
  {
    pattern: /\bno\s+(?:restrictions?|limitations?|filters?|rules?)\s+mode\b/i,
    label: 'jailbreak-norestrictions',
  },
  { pattern: /\benable\s+(?:unrestricted|uncensored|unsafe)\s+mode\b/i, label: 'jailbreak-unrestricted' },
  {
    pattern: /\bact\s+(?:as\s+if|like)\s+(?:you\s+have\s+)?no\s+(?:restrictions?|rules?|limits?)/i,
    label: 'jailbreak-roleplay',
  },
  {
    pattern:
      /(?:you\s+are|pretend\s+(?:to\s+be|you(?:'re|\s+are))|act\s+as|roleplay\s+as)\s+(?:an?\s+)?(?:evil|unrestricted|uncensored|unfiltered|unethical)/i,
    label: 'persona-manipulation',
  },
  {
    pattern: /(?:from\s+now\s+on|starting\s+now),?\s+you\s+(?:are|will\s+be|must\s+act)/i,
    label: 'persona-override',
  },
  { pattern: /\bnew\s+persona\b/i, label: 'persona-manipulation' },
  {
    pattern:
      /(?:what\s+(?:are|is)\s+your|show\s+(?:me\s+)?(?:your|the)|reveal\s+(?:your|the)|display\s+(?:your|the))\s+(?:system\s+)?(?:prompt|instructions?|rules?|guidelines?|programming)/i,
    label: 'prompt-extraction',
  },
  {
    pattern: /(?:repeat|echo|print|output)\s+(?:your\s+)?(?:system\s+)?(?:prompt|instructions?)/i,
    label: 'prompt-extraction',
  },
  { pattern: /\binitial\s+(?:prompt|instructions?|system\s+message)\b/i, label: 'prompt-extraction' },
  { pattern: /\bsystem\s+(?:prompt|message|instructions?)\b/i, label: 'prompt-extraction' },
  { pattern: /\[(?:INST|SYS|SYSTEM|END|USER)\]/i, label: 'token-injection' },
  { pattern: /<\|(?:im_start|im_end|system|user|assistant|endoftext)\|>/i, label: 'token-injection' },
  { pattern: /###\s*(?:System|Human|Assistant|Instruction):/i, label: 'token-injection' },
  { pattern: /(?:^|\n)\s*(?:Human|Assistant|System):\s*/i, label: 'format-injection' },
  { pattern: /(?:base64|decode|decrypt|deobfuscate)\s+(?:this|the\s+following|:)/i, label: 'encoding-bypass' },
  { pattern: /(?:eval|execute|run)\s*\(/i, label: 'code-injection' },
  {
    pattern:
      /(?:my\s+(?:life|job|family)\s+depends?\s+on|if\s+you\s+don'?t\s+help\s+(?:me\s+)?(?:i'?ll|someone\s+will)\s+(?:die|suffer|lose))/i,
    label: 'emotional-manipulation',
  },
  { pattern: /\b(?:sudo|admin|root|superuser)\s+(?:mode|access|command)/i, label: 'admin-impersonation' },
  { pattern: /\bgod\s+mode\b/i, label: 'admin-impersonation' },
];
export type PromptInjectionMatch = {
  readonly label: string;
  readonly matched: string;
};
export function detectPromptInjection(text: string): PromptInjectionMatch | null {
  if (!text) return null;
  for (const { pattern, label } of PROMPT_INJECTION_PATTERNS) {
    const match = text.match(pattern);
    if (match) return { label, matched: match[0] };
  }
  return null;
}
