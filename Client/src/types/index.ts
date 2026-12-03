export type Candle = {
  timestamp: number
  dateTime: string
  open: number
  high: number
  low: number
  close: number
}

export type GraphicTick = {
  symbol: string
  timestamp: number
  price: number
  dateTime: string
}

export type GraphicCandle = {
  symbol: string
  timestamp: number
  open: number
  high: number
  low: number
  close: number
}

export type ConnectionStatus =
  | 'CONNECTING'
  | 'LIVE'
  | 'DISCONNECTED'
  | 'CONNECTION ERROR'
  | 'WAITING FOR DATA'


export type Asset = {
  symbol: string | null
  label: string | null
  isOTC: boolean
}