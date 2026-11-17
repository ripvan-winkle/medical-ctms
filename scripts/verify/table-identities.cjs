const fs = require('node:fs')
const path = require('node:path')
const { parse: parseSfc } = require('@vue/compiler-sfc')
const { parse: parseTemplate } = require('@vue/compiler-dom')
const root = path.resolve(__dirname, '../../src')
const seen = new Map()
let count = 0
function visit(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) { visit(file); continue }
    if (!entry.name.endsWith('.vue')) continue
    const text = fs.readFileSync(file, 'utf8')
    const template = parseSfc(text).descriptor.template
    if (template) {
      const inspect = (node, repeated = false) => {
        if (node.type === 1) {
          repeated ||= node.props.some(prop => prop.type === 7 && prop.name === 'for')
          if (node.tag === 'el-table' && repeated && !node.props.some(prop => prop.type === 7 && prop.name === 'bind' && prop.arg?.content === 'data-ctms-table-variant' && prop.exp)) {
            throw new Error(`Repeated table without a variant: ${file}`)
          }
        }
        for (const child of node.children || []) inspect(child, repeated)
      }
      inspect(parseTemplate(template.content))
    }
    for (const match of text.matchAll(/<el-table(?=[\s>])[^>]*>/gs)) {
      const id = match[0].match(/\bdata-ctms-table-id="([^"]+)"/)
      if (!id) throw new Error(`Table without stable ID: ${file}`)
      if (seen.has(id[1])) throw new Error(`Duplicate table ID ${id[1]}: ${seen.get(id[1])} and ${file}`)
      seen.set(id[1], file)
      count++
    }
  }
}
visit(root)
console.log(`Verified ${count} distinct table IDs`)
