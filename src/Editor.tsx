import { useLayoutEffect, useRef } from 'react'

interface EditorProps {
  code: string
  readOnly: boolean
  current?: number
  error?: number
  follow: boolean
  onEdit: (code: string) => void
}

function coloredLine(line: string) {
  return line.split(/(;.*|\b[a-z_]\w*\b|-?(?:0x[\da-f]+|\d+))/gi)
    .map((token, index) => {
      if (index % 2 === 0) return token
      const kind = token.startsWith(';') ? 'comment' : /^r[0-3]$/i.test(token) ? 'register'
        : /^-?\d/.test(token) ? 'number'
        : /^(mov|add|sub|load|store|halt|cmp|jmp|jz|jnz|inc|dec)$/i.test(token) ? 'opcode' : 'label'
      return <span key={index} className={kind}>{token}</span>
    })
}

export default function Editor({ code, current, readOnly, error, follow, onEdit }: EditorProps) {
  const input = useRef<HTMLTextAreaElement>(null)
  const lines = useRef<HTMLDivElement>(null)

  function syncScroll() {
    const { scrollTop, scrollLeft } = input.current!
    lines.current!.style.transform = 'translateY(' + -scrollTop + 'px)'
    lines.current!.style.setProperty('--shift', -scrollLeft + 'px')
  }

  useLayoutEffect(() => {
    const area = input.current!
    if (follow || document.activeElement !== area) {
      const row = lines.current!.children[(error || current || 1) - 1] as HTMLElement
      if (row && (row.offsetTop < area.scrollTop ||
        row.offsetTop + row.offsetHeight > area.scrollTop + area.clientHeight)) {
        area.scrollTop = row.offsetTop - area.clientHeight / 3
      }
      area.scrollLeft = 0
    }
    syncScroll()
  }, [current, error, follow, code])

  return (
    <div className="editor">
      <div className="code-lines" ref={lines} aria-hidden="true">
        {code.split('\n').map((line, i) => (
          <div key={i} data-line={i + 1}
            className={error === i + 1 ? 'bad-line' : current === i + 1 ? 'current-line' : ''}>
            <span className="gutter">{i + 1}</span>
            <span className="source"><span>{coloredLine(line)}</span></span>
          </div>
        ))}
      </div>
      <textarea ref={input} aria-label="汇编代码" readOnly={readOnly}
        value={code} spellCheck={false} wrap="off" autoCapitalize="off" autoComplete="off"
        onChange={event => onEdit(event.target.value)} onScroll={syncScroll} />
    </div>
  )
}
