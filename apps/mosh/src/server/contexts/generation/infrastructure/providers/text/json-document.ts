function stripCodeFences(text: string): string {
  const fencePattern = /^```(?:json|JSON)?\s*/;
  let stripped = text;
  if (fencePattern.test(stripped)) {
    stripped = stripped.replace(fencePattern, '');
    const closingIndex = stripped.lastIndexOf('```');
    if (closingIndex !== -1) {
      stripped = stripped.slice(0, closingIndex);
    }
  }
  return stripped.trim();
}
function findFirstJsonObject(text: string): string {
  const start = text.indexOf('{');
  if (start === -1) {
    throw new Error('Model response did not include a JSON object.');
  }
  let depth = 0;
  let inString = false;
  let escapeNext = false;
  let end = -1;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escapeNext) {
        escapeNext = false;
      } else if (char === '\\') {
        escapeNext = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) {
    throw new Error('Model response did not include a complete JSON object.');
  }
  return text.slice(start, end + 1);
}
function sanitizeJsonControlCharacters(input: string): string {
  let inString = false;
  let escapeNext = false;
  let sanitized = '';
  for (const char of input) {
    if (inString) {
      if (escapeNext) {
        sanitized += char;
        escapeNext = false;
      } else if (char === '\\') {
        sanitized += char;
        escapeNext = true;
      } else if (char === '"') {
        inString = false;
        sanitized += char;
      } else {
        const code = char.charCodeAt(0);
        if (code <= 0x1f) {
          if (char === '\n' || char === '\r') sanitized += '\\n';
          else if (char === '\t') sanitized += '\\t';
          else sanitized += `\\u${code.toString(16).padStart(4, '0')}`;
        } else {
          sanitized += char;
        }
      }
    } else {
      if (char === '"') inString = true;
      sanitized += char;
    }
  }
  return sanitized;
}
function removeTrailingCommas(input: string): string {
  return input.replace(/,(\s*[}\]])/g, '$1');
}
function normalizeFractionWhitespace(input: string): string {
  let inString = false;
  let escapeNext = false;
  let normalized = '';
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]!;
    if (inString) {
      normalized += char;
      if (escapeNext) {
        escapeNext = false;
      } else if (char === '\\') {
        escapeNext = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
      normalized += char;
      continue;
    }
    if (char === '.' && normalized.length > 0 && /\d/.test(normalized[normalized.length - 1]!)) {
      normalized += char;
      let j = i + 1;
      let skippedWhitespace = false;
      while (j < input.length && /[ \n\r\t]/.test(input[j]!)) {
        skippedWhitespace = true;
        j += 1;
      }
      if (skippedWhitespace && j < input.length && /[0-9]/.test(input[j]!)) {
        i = j - 1;
      }
      continue;
    }
    normalized += char;
  }
  return normalized;
}
export function parseFirstJsonDocument(text: string): unknown {
  const candidate = findFirstJsonObject(stripCodeFences(text));
  const fullySanitized = removeTrailingCommas(
    normalizeFractionWhitespace(sanitizeJsonControlCharacters(candidate)),
  );
  for (const variant of [candidate, removeTrailingCommas(candidate), fullySanitized]) {
    try {
      return JSON.parse(variant);
    } catch {}
  }
  throw new Error('Model response was not valid JSON.');
}
function decodeJsonStringLiteral(value: string): string {
  try {
    return JSON.parse(`"${value}"`) as string;
  } catch {
    return value.replace(/\\"/g, '"').replace(/\\\\/g, '\\').trim();
  }
}
export function salvageTitlePromptPairs(text: string): Array<{
  title: string;
  prompt: string;
}> {
  const pairs: Array<{
    title: string;
    prompt: string;
  }> = [];
  const pattern = /"title"\s*:\s*"((?:\\.|[^"\\])*)"\s*,\s*"prompt"\s*:\s*"((?:\\.|[^"\\])*)"/g;
  for (const match of text.matchAll(pattern)) {
    const title = decodeJsonStringLiteral(match[1] ?? '').trim();
    const prompt = decodeJsonStringLiteral(match[2] ?? '').trim();
    if (prompt) {
      pairs.push({ title, prompt });
    }
  }
  return pairs;
}
