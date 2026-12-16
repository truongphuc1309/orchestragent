/** Avatar sizes of the design, in pixels. */
export const AVATAR_SIZES = [16, 20, 24, 32, 48, 80, 96] as const
export type AvatarSize = (typeof AVATAR_SIZES)[number]
