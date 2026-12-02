import { avatars, avatarStyleOptions, type Avatar, type AvatarStyle } from '@bimasa/shared'

export type AvatarField = 'avatar' | keyof AvatarStyle

export function chooseDifferent<T>(values: readonly T[], current?: T, random = Math.random): T {
  const choices = values.filter(value => value !== current)
  return choices[Math.floor(random() * choices.length)]!
}

function randomizeStyle(style: AvatarStyle, field: keyof AvatarStyle, random: () => number): AvatarStyle {
  const values: readonly string[] = avatarStyleOptions[field]
  const current = style[field] ?? values[0]
  return { ...style, [field]: chooseDifferent(values, current, random) }
}

export function randomizeAvatar(
  current: {avatar: Avatar; avatarStyle: AvatarStyle},
  fields: readonly AvatarField[],
  locked: readonly AvatarField[],
  random = Math.random,
) {
  let {avatar, avatarStyle} = current
  for (const field of fields) {
    if (locked.includes(field)) continue
    if (field === 'avatar') avatar = chooseDifferent(avatars, avatar, random)
    else avatarStyle = randomizeStyle(avatarStyle, field, random)
  }
  return {avatar, avatarStyle}
}
