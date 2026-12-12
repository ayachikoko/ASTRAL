import { flagNames, jumpTaken } from './cpu'
import type { Cpu, Flags, Instruction } from './cpu'
import { Icon } from './Icons'

export const bases = ['十进制', '十六进制', '二进制'] as const
export type Base = typeof bases[number]

export function format(value: number, base: Base) {
  if (base === '十六进制') return '0x' + value.toString(16).toUpperCase().padStart(4, '0')
  if (base === '二进制') {
    const bits = value.toString(2).padStart(16, '0')
    return bits.slice(0, -8) + '\n' + bits.slice(-8)
  }
  return String(value)
}

const labels = { ZF: '零', SF: '符号', CF: '进借位', OF: '溢出' }
const hints = {
  ZF: '低 16 位结果为 0',
  SF: '结果的最高位为 1',
  CF: '无符号加法进位或减法借位',
  OF: '有符号结果超出 -32768 至 32767',
}

export function FlagPanel({ flags, changed }: { flags: Flags; changed: (keyof Flags)[] }) {
  return (
    <section className="flags" aria-label="状态标志">
      <h2><Icon name="flag" />状态标志</h2>
      <div className="flag-grid">
        {flagNames.map(name => (
          <div key={name} data-flag={name} data-bit={flags[name]} title={hints[name]}
            className={changed.includes(name) ? 'changed' : ''}>
            <span>{name}</span><small>{labels[name]}</small>
            <b data-value>{flags[name]}</b>
          </div>
        ))}
      </div>
    </section>
  )
}

export function explain(inst: Instruction, cpu: Cpu, program: Instruction[]): string {
  if (cpu.halted) return inst.op === 'HALT' ? 'CPU 已停止执行。' : '已执行最后一条指令，CPU 已停止。'
  if ('target' in inst) {
    const target = `${inst.label}（PC ${inst.target}，第 ${program[inst.target].line} 行）`
    if (inst.op === 'JMP') return '无条件跳转至 ' + target
    const condition = inst.op === 'JZ' ? 1 : 0
    return `ZF 为 ${condition} 时跳转至 ${target}。当前 ZF=${cpu.flags.ZF}，` +
      (jumpTaken(inst, cpu.flags) ? '将跳转。' : '不跳转。')
  }
  const read = (arg: { reg: number } | { value: number }) =>
    'reg' in arg ? `R${arg.reg}（${cpu.registers[arg.reg]}）` : String(arg.value)
  switch (inst.op) {
    case 'MOV': return `将 ${read(inst.source)} 写入 R${inst.dest}，标志不变。`
    case 'LOAD': return `把内存地址 ${inst.address} 中的值 ${cpu.memory[inst.address]} 读入 R${inst.reg}。`
    case 'STORE': return `将 R${inst.reg} 中的值 ${cpu.registers[inst.reg]} 写入内存地址 ${inst.address}。`
    case 'CMP': return `比较 ${read(inst.left)} 和 ${read(inst.right)}。按差值更新标志，不写回结果。`
    case 'ADD':
    case 'SUB':
    case 'INC':
    case 'DEC': {
      const op = inst.op === 'ADD' || inst.op === 'INC' ? '加上' : '减去'
      const right = 'source' in inst ? read(inst.source) : '1'
      return `R${inst.dest}（${cpu.registers[inst.dest]}）${op} ${right}，写回低 16 位并更新标志。`
    }
    case 'HALT': return '停止执行，保留寄存器、内存和状态标志。'
  }
}
