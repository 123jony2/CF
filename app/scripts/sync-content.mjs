import { cp, mkdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const appRoot = fileURLToPath(new URL('../', import.meta.url))
const repositoryRoot = path.resolve(appRoot, '..')
const output = path.join(appRoot, 'public', 'content')

await rm(output, { recursive: true, force: true })
await mkdir(output, { recursive: true })
await cp(path.join(repositoryRoot, 'README.md'), path.join(output, 'README.md'))
await cp(path.join(repositoryRoot, 'homework'), path.join(output, 'homework'), { recursive: true })
await cp(path.join(repositoryRoot, 'cases'), path.join(output, 'cases'), { recursive: true })

console.log('Course content synced to public/content')
