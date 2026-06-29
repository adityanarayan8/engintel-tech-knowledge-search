import type { NextConfig } from 'next'

const config: NextConfig = {
  output: process.env.VERCEL || process.env.NETLIFY ? undefined : 'standalone',
  serverExternalPackages: ['postgres'],
}

export default config
