import { createPublicApp, PUBLIC_HOST } from './publicApp.js'

try {
  const { server, port } = await createPublicApp()
  server.once('error', () => {
    console.error('CTMS public service could not bind the configured loopback port.')
    process.exitCode = 1
  })
  server.listen(port, PUBLIC_HOST, () => console.info(`CTMS public service listening on ${PUBLIC_HOST}:${port}`))
} catch (error) {
  const known = ['origin_config', 'port_config', 'session_config', 'transport_config', 'accounts_config', 'build_config', 'task_storage_config']
  console.error(`CTMS public service did not start: ${known.includes(error.message) ? error.message : 'startup_error'}`)
  process.exitCode = 1
}
