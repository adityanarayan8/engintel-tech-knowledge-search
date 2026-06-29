import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'

const url = process.env.DATABASE_URL || 'postgres://edks:edks@localhost:5440/edks'
const sql = postgres(url, { max: 1 })

migrate(drizzle(sql), { migrationsFolder: './drizzle' })
  .then(() => console.log('migrations applied'))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => sql.end())
