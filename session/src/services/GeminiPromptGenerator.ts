/**
 * ============================================================================
 * GEMINI 3 INTEGRATION — gemini-3-pro-preview
 * ============================================================================
 *
 * This service is the primary Gemini 3 integration point. It uses the
 * `gemini-3-pro-preview` model via the @google/genai SDK to generate
 * creative music prompts that are then fed to Gemini Lyria RealTime
 * (lyria-realtime-exp) for audio generation.
 *
 * Gemini 3 acts as the "creative director":
 *  - generatePromptsForStyle() — Gemini 3 generates 15 sub-genre prompts
 *    for a given music genre (Hip Hop, EDM, Rock, etc.)
 *  - generatePromptsFromVibe() — Gemini 3 interprets a freeform natural
 *    language vibe description (e.g., "rainy night in Tokyo") and generates
 *    15 musical prompts optimized for Lyria
 *
 * Key finding: Gemini 3-generated prompts produce noticeably better music
 * than hand-curated ones because Gemini 3 understands how to "speak Lyria's
 * language" with more specific, musically descriptive prompt text.
 *
 * See also:
 *  - src/EngineBridge.tsx — Gemini Lyria RealTime integration (music streaming)
 *  - app/index.tsx — Where Gemini 3 prompts are wired to the UI and Lyria engine
 * ============================================================================
 */

import { GoogleGenAI } from '@google/genai';

const STYLE_COLORS: Record<string, string[]> = {
  'Hip Hop': ['#FFD700', '#8000FF', '#00F5FF', '#FF2E63'],
  'EDM': ['#00FF00', '#FF00FF', '#00FFFF', '#FFFF00'],
  'Rock': ['#FF4500', '#B22222', '#FFD700', '#808080'],
  'Drum Machine': [
    '#FF3D00', '#FFD600', '#00E676', '#00B0FF',
    '#FFEA00', '#D500F9', '#FF1744', '#00E5FF',
    '#C6FF00', '#3D5AFE', '#FFAB00', '#64DD17',
    '#2979FF', '#F50057', '#1DE9B6',
  ],
};

const VIBE_COLORS = [
  '#00F5FF', '#FF2E63', '#FFD700', '#8000FF',
  '#00FF00', '#FF00FF', '#00FFFF', '#FFFF00',
  '#FF4500', '#1DE9B6', '#D500F9', '#00E676',
  '#3D5AFE', '#FFAB00', '#C6FF00',
];

function getAI() {
  return new GoogleGenAI({ apiKey: process.env.EXPO_PUBLIC_API_KEY || '' });
}

/**
 * Uses Gemini 3 to generate 15 creative sub-genre prompts for a given music style.
 * These prompts are designed to work as weighted inputs for Lyria RealTime.
 */
export async function generatePromptsForStyle(
  style: string
): Promise<{ text: string; color: string }[]> {
  const ai = getAI();

  // [GEMINI 3] Call gemini-3-pro-preview to generate style-specific music prompts
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `You are a music production expert and DJ. Generate exactly 15 unique, creative sub-genre or musical style prompts for the "${style}" genre.

These prompts will be used as weighted inputs for Google's Lyria AI music generation model. Each prompt should describe a specific musical sub-style, sound texture, instrument, or production technique within ${style}.

Rules:
- Each prompt must be 1-3 words maximum (20 characters max)
- Be specific and musically descriptive
- Cover a wide range of sub-styles within the genre
- Include a mix of: sub-genres, instruments, textures, rhythms, and moods
- Make each prompt distinct so they blend interestingly when combined

Return ONLY a valid JSON array of exactly 15 strings. No explanation, no markdown, no code blocks.
Example: ["Boom Bap", "Trap 808s", "Lo-Fi Chill"]`,
  });

  const text = response.text?.trim() || '';
  const jsonMatch = text.match(/\[[\s\S]*?\]/);
  if (!jsonMatch) throw new Error('Failed to parse Gemini 3 response');

  const prompts: string[] = JSON.parse(jsonMatch[0]);
  const colors = STYLE_COLORS[style] || VIBE_COLORS;

  return prompts.slice(0, 15).map((promptText, i) => ({
    text: String(promptText).slice(0, 20),
    color: colors[i % colors.length],
  }));
}

/**
 * Uses Gemini 3 to interpret a freeform vibe description and generate
 * 15 music prompts optimized for Lyria RealTime.
 *
 * Example vibes: "rainy night in Tokyo", "summer beach party", "dark underground club"
 */
export async function generatePromptsFromVibe(
  vibe: string
): Promise<{ text: string; color: string }[]> {
  const ai = getAI();

  // [GEMINI 3] Call gemini-3-pro-preview to interpret vibe and generate music prompts
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `You are a music production expert and DJ. A user wants to create music with this vibe: "${vibe}"

Generate exactly 15 unique, creative musical prompts that would produce this vibe when used as weighted inputs for Google's Lyria AI music generation model.

Each prompt should describe a specific musical element — sub-genre, sound texture, instrument, rhythm pattern, or production technique — that contributes to the described vibe.

Rules:
- Each prompt must be 1-3 words maximum (20 characters max)
- Be specific and musically descriptive
- Include a mix of: genres, instruments, textures, rhythms, moods, and effects
- Make them work together cohesively to create the described vibe
- Make each prompt distinct so they can be individually dialed up or down

Return ONLY a valid JSON array of exactly 15 strings. No explanation, no markdown, no code blocks.
Example: ["Warm Synth Pad", "Slow Reverb", "Vinyl Crackle"]`,
  });

  const text = response.text?.trim() || '';
  const jsonMatch = text.match(/\[[\s\S]*?\]/);
  if (!jsonMatch) throw new Error('Failed to parse Gemini 3 response');

  const prompts: string[] = JSON.parse(jsonMatch[0]);

  return prompts.slice(0, 15).map((promptText, i) => ({
    text: String(promptText).slice(0, 20),
    color: VIBE_COLORS[i % VIBE_COLORS.length],
  }));
}
