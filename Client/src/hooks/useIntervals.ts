import { useEffect, useState } from 'react'

export function useIntervals() {
  const [intervals, setIntervals] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const res = await fetch('/api/intervals')
        if (!res.ok) throw new Error(`HTTP ${res.status}`)

        const data: string[] = await res.json()
        if (!cancelled) setIntervals(data)
      } catch (err) {
        console.error('Failed to load intervals', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [])

  return { intervals, loading }
}