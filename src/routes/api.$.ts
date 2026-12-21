import { createFileRoute } from '@tanstack/react-router'
import { handleApi } from '../server/api.server.js'

export const Route = createFileRoute('/api/$')({
  server: { handlers: { GET: handleApi, POST: handleApi, PUT: handleApi, DELETE: handleApi } },
})
