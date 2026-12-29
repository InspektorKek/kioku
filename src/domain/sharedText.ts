const LONGEST_WORD = 12;

/** A short text without punctuation is a word to learn; anything else is a sentence that holds one. */
export function sortSharedText(text: string): { word: string; sentence: string } {
  const clean = text.replace(/\s+/g, ' ').trim().replace(/^["“「『]+|["”」』]+$/g, '').trim();
  const isWord = clean.length <= LONGEST_WORD && !/[\s。、！？.!?,]/.test(clean);
  return isWord ? { word: clean, sentence: '' } : { word: '', sentence: clean };
}
