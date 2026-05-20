import { useState, useRef, useEffect } from 'react'

interface HeaderProps {
  uncompletedTodos: { id: number; title: string; content: string; completed: boolean }[]
  closeBehavior: 'minimize' | 'exit'
  onCloseBehaviorChange: (v: 'minimize' | 'exit') => void
}

function Header({ uncompletedTodos, closeBehavior, onCloseBehaviorChange }: HeaderProps) {
  const [showSettings, setShowSettings] = useState(false)
  const settingsRef = useRef<HTMLDivElement>(null)

  const items = uncompletedTodos.length > 0
    ? uncompletedTodos.map(t => `☐ ${t.title}`)
    : ['✓ 所有任务已完成']

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setShowSettings(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <header className="panel-box rounded-xl p-2 mb-3 flex items-center justify-between">
      <div className="flex flex-1 items-center bg-[#0c110f] border border-geek-border rounded-lg h-9 overflow-hidden pr-2 marquee-mask shadow-inner">
        <div className="absolute left-0 z-10 bg-gradient-to-r from-emerald-700 to-teal-700 text-white font-mono font-bold text-xs px-3.5 py-1.5 rounded-l-md border-r border-geek-border tracking-wider shadow-sm flex items-center h-full">
          <i className="fas fa-list-check mr-1.5 animate-pulse text-emerald-300"></i> TODO
        </div>
        <div id="todo-marquee" className="flex space-x-16 animate-marquee whitespace-nowrap pl-28 text-sm font-mono font-bold tracking-wide text-gradient-marquee">
          {items.map((text, i) => (
            <span key={i}>{text}</span>
          ))}
          {items.map((text, i) => (
            <span key={`dup-${i}`}>{text}</span>
          ))}
        </div>
      </div>
      <div className="flex items-center space-x-4 pl-4 font-mono text-geek-muted text-xs relative" ref={settingsRef}>
        <span className="bg-[#16221b] px-2 py-0.5 rounded border border-geek-lightBorder text-emerald-400">
          TODO {uncompletedTodos.length}
        </span>
        <span className="text-emerald-500 animate-ping">●</span>
        <span className="text-emerald-500 font-bold">STABLE</span>
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="text-geek-muted hover:text-emerald-400 transition-colors text-sm p-1"
          title="设置"
        >
          <i className="fas fa-cog"></i>
        </button>
        {showSettings && (
          <div className="absolute top-full right-0 mt-2 z-50 bg-geek-bg border border-geek-border rounded-lg shadow-xl py-2 px-3 min-w-[180px]">
            <div className="text-[10px] text-geek-muted font-mono mb-2 tracking-wider">关闭行为</div>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-xs font-mono text-geek-text">最小化到托盘</span>
              <div
                className={`relative w-8 h-4 rounded-full transition-colors cursor-pointer ${closeBehavior === 'minimize' ? 'bg-emerald-500' : 'bg-geek-border'}`}
                onClick={() => onCloseBehaviorChange(closeBehavior === 'minimize' ? 'exit' : 'minimize')}
              >
                <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-transform ${closeBehavior === 'minimize' ? 'translate-x-4' : 'translate-x-0.5'}`} />
              </div>
            </label>
            <div className="text-[10px] text-geek-muted/60 mt-1.5 font-mono">
              {closeBehavior === 'minimize' ? '点击关闭按钮只最小化，不退出' : '点击关闭按钮完全退出程序'}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}

export default Header
