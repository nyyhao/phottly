import { describe, expect, it } from 'vitest';
import { parseFirstJsonDocument, salvageTitlePromptPairs } from './json-document';
describe('parseFirstJsonDocument', () => {
  it('parses a bare JSON object', () => {
    expect(parseFirstJsonDocument('{"a":1}')).toEqual({ a: 1 });
  });
  it('strips a ```json code fence', () => {
    expect(parseFirstJsonDocument('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
  it('strips a bare ``` code fence', () => {
    expect(parseFirstJsonDocument('```\n{"a":1}\n```')).toEqual({ a: 1 });
  });
  it('ignores leading prose before the object', () => {
    expect(parseFirstJsonDocument('Sure, here you go:\n{"a":1}')).toEqual({ a: 1 });
  });
  it('ignores trailing prose after the object', () => {
    expect(parseFirstJsonDocument('{"a":1}\nLet me know if you need anything else!')).toEqual({ a: 1 });
  });
  it('tolerates a trailing comma before a closing brace', () => {
    expect(parseFirstJsonDocument('{"a":1,"b":2,}')).toEqual({ a: 1, b: 2 });
  });
  it('tolerates a trailing comma before a closing bracket', () => {
    expect(parseFirstJsonDocument('{"list":[1,2,3,]}')).toEqual({ list: [1, 2, 3] });
  });
  it('does not treat a brace inside a string value as the end of the object', () => {
    expect(parseFirstJsonDocument('{"text":"a {curly} aside"}')).toEqual({ text: 'a {curly} aside' });
  });
  it('handles nested objects', () => {
    expect(parseFirstJsonDocument('{"outer":{"inner":true}}')).toEqual({ outer: { inner: true } });
  });
  it('escapes a literal newline left unescaped inside a string', () => {
    const raw = '{"text":"line one\nline two"}';
    expect(parseFirstJsonDocument(raw)).toEqual({ text: 'line one\nline two' });
  });
  it('rejoins a decimal number wrapped across whitespace', () => {
    expect(parseFirstJsonDocument('{"value":12.\n5}')).toEqual({ value: 12.5 });
  });
  it('throws when there is no JSON object at all', () => {
    expect(() => parseFirstJsonDocument('no object here')).toThrow(/did not include a JSON object/);
  });
  it('throws when the object never closes', () => {
    expect(() => parseFirstJsonDocument('{"a":1')).toThrow(/did not include a complete JSON object/);
  });
  it('throws when nothing recovers a parseable object', () => {
    expect(() => parseFirstJsonDocument('{"a": }')).toThrow(/was not valid JSON/);
  });
});
describe('salvageTitlePromptPairs', () => {
  it('extracts every title/prompt pair', () => {
    const text = '"title":"Frame 1","prompt":"a scene" garbage "title":"Frame 2","prompt":"another scene"';
    expect(salvageTitlePromptPairs(text)).toEqual([
      { title: 'Frame 1', prompt: 'a scene' },
      { title: 'Frame 2', prompt: 'another scene' },
    ]);
  });
  it('decodes escaped quotes and backslashes', () => {
    const text = String.raw`"title":"Say \"hi\"","prompt":"a \\ backslash"`;
    expect(salvageTitlePromptPairs(text)).toEqual([{ title: 'Say "hi"', prompt: 'a \\ backslash' }]);
  });
  it('drops a pair whose prompt is empty', () => {
    const text = '"title":"Empty","prompt":""';
    expect(salvageTitlePromptPairs(text)).toEqual([]);
  });
  it('allows an empty title', () => {
    const text = '"title":"","prompt":"just a prompt"';
    expect(salvageTitlePromptPairs(text)).toEqual([{ title: '', prompt: 'just a prompt' }]);
  });
  it('returns an empty array when nothing matches', () => {
    expect(salvageTitlePromptPairs('nothing to see here')).toEqual([]);
  });
});
