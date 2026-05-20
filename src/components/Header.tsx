interface HeaderProps {
  uncompletedTodos: { id: number; title: string; content: string; completed: boolean }[]
}

function Header({ uncompletedTodos }: HeaderProps) {
  const items = uncompletedTodos.length > 0
    ? uncompletedTodos.map(t => `☐ ${t.title}`)
    : ['✓ 所有任务已完成']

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
      <div className="flex items-center space-x-4 pl-4 font-mono text-geek-muted text-xs">
        <span className="bg-[#16221b] px-2 py-0.5 rounded border border-geek-lightBorder text-emerald-400">
          TODO {uncompletedTodos.length}
        </span>
        <span className="text-emerald-500 animate-ping">●</span>
        <span className="text-emerald-500 font-bold">STABLE</span>
      </div>
    </header>
  )
}

export default Header
