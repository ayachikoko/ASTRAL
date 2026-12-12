import { useEffect, useReducer, useRef } from 'react'
import { MEMORY_SIZE, registers } from './cpu'
import { loadExample, PAGE_SIZE, RUN_INTERVAL, update } from './session'
import { examples } from './examples'
import Editor from './Editor'
import { Icon } from './Icons'
import moon from './moon.svg'

const columns = Array.from({ length: 8 }, (_, i) => i)

export default function App() {
  const [state, dispatch] = useReducer(update, 0, loadExample)
  const { cpu, status, log, program, page, example } = state
  const running = status === '运行中'
  const error = status === '出错' ? state.error : undefined
  const current = program[cpu.halted ? cpu.pc - 1 : cpu.pc]?.line
  const first = page * PAGE_SIZE
  const logBox = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), RUN_INTERVAL)
    return () => window.clearInterval(timer)
  }, [running])

  useEffect(() => {
    const box = logBox.current!
    box.scrollTop = box.scrollHeight
  }, [log])

  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <h1><img width="38" src={moon} alt="" />ASTRAL</h1>
          <span className="version">V0.2</span>
          <span className="subtitle">迷你 CPU 模拟器</span>
          <div className="metrics">
            <span className="status" data-status={status} role="status">{status}</span>
            <span className="counter">已执行 <b>{cpu.executed}</b> 条指令</span>
          </div>
        </div>
      </header>
      <main className="wrap">
        <section className="panel program">
          <div className="panel-head">
            <h2><Icon name="code" />汇编编辑器</h2>
            <div className="examples">
              <Icon name="file" />
              <select aria-label="示例程序" value={example ?? ''}
                onChange={e => dispatch({ type: 'example', index: Number(e.target.value) })}>
                {example === null && <option value="" disabled>自定义程序</option>}
                {examples.map(({ name }, i) => <option key={i} value={i}>示例 {i + 1} · {name}</option>)}
              </select>
              <Icon name="down" />
            </div>
          </div>
          <Editor code={state.code} onEdit={code => dispatch({ type: 'edit', code })}
            readOnly={running} current={current} error={error?.line} follow={status !== '就绪'} />
          {error && <div className="error" role="alert">{error.message}</div>}
          <div className="controls">
            <button className="run" onClick={() => dispatch({ type: 'run' })} disabled={running || cpu.halted}>
              <Icon name="play" />运行
            </button>
            <button onClick={() => dispatch({ type: 'step' })} disabled={running || cpu.halted}>
              <Icon name="step" />单步执行
            </button>
            <button onClick={() => dispatch({ type: 'pause' })} disabled={!running}>
              <Icon name="pause" />暂停
            </button>
            <button className="reset" onClick={() => dispatch({ type: 'reset' })}>
              <Icon name="reset" />重置
            </button>
          </div>
        </section>

        <section className="panel registers">
          <div className="panel-head">
            <h2><Icon name="cpu" />寄存器</h2>
            <span className="meta">16 位</span>
          </div>
          <div className="register-grid">
            {[...registers, 'PC'].map((name, i) => {
              const value = name === 'PC' ? cpu.pc : cpu.registers[i]
              return (
                <div key={name} data-reg={name} className={state.changed === i ? 'changed' : ''}>
                  <b>{name}</b>
                  <strong data-value>{value}</strong>
                  <small>0x{value.toString(16).toUpperCase().padStart(4, '0')}</small>
                </div>
              )
            })}
          </div>
        </section>

        <section className="panel memory">
          <div className="panel-head">
            <h2><Icon name="memory" />内存</h2>
            <span className="meta">256 × 16 位</span>
            <div className="pager">
              <button aria-label="内存上一页" disabled={page === 0}
                onClick={() => dispatch({ type: 'page', page: page - 1 })}><Icon name="left" /></button>
              <span>{first} – {first + PAGE_SIZE - 1}</span>
              <button aria-label="内存下一页" disabled={first + PAGE_SIZE === MEMORY_SIZE}
                onClick={() => dispatch({ type: 'page', page: page + 1 })}><Icon name="right" /></button>
            </div>
          </div>
          <div className="table-wrap">
            <table aria-label="内存单元，十进制">
              <thead><tr><th>地址</th>{columns.map(n => <th key={n}>+{n}</th>)}</tr></thead>
              <tbody>
                {Array.from({ length: PAGE_SIZE / columns.length }, (_, row) => {
                  const base = first + row * columns.length
                  return (
                    <tr key={base}>
                      <th scope="row">{base}</th>
                      {columns.map(col => {
                        const addr = base + col
                        return <td key={addr} data-address={addr}
                          title={`地址 ${addr}（0x${addr.toString(16).toUpperCase().padStart(2, '0')}）`}
                          className={state.address === addr ? 'accessed' : cpu.memory[addr] ? 'written' : ''}>
                          {cpu.memory[addr]}
                        </td>
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel logs">
          <div className="panel-head">
            <h2><Icon name="log" />执行日志</h2>
            <span className="meta">{log.length} 条记录</span>
          </div>
          <div className="log" ref={logBox} role="log">
            {log.map((entry, i) => (
              <div key={i} data-tag={entry.tag}>
                <b>{entry.tag}</b>
                {entry.pc !== undefined && <span>PC {String(entry.pc).padStart(2, '0')}</span>}
                {entry.instruction && <code>{entry.instruction}</code>}
                <span>{entry.message}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  )
}
