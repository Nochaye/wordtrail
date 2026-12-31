import { TAROT_CARDS } from './tarot.js'

export const PRESET_AVATARS = [
  { id: 'preset-bear', name: '小熊', image: 'art/om-1f43b.svg' },
  { id: 'preset-frog', name: '小青蛙', image: 'art/om-1f438.svg' },
  { id: 'preset-duck', name: '小鸭子', image: 'art/om-1f986.svg' },
  { id: 'preset-giraffe', name: '长颈鹿', image: 'art/om-1f992.svg' },
  { id: 'preset-elephant', name: '小象', image: 'art/om-1f418.svg' },
  { id: 'preset-sheep', name: '小绵羊', image: 'art/om-1f411.svg' },
  { id: 'preset-croc', name: '小鳄鱼', image: 'art/om-1f40a.svg' },
  { id: 'preset-melon', name: '大西瓜', image: 'art/om-1f349.svg' }
]

export const AVATARS = [...PRESET_AVATARS, ...TAROT_CARDS]
export function avatarFor(value) {
  return AVATARS.find(a => a.id === value || a.image === value) || PRESET_AVATARS[0]
}
