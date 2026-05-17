function Header() {
  return (
    <header className="panel-box rounded-xl p-2 mb-3 flex items-center justify-between">
      <div className="flex flex-1 items-center bg-[#0c110f] border border-geek-border rounded-lg h-9 overflow-hidden pr-2 marquee-mask shadow-inner">
        <div className="absolute left-0 z-10 bg-gradient-to-r from-emerald-700 to-teal-700 text-white font-mono font-bold text-xs px-3.5 py-1.5 rounded-l-md border-r border-geek-border tracking-wider shadow-sm flex items-center h-full">
          <i className="fas fa-code-branch mr-1.5 animate-pulse text-emerald-300"></i> LIVE DEPLOY
        </div>
        <div id="todo-marquee" className="flex space-x-16 animate-marquee whitespace-nowrap pl-28 text-sm font-mono font-bold tracking-wide text-gradient-marquee">
          <span>[System OS] 核心矩阵组件载入成功，各项量化指标监控就绪。</span>
          <span>[Status] 终端沙盒 subshell 连接畅通，环境自适应刷新中。</span>
          <span>[System OS] 核心矩阵组件载入成功，各项量化指标监控就绪。</span>
          <span>[Status] 终端沙盒 subshell 连接畅通，环境自适应刷新中。</span>
        </div>
      </div>
      <div className="flex items-center space-x-4 pl-4 font-mono text-geek-muted text-xs">
        <span className="bg-[#16221b] px-2 py-0.5 rounded border border-geek-lightBorder text-emerald-400">DEV OS V4.0</span>
        <span className="text-emerald-500 animate-ping">●</span>
        <span className="text-emerald-500 font-bold">STABLE</span>
      </div>
    </header>
  )
}

export default Header
