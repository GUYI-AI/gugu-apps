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
  const status = document.getElementById('status')
  status.setAttribute('role', 'alert')
  if (!status.textContent) status.textContent = '无法读取輪廻転生的数据。'
  retry.hidden = false
}
