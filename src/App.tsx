import { useEffect, useReducer, useRef, useState } from 'react'
import { flagNames, MEMORY_SIZE, registers } from './cpu'
import { loadExample, LOG_LIMIT, PAGE_SIZE, RUN_INTERVAL, RUN_LIMIT, update } from './session'
import { bases, explain, FlagPanel, format, type Base } from './Teaching'
import { examples } from './examples'
import Editor from './Editor'
import { Icon } from './Icons'
import moon from './moon.svg'

const columns = Array.from({ length: 8 }, (_, i) => i)
const speeds = [1200, RUN_INTERVAL, 200, 50, 20]

export default function App() {
  const [state, dispatch] = useReducer(update, 4, loadExample)
  const [base, setBase] = useState<Base>('十进制')
  const [interval, setIntervalMs] = useState(RUN_INTERVAL)
  const { cpu, status, log, program, page, example } = state
  const running = status === '运行中'
  const error = status === '出错' ? state.error : undefined
  const instruction = program[cpu.halted ? cpu.pc - 1 : cpu.pc]
  const last = log.at(-1)
  const limitReached = !running && last?.tag === '保护'
  const first = page * PAGE_SIZE
  const logBox = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), interval)
    return () => window.clearInterval(timer)
  }, [running, interval])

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
            <span className="counter"><span>已执行 </span><b>{cpu.executed}</b> 条<span>指令</span></span>
          </div>
        </div>
      </header>
      <main className="wrap" data-base={base}>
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
            readOnly={running} current={instruction?.line} error={error?.line} follow={status !== '就绪'} />
          {error ? <div className="error" role="alert">{error.message}</div> :
            <div className="meaning">
              <b>{instruction?.op ?? '提示'}</b>
              <span>{instruction ? explain(instruction, cpu, program) : '输入程序后，点击单步执行或运行以检查代码。'}</span>
            </div>}
          {limitReached && <div className="limit" role="status">{last.message}</div>}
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
            <div className="speed" title={`每条指令 ${interval} 毫秒，连续运行上限 ${RUN_LIMIT} 条`}>
              <Icon name="speed" />
              <select aria-label="执行速度" value={interval} onChange={e => setIntervalMs(Number(e.target.value))}>
                {speeds.map(ms => <option key={ms} value={ms}>{RUN_INTERVAL / ms}×</option>)}
              </select>
              <Icon name="down" />
            </div>
            <button className="reset" onClick={() => dispatch({ type: 'reset' })}>
              <Icon name="reset" />重置
            </button>
          </div>
        </section>

        <section className="panel registers">
          <div className="panel-head">
            <h2><Icon name="cpu" />寄存器</h2>
            <div className="bases" role="group" aria-label="寄存器与内存进制">
              {bases.map(name => <button key={name} aria-pressed={base === name}
                onClick={() => setBase(name)}>{name}</button>)}
            </div>
          </div>
          <div className="register-grid">
            {[...registers, 'PC'].map((name, i) => {
              const value = name === 'PC' ? cpu.pc : cpu.registers[i]
              return (
                <div key={name} data-reg={name} className={state.changed === i ? 'changed' : ''}>
                  <b>{name}</b>
                  <strong data-value>{format(value, base)}</strong>
                  <small>{format(value, base === '十进制' ? '十六进制' : '十进制')}</small>
                </div>
              )
            })}
          </div>
          <FlagPanel flags={cpu.flags} changed={state.changedFlags} />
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
            <table aria-label={`内存单元，${base}，地址为十进制`}>
              <thead><tr><th>地址</th>{columns.map(n => <th key={n}>+{n}</th>)}</tr></thead>
              <tbody>
                {Array.from({ length: PAGE_SIZE / columns.length }, (_, row) => {
                  const rowBase = first + row * columns.length
                  return (
                    <tr key={rowBase}>
                      <th scope="row">{rowBase}</th>
                      {columns.map(col => {
                        const addr = rowBase + col
                        return <td key={addr} data-address={addr}
                          title={`地址 ${addr}（0x${addr.toString(16).toUpperCase().padStart(2, '0')}）`}
                          className={state.address === addr ? 'accessed' : cpu.memory[addr] ? 'written' : ''}>
                          <span>{format(cpu.memory[addr], base)}</span>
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
            <span className="meta">{running ? `本轮 ${cpu.executed - state.runStart} / ${RUN_LIMIT} · ` : ''}
              {log.length === LOG_LIMIT ? '最近 ' : ''}{log.length} 条记录</span>
          </div>
          <div className="log" ref={logBox} role="log">
            {log.map((entry, i) => (
              <div key={entry.count ?? 'system-' + i} data-tag={entry.tag}>
                <b>{entry.tag}</b>
                {entry.count !== undefined && <span>#{entry.count}</span>}
                {entry.pc !== undefined && <span>PC {String(entry.pc).padStart(2, '0')}</span>}
                {entry.instruction && <code>{entry.instruction}</code>}
                <span className="message">{entry.message}</span>
                {entry.flags && <small>{flagNames.map(key => key + '=' + entry.flags![key]).join('  ')}</small>}
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  )
}
