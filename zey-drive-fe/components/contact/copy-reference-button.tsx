"use client"

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface CopyReferenceButtonProps {
  reference: string
  label: string
  copiedLabel: string
}

export function CopyReferenceButton({ reference, label, copiedLabel }: CopyReferenceButtonProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard
      .writeText(reference)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      })
      .catch((err) => console.error('Failed to copy reference', err))
  }

  return (
    <Button type="button" variant="ghost" size="icon" onClick={handleCopy} aria-label={copied ? copiedLabel : label} title={copied ? copiedLabel : label}>
      {copied ? <Check className="text-success" /> : <Copy />}
    </Button>
  )
}
