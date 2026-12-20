import { createContext, use } from 'react'
import { todayISO } from './date.ts'

export interface LiveState {
  today: string
  liveCount: number
}

export const LiveContext = createContext<LiveState>({ today: todayISO(), liveCount: 0 })

export const useLive = () => use(LiveContext)
