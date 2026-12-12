import { useState } from 'react'
import { createCpu, parseProgram, registers, step } from './cpu'
import { examples } from './examples'
import moon from './moon.svg'

export default function App() {
  const [code, setCode] = useState(examples[0].code)
  const [cpu, setCpu] = useState(createCpu)
  const [error, setError] = useState('')

  function reset() {
    setCpu(createCpu())
    setError('')
  }

  function advance() {
    try {
      setCpu(step(cpu, parseProgram(code)))
    } catch (err) {
      setError(String(err))
    }
  }

  return (
    <main>
      <h1><img width="40" src={moon} alt="" /> ASTRAL</h1>
      <p>迷你 CPU 模拟器 · V0.1</p>
      <textarea aria-label="汇编代码" value={code} rows={10} cols={40}
        onChange={event => { setCode(event.target.value); reset() }} />
      <div>
        <button onClick={advance} disabled={cpu.halted}>单步执行</button>
        <button onClick={reset}>重置</button>
      </div>
      <p>{error || (cpu.halted ? '已停止' : '就绪')} · PC = {cpu.pc}</p>
      {registers.map((name, i) => <p key={name}>{name} = {cpu.registers[i]}</p>)}
      {cpu.memory.map((value, i) => value !== 0 && <p key={i}>内存[{i}] = {value}</p>)}
    </main>
  )
}
