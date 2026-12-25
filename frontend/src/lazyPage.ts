import { lazy, type ComponentType } from 'react'

const RELOAD_KEY = 'zenail.chunkReloadAt'
const RELOAD_COOLDOWN_MS = 60_000

/**
 * React.lazy for a route page. A tab left open across a deploy asks for chunks
 * that no longer exist, so the first failure reloads the page to get the new build.
 */
export function lazyPage(load: () => Promise<ComponentType>) {
  return lazy(async () => {
    try {
      return { default: await load() }
    } catch (error) {
      const lastReload = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
      if (Date.now() - lastReload < RELOAD_COOLDOWN_MS) throw error
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
      window.location.reload()
      return new Promise<never>(() => {})
    }
  })
}
