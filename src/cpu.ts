export const MEMORY_SIZE = 256
export const registers = ['R0', 'R1', 'R2', 'R3'] as const

type Operand = { reg: number } | { value: number }
export type Instruction = { line: number; text: string } & (
  | { op: 'MOV' | 'ADD' | 'SUB'; dest: number; source: Operand }
  | { op: 'LOAD' | 'STORE'; reg: number; address: number }
  | { op: 'HALT' }
)

export class AssemblyError extends Error {
  constructor(public line: number, reason: string) {
    super(line ? '第 ' + line + ' 行：' + reason : reason)
  }
}

function register(token: string, line: number) {
  const reg = registers.findIndex(name => name === token.toUpperCase())
  if (reg < 0) throw new AssemblyError(line, '无效寄存器「' + token + '」，请使用 R0 至 R3。')
  return reg
}

function literal(token: string, line: number) {
  if (!/^-?(?:0x[\da-f]+|\d+)$/i.test(token)) {
    throw new AssemblyError(line, '无法识别「' + token + '」，请使用十进制整数或 0x 开头的十六进制数。')
  }
  return token.startsWith('-') ? -Number(token.slice(1)) : Number(token)
}

function operand(token: string, line: number): Operand {
  if (/^r/i.test(token)) return { reg: register(token, line) }
  const value = literal(token, line)
  if (value < -32768 || value > 65535) {
    throw new AssemblyError(line, '立即数超出范围（-32768 至 65535）。')
  }
  return { value: value & 0xffff }
}

export function parseProgram(code: string): Instruction[] {
  const program: Instruction[] = []
  for (const [index, raw] of code.split(/\r?\n/).entries()) {
    const line = index + 1
    const text = raw.split(';')[0].trim()
    if (!text) continue
    const word = text.split(/\s/)[0]
    const op = word.toUpperCase()
    const args = text.slice(word.length).trim()
    if (op === 'HALT') {
      if (args) throw new AssemblyError(line, 'HALT 不接受参数。')
      program.push({ op, line, text })
      continue
    }
    if (op !== 'MOV' && op !== 'ADD' && op !== 'SUB' && op !== 'LOAD' && op !== 'STORE') {
      throw new AssemblyError(line, '未知指令「' + word + '」。')
    }
    const parts = args.split(',').map(part => part.trim())
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new AssemblyError(line, op + ' 需要两个参数，请用英文逗号分隔。')
    }
    const reg = register(parts[0], line)
    if (op === 'LOAD' || op === 'STORE') {
      const match = /^\[\s*(.*?)\s*\]$/.exec(parts[1])
      if (!match) throw new AssemblyError(line, '内存地址应写成 [16] 或 [0x10]。')
      const address = literal(match[1], line)
      if (address < 0 || address >= MEMORY_SIZE) {
        throw new AssemblyError(line, '内存地址越界，仅可访问 0 至 255。')
      }
      program.push({ op, reg, address, line, text })
    } else {
      program.push({ op, dest: reg, source: operand(parts[1], line), line, text })
    }
  }
  if (!program.length) throw new AssemblyError(0, '请输入至少一条指令。')
  return program
}

export interface Cpu {
  pc: number
  registers: number[]
  memory: number[]
  halted: boolean
}

export function createCpu(): Cpu {
  return { pc: 0, registers: [0, 0, 0, 0], memory: Array(MEMORY_SIZE).fill(0), halted: false }
}

// 每步产生新状态。写回寄存器时保留低 16 位，内存仅在 STORE 时复制。
export function step(cpu: Cpu, program: Instruction[]): Cpu {
  if (cpu.halted) return cpu
  const inst = program[cpu.pc]
  if (!inst) return { ...cpu, halted: true }
  const pc = cpu.pc + 1
  const next = { ...cpu, pc, halted: inst.op === 'HALT' || pc === program.length }
  if (inst.op === 'HALT') return next
  if (inst.op === 'STORE') {
    next.memory = cpu.memory.slice()
    next.memory[inst.address] = cpu.registers[inst.reg]
    return next
  }
  next.registers = cpu.registers.slice()
  if ('address' in inst) {
    next.registers[inst.reg] = cpu.memory[inst.address]
  } else {
    const left = cpu.registers[inst.dest]
    const right = 'reg' in inst.source ? cpu.registers[inst.source.reg] : inst.source.value
    const result = inst.op === 'MOV' ? right : inst.op === 'ADD' ? left + right : left - right
    next.registers[inst.dest] = result & 0xffff
  }
  return next
}
