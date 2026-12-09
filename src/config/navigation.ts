import {
  Heart,
  HeartHandshake,
  House,
  MessageCircleHeart,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'

export type PrimaryTab = {
  path: string
  labelKey: string
  icon: LucideIcon
}

export const primaryTabs: PrimaryTab[] = [
  { path: '/', labelKey: 'navigation.home', icon: House },
  { path: '/missions', labelKey: 'navigation.missions', icon: Sparkles },
  {
    path: '/connect',
    labelKey: 'navigation.connect',
    icon: MessageCircleHeart,
  },
  { path: '/repair', labelKey: 'navigation.repair', icon: HeartHandshake },
  { path: '/profile', labelKey: 'navigation.profile', icon: Heart },
]
