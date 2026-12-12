export const MEMORY_SIZE = 256
export const registers = ['R0', 'R1', 'R2', 'R3'] as const

type Operand = { reg: number } | { value: number }
type Source = { line: number; text: string }
type Jump = { op: 'JMP' | 'JZ' | 'JNZ'; label: string; target: number }
export type Instruction = Source & (
  | { op: 'MOV' | 'ADD' | 'SUB'; dest: number; source: Operand }
  | { op: 'INC' | 'DEC'; dest: number }
  | { op: 'CMP'; left: Operand; right: Operand }
  | Jump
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

const labelPattern = /^[a-z_][a-z0-9_]*$/i

// 第一遍只给有效指令分配 PC，保留源行号供编辑器和错误提示使用。
export function parseProgram(code: string): Instruction[] {
  const labels = new Map<string, { pc: number; line: number }>()
  const lines: Source[] = []
  for (const [index, raw] of code.split(/\r?\n/).entries()) {
    const line = index + 1
    let text = raw.split(';')[0].trim()
    const colon = text.indexOf(':')
    if (colon >= 0) {
      const name = text.slice(0, colon).trim()
      const key = name.toUpperCase()
      if (!labelPattern.test(name) || /^R\d+$/.test(key) || text.lastIndexOf(':') !== colon) {
        throw new AssemblyError(line, '非法标签，请用字母或下划线开头，每行最多一个标签，不能使用寄存器名。')
      }
      const previous = labels.get(key)
      if (previous) throw new AssemblyError(line, '重复标签「' + name + '」，首次定义在第 ' + previous.line + ' 行。')
      labels.set(key, { pc: lines.length, line })
      text = text.slice(colon + 1).trim()
    }
    if (text) lines.push({ line, text })
  }
  for (const [name, { pc, line }] of labels) {
    if (pc === lines.length) throw new AssemblyError(line, '标签「' + name + '」后没有可执行指令。')
  }
  if (!lines.length) throw new AssemblyError(0, '请输入至少一条指令。')

  // 第二遍解析操作数和跳转目标，因此前向、后向引用使用同一张表。
  const program: Instruction[] = []
  for (const { line, text } of lines) {
    const word = text.split(/\s/)[0]
    const op = word.toUpperCase()
    const args = text.slice(word.length).trim()
    if (op === 'HALT') {
      if (args) throw new AssemblyError(line, 'HALT 不接受参数。')
      program.push({ op, line, text })
      continue
    }
    if (op === 'JMP' || op === 'JZ' || op === 'JNZ') {
      if (!labelPattern.test(args) || /^R\d+$/i.test(args)) {
        throw new AssemblyError(line, op + ' 的跳转目标无效（未知指令标签格式），请填写一个标签名。')
      }
      const target = labels.get(args.toUpperCase())
      if (!target) throw new AssemblyError(line, '未定义标签「' + args + '」。')
      program.push({ op, label: args, target: target.pc, line, text })
      continue
    }
    if (op === 'INC' || op === 'DEC') {
      if (!args || args.includes(',')) throw new AssemblyError(line, op + ' 需要一个寄存器。')
      program.push({ op, dest: register(args, line), line, text })
      continue
    }
    if (op !== 'MOV' && op !== 'ADD' && op !== 'SUB' && op !== 'LOAD' && op !== 'STORE' && op !== 'CMP') {
      throw new AssemblyError(line, '未知指令「' + word + '」。')
    }
    const parts = args.split(',').map(part => part.trim())
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new AssemblyError(line, op + ' 需要两个参数，请用英文逗号分隔。')
    }
    if (op === 'CMP') {
      program.push({ op, left: operand(parts[0], line), right: operand(parts[1], line), line, text })
      continue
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
  return program
}

export const flagNames = ['ZF', 'SF', 'CF', 'OF'] as const
export type Flags = Record<typeof flagNames[number], 0 | 1>

export interface Cpu {
  pc: number
  executed: number
  flags: Flags
  registers: number[]
  memory: number[]
  halted: boolean
}

export function createCpu(): Cpu {
  return {
    pc: 0, executed: 0, flags: { ZF: 0, SF: 0, CF: 0, OF: 0 },
    registers: [0, 0, 0, 0], memory: Array(MEMORY_SIZE).fill(0), halted: false,
  }
}

export function jumpTaken(inst: Jump, flags: Flags) {
  return inst.op === 'JMP' || (inst.op === 'JZ' ? flags.ZF === 1 : flags.ZF === 0)
}

function arithmetic(a: number, b: number, subtract: boolean) {
  const raw = subtract ? a - b : a + b
  const value = raw & 0xffff
  // 加法看同号、减法看异号，且结果符号与左操作数不同。
  const signs = subtract ? (a ^ b) : ~(a ^ b)
  const flags: Flags = {
    ZF: value === 0 ? 1 : 0,
    SF: value & 0x8000 ? 1 : 0,
    CF: raw < 0 || raw > 0xffff ? 1 : 0,
    OF: signs & (a ^ value) & 0x8000 ? 1 : 0,
  }
  return { value, flags }
}

// 每步产生新状态。写回寄存器时保留低 16 位，内存仅在 STORE 时复制。
export function step(cpu: Cpu, program: Instruction[]): Cpu {
  if (cpu.halted) return cpu
  const inst = program[cpu.pc]
  if (!inst) return { ...cpu, halted: true }
  const pc = 'target' in inst && jumpTaken(inst, cpu.flags) ? inst.target : cpu.pc + 1
  const next = { ...cpu, pc, executed: cpu.executed + 1, halted: inst.op === 'HALT' || pc === program.length }
  if (inst.op === 'HALT' || 'target' in inst) return next
  const read = (arg: Operand) => 'reg' in arg ? cpu.registers[arg.reg] : arg.value
  if (inst.op === 'CMP') {
    next.flags = arithmetic(read(inst.left), read(inst.right), true).flags
    return next
  }
  if (inst.op === 'STORE') {
    next.memory = cpu.memory.slice()
    next.memory[inst.address] = cpu.registers[inst.reg]
    return next
  }
  next.registers = cpu.registers.slice()
  if ('address' in inst) {
    next.registers[inst.reg] = cpu.memory[inst.address]
  } else if (inst.op === 'MOV') {
    next.registers[inst.dest] = read(inst.source)
  } else {
    const right = 'source' in inst ? read(inst.source) : 1
    const result = arithmetic(cpu.registers[inst.dest], right, inst.op === 'SUB' || inst.op === 'DEC')
    next.registers[inst.dest] = result.value
    next.flags = result.flags
  }
  return next
}
