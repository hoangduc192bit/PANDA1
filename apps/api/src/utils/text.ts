export function countWords(rawText: string): number {
  const matches = rawText.trim().match(/\S+/g);
  return matches ? matches.length : 0;
}

export function assertWordLimit(rawText: string, maxWords = 8000): number {
  const wordCount = countWords(rawText);
  if (wordCount === 0) {
    throw new Error("Text cannot be empty");
  }
  if (wordCount > maxWords) {
    throw new Error(`Text is too long. Max ${maxWords} words allowed.`);
  }
  return wordCount;
}

