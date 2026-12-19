/** Avatar sizes of the design, in pixels (28: the account button of the top bar, 36: the account menu). */
export const AVATAR_SIZES = [16, 20, 24, 28, 32, 36, 48, 80, 96] as const
export type AvatarSize = (typeof AVATAR_SIZES)[number]
