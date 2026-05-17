function Terminal() {
  return (
    <>
      <div className="px-4 py-1.5 bg-geek-bg border-b border-geek-border flex items-center justify-between text-xs text-geek-muted flex-shrink-0 font-mono">
        <div>
          <span className="text-emerald-400 font-bold mr-3">
            <i className="fas fa-terminal mr-1"></i> Terminal
          </span>
          <span>Subshell Link Successful</span>
        </div>
        <div className="text-[11px] text-emerald-500/80 font-bold">
          <i className="fas fa-check-circle mr-1"></i>Local LLM Ready
        </div>
      </div>
      <div className="flex-1 p-3 font-mono text-sm text-geek-text overflow-y-auto no-scrollbar min-h-0" id="terminal-screen">
        <div className="text-emerald-400">
          ❯ <span className="text-indigo-400">~/StoryWorkshop</span> $ <span className="text-white">workspace-agent --status</span>
        </div>
        <div className="text-geek-muted mt-1">
          [Engine] 高性能向量上下文数据库已装载。随时可以使用 AI 进行文本续写、高维设定推理和情节异常纠偏。
        </div>
        <div className="mt-2 flex items-center">
          <span className="text-emerald-400 mr-2">❯</span>
          <input
            type="text"
            className="flex-1 bg-transparent outline-none text-white caret-emerald-500 placeholder-geek-muted"
            placeholder="下达文学续写、大纲审查、一键调取历史 K 线生成量化报告指令..."
          />
        </div>
      </div>
    </>
  )
}

export default Terminal
