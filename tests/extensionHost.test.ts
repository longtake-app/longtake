import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Extension } from '../src/extensions/extensionTypes'
import { askPage, enterPage, hearReply, runCommand } from '../src/extensions/livingPages'
import { readFound } from '../src/extensions/subtitleSources'

const read = (file: string) => readFileSync(`extension-host/${file}`, 'utf8')

/** The names that an interface of the definitions promises. */
function promised(name: string): string[] {
  const source = ts.createSourceFile('a.d.ts', read('longtake.d.ts'), ts.ScriptTarget.Latest)
  const found = source.statements.find(
    (each): each is ts.InterfaceDeclaration =>
      ts.isInterfaceDeclaration(each) && each.name.text === name,
  )
  return found!.members.map((member) => (member.name as ts.Identifier).text).toSorted()
}

type Host = Record<string, unknown> & { onCommand: (name: string, run: () => void) => void }
let host: Host

beforeEach(() => {
  // The script of the host as a page of an extension runs it.
  new Function(read('longtake.js'))()
  host = (window as never as { longtake: Host }).longtake
})
afterEach(() => vi.restoreAllMocks())

describe('what the definitions promise', () => {
  it('is what the host script brings, no more and no less', () => {
    expect(Object.keys(host).toSorted()).toEqual(promised('Longtake'))
    expect(Object.keys(host.queue as object).toSorted()).toEqual(promised('Queue'))
    expect(Object.keys(host.engine as object).toSorted()).toEqual(promised('Engine'))
  })
})

describe('a page that lives', () => {
  const extension = { identifier: 'example.one' } as Extension

  it('gets commands and questions, and its answers find their way back', async () => {
    const sent: Record<string, unknown>[] = []
    const send = (message: object) => void sent.push(message as Record<string, unknown>)
    const leave = enterPage({ identifier: 'example.one', hasFilm: true, send })
    expect(runCommand(extension, 'toggle')).toBe(true)
    expect(sent[0]).toEqual({ longtake: 'command', command: 'toggle' })
    const answer = askPage(extension, 'searchSubtitles', { title: 'Show' })
    hearReply(sent[1]!.question, ['found'])
    expect(await answer).toEqual(['found'])
    leave()
    expect(runCommand(extension, 'toggle')).toBe(false)
    await expect(askPage(extension, 'searchSubtitles', {})).rejects.toThrow('not running')
  })

  it('may send nonsense, of which nothing is kept', () => {
    expect(readFound('all of them')).toEqual([])
    const found = [null, {}, { identifier: 'a' }, { identifier: 'b', title: 'B', language: 7 }]
    expect(readFound(found)).toEqual([
      { identifier: 'b', title: 'B', language: null, detail: null },
    ])
    const many = Array(500).fill({ identifier: 'one', title: 'x' })
    expect(readFound(many)).toHaveLength(60)
  })
})
