import { wordsFor } from './lib/words.js'

// The host glue opens the shared file on module load; a failed module cannot
// be re-imported in this document. Reload only when the person asks.
const retry = document.querySelector('[data-retry-start]')
retry.addEventListener('click', () => {
  retry.disabled = true
  window.location.reload()
})
try {
  await import('./app.js')
} catch (error) {
  console.error(error)
  const locale = await window.gugu.getContext().then((context) => context.locale, () => navigator.language)
  const words = wordsFor(locale)
  const status = document.getElementById('status')
  status.setAttribute('role', 'alert')
  if (!status.textContent) status.textContent = words.startFailed
  retry.textContent = words.retry
  retry.hidden = false
}
