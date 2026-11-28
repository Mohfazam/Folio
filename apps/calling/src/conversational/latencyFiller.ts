const ENGLISH_FILLERS = [
  "Sure, one moment.",
  "Right, let me check.",
  "Got it, one second.",
  "Sure thing.",
];

const HINDI_FILLERS = [
  "Ji, ek second.",
  "Ji bilkul.",
  "Theek hai, ek second.",
  "Haanji, dekhti hoon.",
];

export function getRandomLatencyFiller(language: string = "en-IN"): string {
  const isHindi = language.toLowerCase().startsWith("hi");
  const pool = isHindi ? HINDI_FILLERS : ENGLISH_FILLERS;
  const index = Math.floor(Math.random() * pool.length);
  return pool[index] ?? pool[0]!;
}
