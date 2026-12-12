import { AssemblyError, createCpu, flagNames, jumpTaken, MEMORY_SIZE, parseProgram, step } from './cpu'
import type { Cpu, Flags, Instruction } from './cpu'
import { examples } from './examples'

export const PAGE_SIZE = 32
export const RUN_INTERVAL = 600
export const RUN_LIMIT = 500
export const LOG_LIMIT = 512

interface Entry {
  tag: string
  message: string
  pc?: number
  count?: number
  flags?: Flags
  instruction?: string
}

interface Session {
  code: string
  example: number | null
  program: Instruction[]
  error?: AssemblyError
  cpu: Cpu
  runStart: number
  changedFlags: (keyof Flags)[]
  status: '就绪' | '运行中' | '已暂停' | '已停止' | '出错'
  page: number
  address?: number
  changed?: number
  log: Entry[]
}

type Action =
  | { type: 'edit'; code: string }
  | { type: 'example'; index: number }
  | { type: 'page'; page: number }
  | { type: 'run' | 'pause' | 'step' | 'tick' | 'reset' }

function prepare(code: string, example: number | null, message: string): Session {
  const session: Session = {
    code, example, program: [], cpu: createCpu(), status: '就绪', page: 0, runStart: 0, changedFlags: [],
    log: [{ tag: '系统', message }],
  }
  try {
    session.program = parseProgram(code)
  } catch (error) {
    if (!(error instanceof AssemblyError)) throw error
    session.error = error
  }
  return session
}

export function loadExample(index: number) {
  const { code, name } = examples[index]
  return prepare(code, index, '已加载示例「' + name + '」，可以单步执行或运行程序。')
}

function advance(state: Session): Session {
  const { cpu: before, program } = state
  const inst = program[before.pc]
  const cpu = step(before, program)
  let { page, address, changed } = state
  let message = 'CPU 已停止'
  if ('target' in inst) {
    const taken = jumpTaken(inst, before.flags)
    const condition = inst.op === 'JMP' ? '' : `ZF=${before.flags.ZF}，`
    message = condition + (taken ? `跳转至 ${inst.label}（PC ${inst.target}）`
      : `未跳转，目标 ${inst.label}（PC ${inst.target}），继续至 PC ${cpu.pc}`)
  } else if (inst.op === 'CMP') {
    message = cpu.flags.ZF ? '两数相等' : '两数不等'
  } else if ('address' in inst) {
    address = inst.address
    page = Math.floor(address / PAGE_SIZE)
    if (inst.op === 'LOAD') {
      changed = inst.reg
      message = `R${inst.reg} ← 内存[${address}] = ${cpu.registers[inst.reg]}`
    } else {
      message = `内存[${address}] ← ${cpu.memory[address]}`
    }
  } else if ('dest' in inst) {
    changed = inst.dest
    message = `R${changed} ← ${cpu.registers[changed]}`
  }
  if (cpu.halted && inst.op !== 'HALT') message += '，已到达程序末尾'
  const entry: Entry = {
    tag: cpu.halted ? '停止' : '执行', count: cpu.executed, pc: before.pc, instruction: inst.text, message,
    flags: cpu.flags !== before.flags ? cpu.flags : undefined,
  }
  const limited = !cpu.halted && state.status === '运行中' && cpu.executed - state.runStart >= RUN_LIMIT
  const log = [...state.log, entry]
  if (limited) log.push({ tag: '保护', message: `连续运行已达 ${RUN_LIMIT} 条，自动暂停。可单步检查或再次运行。` })
  return {
    ...state, cpu, changed, page, address,
    changedFlags: flagNames.filter(name => before.flags[name] !== cpu.flags[name]),
    status: cpu.halted ? '已停止' : limited ? '已暂停' : state.status,
    log: log.slice(-LOG_LIMIT),
  }
}

export function update(state: Session, action: Action): Session {
  switch (action.type) {
    case 'edit':
      return prepare(action.code, null, '代码已更新，CPU 和内存已重置。')
    case 'example':
      return loadExample(action.index)
    case 'reset':
      return prepare(state.code, state.example, 'CPU 和内存已重置，程序已就绪。')
    case 'page':
      return action.page >= 0 && action.page < MEMORY_SIZE / PAGE_SIZE
        ? { ...state, page: action.page } : state
    case 'pause':
      if (state.status !== '运行中') return state
      return { ...state, status: '已暂停', log: [...state.log, { tag: '系统', message: '已暂停执行。' }].slice(-LOG_LIMIT) }
    case 'tick':
      return state.status === '运行中' ? advance(state) : state
    case 'step':
    case 'run':
      if (state.cpu.halted || state.status === '运行中') return state
      if (state.error) {
        return { ...state, status: '出错', log: [{ tag: '错误', message: state.error.message }] }
      }
      return action.type === 'step'
        ? advance({ ...state, status: '已暂停' })
        : { ...state, status: '运行中', runStart: state.cpu.executed }
  }
}
