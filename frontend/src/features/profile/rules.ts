/**
 * What a profile may hold. The server decides (backend `DisplayName`, `Bio`, `Avatar`); these checks only give a quick
 * answer, and must say the same.
 */
export const NAME_MAX_LENGTH = 100
export const BIO_MAX_LENGTH = 500
export const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
export const PICTURE_MAX_BYTES = 2 * 1024 * 1024

/** What is wrong with a name, or null. */
export function nameError(name: string): string | null {
  const length = name.trim().length
  if (length === 0) return 'Name is required.'
  return length > NAME_MAX_LENGTH ? `Name must be at most ${NAME_MAX_LENGTH} characters.` : null
}

/** What is wrong with an about text, or null. */
export function bioError(bio: string): string | null {
  return bio.trim().length > BIO_MAX_LENGTH ? `About you must be at most ${BIO_MAX_LENGTH} characters.` : null
}

/** Why a chosen file cannot become the picture, or null. */
export function pictureError(file: Pick<File, 'type' | 'size'>): string | null {
  if (!PICTURE_TYPES.includes(file.type)) return 'Choose a PNG, JPG or WebP picture.'
  if (file.size > PICTURE_MAX_BYTES) return 'The picture must be at most 2 MB.'
  return file.size === 0 ? 'The file is empty.' : null
}
