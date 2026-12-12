/** App-owned tool policy vocabulary. No device-action registry or host implementation. */
export type Args = Record<string, unknown>
export type DeviceActionRisk = 'low' | 'medium' | 'high'
export interface SelfApp { pids: ReadonlySet<number>; names: ReadonlySet<string> }
export const str = (args: Args, key: string): string => typeof args[key] === 'string' ? args[key].trim() : ''
export const num = (args: Args, key: string): number | undefined => typeof args[key] === 'number' && Number.isFinite(args[key]) ? args[key] : undefined

/** MCP represents window IDs beyond JavaScript's safe integer range as decimal strings. */
export type WindowId = number | string
export function isWindowId(value: unknown): value is WindowId {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0
  return typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value)
    && (value.length < 20 || value <= '18446744073709551615')
}
