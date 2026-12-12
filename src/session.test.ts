import { expect, it } from 'vitest'
import { loadExample, LOG_LIMIT, RUN_LIMIT, update } from './session'

function start(code: string) {
  return update(update(loadExample(0), { type: 'edit', code }), { type: 'run' })
}

function ticks(state: ReturnType<typeof start>, count: number) {
  for (let i = 0; i < count; i++) state = update(state, { type: 'tick' })
  return state
}

it('自跳转触发连续执行保护，单步不受限，重新运行有独立额度', () => {
  const loop = start('again: JMP again')
  const paused = ticks(loop, RUN_LIMIT + 3)
  expect(paused.status).toBe('已暂停')
  expect(paused.cpu).toMatchObject({ executed: RUN_LIMIT, pc: 0, halted: false })
  expect(paused.log.at(-1)?.tag).toBe('保护')
  const manual = update(paused, { type: 'step' })
  expect(manual.cpu.executed).toBe(RUN_LIMIT + 1)
  const resumed = update(manual, { type: 'run' })
  const beforeLimit = ticks(resumed, RUN_LIMIT - 1)
  expect(beforeLimit.status).toBe('运行中')
  const stopped = ticks(beforeLimit, 1)
  expect(stopped.status).toBe('已暂停')
  expect(stopped.cpu.executed).toBe(2 * RUN_LIMIT + 1)
  expect(stopped.log).toHaveLength(LOG_LIMIT)
})

it('恰好在步数上限停机，以实际停机为准', () => {
  const result = ticks(start('INC R0\n'.repeat(RUN_LIMIT - 1) + 'HALT'), RUN_LIMIT)
  expect(result.status).toBe('已停止')
  expect(result.log.at(-1)?.tag).toBe('停止')
})

it('手动暂停和重置后，排队中的 tick 不能继续改变 CPU', () => {
  const paused = update(ticks(start('a: INC R0\nJMP a'), 5), { type: 'pause' })
  expect(ticks(paused, 1)).toBe(paused)
  const reset = update(paused, { type: 'reset' })
  expect(ticks(reset, 1)).toBe(reset)
  expect(reset.cpu.executed).toBe(0)
  expect(reset.cpu.registers[0]).toBe(0)
})

it('前向条件跳转到紧邻指令时也按条件记录是否跳转', () => {
  const result = ticks(start('CMP 1, 1\nJZ yes\nyes: JNZ no\nno: HALT'), 4)
  expect(result.log[1].flags?.ZF).toBe(1)
  expect(result.log[2].message).toContain('跳转至 yes')
  expect(result.log[3].message).toContain('未跳转')
})

it('比较后高亮改变的标志，跳转保留标志并取消变化高亮', () => {
  const cmp = ticks(start('CMP 0, 1\nJNZ next\nINC R1\nnext: HALT'), 1)
  expect(cmp.changedFlags).toEqual(['SF', 'CF'])
  const jumped = ticks(cmp, 1)
  expect(jumped.changedFlags).toEqual([])
  expect(jumped.cpu.pc).toBe(3)
  expect(jumped.cpu.flags).toEqual(cmp.cpu.flags)
})

it.each([
  [3, 5, [7, 1, 0, 0], { ZF: 1, SF: 0, CF: 0, OF: 0 }],
  [4, 43, [55, 11, 0, 0], { ZF: 1, SF: 0, CF: 0, OF: 0 }],
  [5, 6, [32768, 65535, 0, 0], { ZF: 0, SF: 1, CF: 1, OF: 0 }],
] as const)('示例索引 %i 的寄存器、标志、累计条数和日志一致', (index, count, registers, flags) => {
  const result = ticks(update(loadExample(index), { type: 'run' }), 50)
  expect(result.status).toBe('已停止')
  expect(result.cpu).toMatchObject({ registers, flags, executed: count })
  const records = result.log.filter(entry => entry.pc !== undefined)
  expect(records).toHaveLength(count)
  for (const [i, entry] of records.entries()) {
    expect(entry.count).toBe(i + 1)
    expect(entry.instruction).toBe(result.program[entry.pc!].text)
  }
  if (index === 4) {
    expect(records.filter(entry => entry.message.includes('跳转至'))).toHaveLength(9)
    expect(records.filter(entry => entry.message.includes('未跳转'))).toHaveLength(1)
  }
})
