export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.PHOTTLY_MODE?.trim() === 'saas') {
    const { startCollector } = await import('./server/collector');
    startCollector();
  }
}
