/**
 * Noise Filter Engine for Speech-to-Intent
 * Filters conversational filler, command noise, and background fluff
 * Prioritizes domain keywords like "solar system", "book", "sun", etc.
 */

// Core prioritized keywords and semantic entities
export const PRIORITY_KEYWORDS = [
  'solar system',
  'book',
  'sun',
  'earth',
  'moon',
  'galaxy',
  'planets',
  'universe',
  'mars',
  'jupiter',
  'saturn',
  'astronomy',
  'nebula',
  'black hole',
  'telescope',
  'space station',
  'milky way',
  'open book',
  'library',
  'science book',
  'astronaut',
  'space',
  'ocean',
  'forest',
  'mountain',
  'nature',
  'car',
  'architecture',
];

// Filler words and vocal noise
const FILLER_NOISE = [
  /\b(um+|uh+|ah+|er+|hmm+|erm+|like|you know|basically|actually|literally|sort of|kind of)\b/gi,
  /\b(yeah|okay|ok|well|so|anyway|right|listen)\b/gi,
  /\b(the the|a a|in in|to to)\b/gi, // stutter repetitions
];

// Conversational fluff and command phrasing to strip
const COMMAND_FLUFF_PATTERNS = [
  /^(hey|hello|hi|please|can you|could you|would you|now|next)\s+/i,
  /\b(can you|could you|would you|please|kindly)\b/gi,
  /\b(search for|search google for|search|look up|find me|find|get me|give me|fetch me|fetch)\b/gi,
  /\b(show me|bring up|display|pull up|put up|render|i want to see|i want|i need|i would like to see|let me see)\b/gi,
  /\b(tell me about|what about|how about|what is|what's|where is)\b/gi,
  /\b(now|next|then|also|again|instead)\b/gi,
  /\b(images? of|pictures? of|photos? of|wallpaper of|diagram of|graphics? of|illustration of|visuals? of)\b/gi,
  /\b(on the white page|on the page|on the canvas|on screen|right now|please)\b/gi,
  /\b(a high quality|high resolution|hd|4k|best|top|good)\b/gi,
];

/**
 * Filter out conversational and acoustic noise from transcribed text
 * and extract the target keywords and primary entity.
 *
 * @param {string} rawTranscript - The raw text from Deepgram STT
 * @returns {object} Filter analysis with cleaned text, primary keywords, and noise details
 */
export function filterNoiseAndExtractKeywords(rawTranscript) {
  if (!rawTranscript || typeof rawTranscript !== 'string') {
    return {
      rawText: '',
      cleanedText: '',
      primaryKeyword: '',
      matchedKeywords: [],
      noiseRemoved: [],
      confidence: 0,
    };
  }

  const raw = rawTranscript.trim();
  let working = raw;
  const noiseRemoved = [];

  // Step 1: Detect and remove filler sounds
  FILLER_NOISE.forEach((pattern) => {
    const matches = working.match(pattern);
    if (matches) {
      matches.forEach((m) => {
        const cleanedMatch = m.trim().toLowerCase();
        if (cleanedMatch && !noiseRemoved.includes(cleanedMatch)) {
          noiseRemoved.push(cleanedMatch);
        }
      });
      working = working.replace(pattern, ' ');
    }
  });

  // Step 2: Detect and remove command fluff patterns
  COMMAND_FLUFF_PATTERNS.forEach((pattern) => {
    const matches = working.match(pattern);
    if (matches) {
      matches.forEach((m) => {
        const cleanedMatch = m.trim().toLowerCase();
        if (cleanedMatch && !noiseRemoved.includes(cleanedMatch)) {
          noiseRemoved.push(cleanedMatch);
        }
      });
      working = working.replace(pattern, ' ');
    }
  });

  // Step 3: Normalize whitespace and punctuation
  let cleaned = working
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Step 4: Priority keyword matching & entity extraction
  const lowerRaw = raw.toLowerCase();
  const lowerCleaned = cleaned.toLowerCase();
  const matchedKeywords = [];

  // Check priority keywords
  PRIORITY_KEYWORDS.forEach((kw) => {
    const regex = new RegExp(`\\b${kw}\\b`, 'i');
    if (regex.test(lowerRaw) || regex.test(lowerCleaned)) {
      matchedKeywords.push(kw);
    }
  });

  // Determine primary keyword / topic:
  // If multiple keywords are present, prioritize the one spoken MOST RECENTLY in the transcript
  let primaryKeyword = '';

  if (matchedKeywords.length > 0) {
    // Sort by the position where it appears latest in the spoken sentence
    matchedKeywords.sort((a, b) => {
      const posA = lowerRaw.lastIndexOf(a);
      const posB = lowerRaw.lastIndexOf(b);
      return posB - posA;
    });
    primaryKeyword = matchedKeywords[0];
  } else if (cleaned.length > 0) {
    // Otherwise use the cleaned entity words
    // Strip common articles & prepositions like "the", "a", "an", "of", "in"
    const words = cleaned
      .split(' ')
      .filter((w) => !['the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'for', 'about', 'and', 'with', 'or', 'by'].includes(w.toLowerCase()));
    
    // Pick the most recent 1 to 2 content words from the end of the phrase
    if (words.length > 0) {
      primaryKeyword = words.slice(-2).join(' ');
    } else {
      primaryKeyword = cleaned;
    }
  } else {
    // Fallback if everything was stripped
    primaryKeyword = raw;
  }

  // Calculate confidence score
  let confidence = 0.85;
  if (matchedKeywords.length > 0) confidence = 0.98;
  else if (cleaned.length > 0) confidence = 0.90;
  else confidence = 0.70;

  return {
    rawText: raw,
    cleanedText: cleaned || primaryKeyword,
    primaryKeyword: primaryKeyword.trim(),
    matchedKeywords,
    noiseRemoved,
    confidence,
  };
}
