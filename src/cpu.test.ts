import { expect, it } from 'vitest'
import { AssemblyError, createCpu, parseProgram, step } from './cpu'
import { examples } from './examples'

function run(code: string) {
  const program = parseProgram(code)
  let cpu = createCpu()
  for (let i = 0; i < program.length && !cpu.halted; i++) cpu = step(cpu, program)
  expect(cpu.halted).toBe(true)
  return cpu
}

it('逐条执行验收程序，仅 STORE 改写地址 16', () => {
  const program = parseProgram('MOV R0, 5\nMOV R1, 3\nADD R0, R1\nSTORE R0, [16]\nHALT')
  let cpu = createCpu()
  expect(cpu.memory).toEqual(Array(256).fill(0))
  const expected = [
    [1, 5, 0, 0, false],
    [2, 5, 3, 0, false],
    [3, 8, 3, 0, false],
    [4, 8, 3, 8, false],
    [5, 8, 3, 8, true],
  ]
  for (const row of expected) {
    cpu = step(cpu, program)
    expect([cpu.pc, cpu.registers[0], cpu.registers[1], cpu.memory[16], cpu.halted]).toEqual(row)
  }
})

it('忽略大小写、空行和注释，在首尾地址读写十六进制数', () => {
  const code = '; 注释\r\n\r\nmov r2, 0X2a ; 42\r\nSTORE R2, [0]\nload r1, [0]\nSTORE R1, [0xFF]\nLOAD R3, [255]'
  expect(parseProgram(code)[0].line).toBe(3)
  const cpu = run(code)
  expect(cpu.registers).toEqual([0, 42, 42, 42])
  expect([cpu.memory[0], cpu.memory[255]]).toEqual([42, 42])
})

it('加法上溢和减法下溢均保留低 16 位', () => {
  const cpu = run('MOV R0, 65535\nADD R0, 2\nSUB R1, R0\nMOV R2, -32768\nMOV R3, R1\nHALT')
  expect(cpu.registers).toEqual([1, 65535, 32768, 65535])
})

it('提前 HALT 后再次单步也不执行后续指令', () => {
  const program = parseProgram('HALT\nMOV R0, 9')
  const halted = step(createCpu(), program)
  expect(halted).toMatchObject({ pc: 1, halted: true })
  expect(step(halted, program)).toEqual(halted)
})

it.each([
  ['JMP 0', '未知指令'], ['MOV R4, 1', '寄存器'], ['ADD R1, R9', '寄存器'],
  ['MOV R0 5', '两个参数'], ['SUB R1,', '两个参数'], ['HALT R0', '不接受参数'],
  ['MOV R0, 0xZZ', '无法识别'], ['MOV R1, 1.5', '无法识别'],
  ['MOV R0, 65536', '超出范围'], ['ADD R3, -32769', '超出范围'],
  ['LOAD R0, 2', '内存地址'], ['STORE R1, [256]', '越界'], ['LOAD R2, [-1]', '越界'],
])('拒绝错误指令 %s 并指明原始行号', (line, reason) => {
  const parse = () => parseProgram('MOV R1, 7\n; 注释\n\n' + line)
  expect(parse).toThrow(AssemblyError)
  expect(parse).toThrow(new RegExp('第 4 行：.*' + reason))
})

it('拒绝仅含注释的空程序', () => {
  expect(() => parseProgram('; 没有指令\n')).toThrow('至少一条指令')
})

it.each([
  [0, 0, 16, 8],
  [1, 2, 65, 25],
  [2, 3, 255, 65535],
])('示例索引 %i 的寄存器和内存结果正确', (index, reg, address, value) => {
  const cpu = run(examples[index].code)
  expect(cpu.registers[reg]).toBe(value)
  expect(cpu.memory[address]).toBe(value)
})
