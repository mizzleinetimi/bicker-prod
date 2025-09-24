// Audio processing utilities
export const generateSlug = (title?: string | null): string => {
  const safe = (title ?? '').toString();
  const slug = safe
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();

  // Fallback if slug becomes empty
  return slug || 'untitled';
};

export const formatDuration = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export const validateAudioDuration = (duration: number): boolean => {
  return duration > 0 && duration <= 10;
};

export const generateUniqueSlug = async (baseSlug: string): Promise<string> => {
  // In a real implementation, this would check the database for existing slugs
  // and append a number if needed
  return baseSlug;
};

export const profanityFilter = (text: string): boolean => {
  // Basic profanity filter - in production, use a more comprehensive solution
  const badWords = ['spam', 'hate', 'abuse']; // Add more as needed
  const lowerText = text.toLowerCase();
  return !badWords.some(word => lowerText.includes(word));
};