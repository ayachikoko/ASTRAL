import { expect, it } from 'vitest'
import { AssemblyError, createCpu, parseProgram, step } from './cpu'

function run(code: string) {
  const program = parseProgram(code)
  let cpu = createCpu()
  for (let i = 0; i < 100 && !cpu.halted; i++) cpu = step(cpu, program)
  expect(cpu.halted).toBe(true)
  return cpu
}

it('跳转地址按指令计数，源行号保留空行、标签和注释', () => {
  const code = 'jmp _End2\n; ignored:\n\nstart: INC R1\n_End2: ; 入口\nJMP Start'
  expect(parseProgram(code)).toMatchObject([
    { op: 'JMP', target: 2, line: 1 },
    { op: 'INC', line: 4 },
    { op: 'JMP', target: 1, line: 6 },
  ])
})

it.each([
  ['JZ', 0, 0], ['JZ', 1, 1], ['JNZ', 0, 1], ['JNZ', 1, 0],
  ['JMP', 0, 0], ['JMP', 1, 0],
])('%s 在比较 0 和 %i 后选择正确路径', (op, rhs, expected) => {
  const cpu = run(`CMP R0, ${rhs}\n${op} end\nINC R1\nend: HALT`)
  expect(cpu.registers[1]).toBe(expected)
  expect(cpu.executed).toBe(3 + Number(expected))
})

it('验收程序执行 43 条指令后停机，PC 不等于累计条数', () => {
  const cpu = run(`MOV R0, 0
MOV R1, 1

loop:
ADD R0, R1
ADD R1, 1
CMP R1, 11
JNZ loop
HALT`)
  expect(cpu).toMatchObject({
    pc: 7, executed: 43, registers: [55, 11, 0, 0],
    flags: { ZF: 1, SF: 0, CF: 0, OF: 0 },
  })
})

it.each([
  ['1bad: HALT', '非法标签'], ['R2: HALT', '非法标签'],
  ['bad-name: HALT', '非法标签'], ['Again: HALT', '重复标签'],
  ['orphan:', '没有可执行指令'], ['JNZ missing', '未定义标签'],
  ['JZ R0', '跳转目标'], ['JMP', '跳转目标'], ['JMP again, x', '跳转目标'],
  ['DEC R1, R2', '一个寄存器'], ['CMP R0', '两个参数'],
])('拒绝 %s，错误定位到原始第 4 行', (bad, reason) => {
  const parse = () => parseProgram('again: INC R0\n; 注释\n\n' + bad)
  expect(parse).toThrow(AssemblyError)
  expect(parse).toThrow(new RegExp('第 4 行：.*' + reason))
})

it.each([
  // 初值、操作、写回值、ZF、SF、CF、OF
  [32767, 'ADD R0, 1', 32768, 0, 1, 0, 1],
  [32768, 'ADD R0, R0', 0, 1, 0, 1, 1],
  [65535, 'ADD R0, 1', 0, 1, 0, 1, 0],
  [0, 'SUB R0, 1', 65535, 0, 1, 1, 0],
  [32768, 'SUB R0, 1', 32767, 0, 0, 0, 1],
  [32767, 'CMP R0, -1', 32767, 0, 1, 1, 1],
  [9, 'CMP R0, R0', 9, 1, 0, 0, 0],
  [65535, 'INC R0', 0, 1, 0, 1, 0],
  [32767, 'INC R0', 32768, 0, 1, 0, 1],
  [0, 'DEC R0', 65535, 0, 1, 1, 0],
  [32768, 'DEC R0', 32767, 0, 0, 0, 1],
])('从 %i 执行 %s，核对写回值和四个标志', (initial, op, result, ZF, SF, CF, OF) => {
  const cpu = run(`MOV R0, ${initial}\n${op}`)
  expect(cpu.registers[0]).toBe(result)
  expect(cpu.flags).toEqual({ ZF, SF, CF, OF })
})

it('数据传送、各类跳转及 HALT 保留标志，下一次算术运算重新计算', () => {
  const code = 'CMP 32767, -1\nMOV R0, 1\nSTORE R0, [0]\nLOAD R1, [0]\nJZ end\nJNZ go\ngo: JMP end\nend: HALT'
  expect(run(code).flags).toEqual({ ZF: 0, SF: 1, CF: 1, OF: 1 })
  expect(run('CMP 32767, -1\nINC R2').flags).toEqual({ ZF: 0, SF: 0, CF: 0, OF: 0 })
})
