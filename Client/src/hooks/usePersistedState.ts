import { useState } from 'react'

export function usePersistedState<T>(key: string, defaultValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key)
      if (saved !== null) {
        return JSON.parse(saved) as T
      }
    } catch (e) {
      console.error(`Error reading localStorage key "${key}":`, e)
    }
    return defaultValue
  })

  const setPersistedState = (value: T | ((prev: T) => T)) => {
    setState(prev => {
      const nextValue = value instanceof Function ? value(prev) : value
      try {
        localStorage.setItem(key, JSON.stringify(nextValue))
      } catch (e) {
        console.error(`Error writing localStorage key "${key}":`, e)
      }
      return nextValue
    })
  }

  return [state, setPersistedState]
}