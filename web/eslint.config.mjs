import coreWebVitals from 'eslint-config-next/core-web-vitals'

const config = [
  { ignores: ['.next/**', 'src/generated/**', 'drizzle/**'] },
  ...coreWebVitals,
]

export default config
