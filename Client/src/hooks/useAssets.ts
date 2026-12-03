import { useEffect, useState } from 'react'
import type { Asset } from '../types'

export function useAssets() {
  const [assets, setAssets] = useState<Asset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        setLoading(true)
        setError(null)

        const res = await fetch('/api/assets')
        if (!res.ok) throw new Error(`HTTP ${res.status}`)

        const data: Asset[] = await res.json()

        if (!cancelled) {
          // berieme len tie, čo majú label
          setAssets(data.filter(a => a.label))
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load assets')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [])

  return { assets, loading, error }
}