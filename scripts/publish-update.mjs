// Gera a pasta updates/ a partir de web/dist (o programa baixa daqui sozinho)
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, statSync } from 'fs'
import { createHash } from 'crypto'
import { join, relative } from 'path'
const root = new URL('..', import.meta.url).pathname
const dist = join(root, 'web/dist'), out = join(root, 'updates')
const { version } = JSON.parse(readFileSync(join(root, 'web/package.json'), 'utf8'))
const notes = process.argv.slice(2).join(' ')
const dir = 'v' + version
rmSync(join(out, 'web'), { recursive: true, force: true }); mkdirSync(out, { recursive: true })
cpSync(dist, join(out, 'web'), { recursive: true })
cpSync(dist, join(out, dir), { recursive: true })
const walk = (d) => readdirSync(d).flatMap((f) => statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)])
const files = walk(join(out, 'web')).map((f) => ({ path: relative(join(out, 'web'), f), sha256: createHash('sha256').update(readFileSync(f)).digest('hex') }))
writeFileSync(join(out, 'latest.json'), JSON.stringify({ version, dir, minShell: '0.3.0', notes, files }, null, 2))
writeFileSync(join(out, dir, 'manifest.json'), JSON.stringify({ version, dir, minShell: '0.3.0', notes, files }))
console.log('updates/ pronto para a versão', version, files.length, 'arquivos')
