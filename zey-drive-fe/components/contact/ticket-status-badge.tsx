"use client"

import { useTranslations } from 'next-intl'
import { CheckCircle2, Clock, Eye, Lock, type LucideIcon } from 'lucide-react'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import type { ContactThread } from '@/lib/api/contact'

type Status = ContactThread['status']

const STATUS_STYLE: Record<Status, { variant: BadgeProps['variant']; icon: LucideIcon }> = {
  NEW: { variant: 'highlight-soft', icon: Clock },
  READ: { variant: 'soft', icon: Eye },
  REPLIED: { variant: 'success', icon: CheckCircle2 },
  CLOSED: { variant: 'outline', icon: Lock },
}

export function TicketStatusBadge({ status }: { status: Status }) {
  const t = useTranslations('contactTrackPage.status')
  const { variant, icon: Icon } = STATUS_STYLE[status] ?? STATUS_STYLE.NEW
  return (
    <Badge variant={variant} className="h-7 px-3 text-sm">
      <Icon />
      {t(status in STATUS_STYLE ? status : 'NEW')}
    </Badge>
  )
}
