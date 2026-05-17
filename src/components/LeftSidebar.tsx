import { useState } from 'react'

interface LeftSidebarProps {
  onCreateSticker: (noteId: number, text: string) => void
}

function LeftSidebar({ onCreateSticker }: LeftSidebarProps) {
  const [todos, setTodos] = useState([
    { id: 1, text: 'Fix: 修复 Ghostty 终端高级 Nerd Font 的多字节渲染断缝隙问题', completed: false },
    { id: 2, text: 'Refactor: 考虑将当前的个人核心子模组全面迁移重构至 Tauri 2.0', completed: true },
    { id: 3, text: 'Optimize: 深度调优 Starship prompt 自定义 TOML 配置从而消除冷启动延迟', completed: false },
    { id: 4, text: 'Shopping: 在 618 平台大促期间对比并评估购入最新 Apple Watch 的价格优惠', completed: false }
  ])
  
  const [notes, setNotes] = useState([
    { id: 101, text: '架构思路：\n前端全面迁移至 Tauri 2.0 框架。重构后，需要在 Rust 核心层抽象出一个专职处理历史 K 线回测的无锁非阻塞高吞吐数据信道 (Lock-free Channel)，规避前端卡死。' },
    { id: 102, text: '网络分流规则：\nClash Mi 边缘生态规则集解构完成。下一步针对本地沙盒调试环境下的 tradingview.local 域名，全局下发高优先级 DIRECT 分流标签。' },
    { id: 103, text: '终端提示调优：\nStarship.toml 配置文件优化。在窄屏模式下，隐式缩写 Python 虚拟环境名称后缀，彻底解决终端提示符意外折行断层的问题。' }
  ])
  
  const [activeNoteId, setActiveNoteId] = useState<number | null>(101)
  const [newTodo, setNewTodo] = useState('')
  const [newNote, setNewNote] = useState('')

  const toggleTodo = (id: number) => {
    setTodos(todos.map(t => t.id === id ? { ...t, completed: !t.completed } : t))
  }

  const deleteTodo = (id: number) => {
    setTodos(todos.filter(t => t.id !== id))
  }

  const addTodo = () => {
    if (!newTodo.trim()) return
    setTodos([...todos, { id: Date.now(), text: newTodo.trim(), completed: false }])
    setNewTodo('')
  }

  const resetTodos = () => {
    setTodos([
      { id: 1, text: 'Fix: 修复 Ghostty 终端高级 Nerd Font 的多字节渲染断缝隙问题', completed: false },
      { id: 2, text: 'Refactor: 考虑将当前的个人核心子模组全面迁移重构至 Tauri 2.0', completed: true },
      { id: 3, text: 'Optimize: 深度调优 Starship prompt 自定义 TOML 配置从而消除冷启动延迟', completed: false },
      { id: 4, text: 'Shopping: 在 618 平台大促期间对比并评估购入最新 Apple Watch 的价格优惠', completed: false }
    ])
  }

  const addNote = () => {
    if (!newNote.trim()) return
    const newId = Date.now()
    setNotes([...notes, { id: newId, text: newNote.trim() }])
    setActiveNoteId(newId)
    setNewNote('')
  }

  const deleteNote = (id: number) => {
    setNotes(notes.filter(n => n.id !== id))
    if (activeNoteId === id) {
      setActiveNoteId(notes.length > 1 ? notes[0].id : null)
    }
  }

  const selectNote = (id: number) => {
    setActiveNoteId(activeNoteId === id ? null : id)
  }

  const toggleNoteFold = (e: React.MouseEvent, id: number) => {
    e.stopPropagation()
    if (activeNoteId === id) {
      setActiveNoteId(null)
    } else {
      setActiveNoteId(id)
    }
  }

  const resetNotes = () => {
    setNotes([
      { id: 101, text: '架构思路：\n前端全面迁移至 Tauri 2.0 框架。重构后，需要在 Rust 核心层抽象出一个专职处理历史 K 线回测的无锁非阻塞高吞吐数据信道 (Lock-free Channel)，规避前端卡死。' },
      { id: 102, text: '网络分流规则：\nClash Mi 边缘生态规则集解构完成。下一步针对本地沙盒调试环境下的 tradingview.local 域名，全局下发高优先级 DIRECT 分流标签。' },
      { id: 103, text: '终端提示调优：\nStarship.toml 配置文件优化。在窄屏模式下，隐式缩写 Python 虚拟环境名称后缀，彻底解决终端提示符意外折行断层的问题。' }
    ])
    setActiveNoteId(101)
  }

  return (
    <div className="flex flex-col h-full space-y-4 w-full">
      <section className="flex-1 flex flex-col overflow-hidden">
        <div className="flex justify-between items-center mb-2.5">
          <h2 className="text-sm font-bold font-mono tracking-wider flex items-center">
            <i className="fas fa-terminal mr-2 text-emerald-500 text-base"></i>
            <span className="text-gradient-todo">ToDo</span>
          </h2>
          <button onClick={resetTodos} className="text-xs font-mono text-geek-muted hover:text-emerald-400 transition">重置</button>
        </div>
        <div className="flex mb-2.5 shadow-sm">
          <input
            id="todo-input"
            type="text"
            value={newTodo}
            onChange={(e) => setNewTodo(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addTodo()}
            placeholder="输入待办 Flag 或下个核心情节..."
            className="flex-1 bg-[#0f1412] border border-geek-border rounded-l-md px-3 py-1.5 text-sm font-mono focus:outline-none focus:border-emerald-600 text-white placeholder-geek-muted"
          />
          <button onClick={addTodo} className="bg-emerald-700 hover:bg-emerald-600 text-white px-3.5 rounded-r-md transition flex items-center">
            <i className="fas fa-plus text-xs"></i>
          </button>
        </div>
        <div id="todo-list" className="space-y-2 text-[13px] font-mono overflow-y-auto no-scrollbar flex-1">
          {todos.map(t => (
            <div key={t.id} className="flex items-start justify-between group bg-[#0f1412] p-2.5 rounded-lg border border-geek-border hover:border-emerald-500/40 hover:bg-[#131b18] transition">
              <div className="flex items-center space-x-2.5 flex-1 overflow-hidden min-w-0">
                <input
                  type="checkbox"
                  checked={t.completed}
                  onChange={() => toggleTodo(t.id)}
                  className="w-4 h-4 rounded border-geek-border text-emerald-500 bg-[#080c0a] focus:ring-0 cursor-pointer flex-shrink-0"
                />
                <span className={`${t.completed ? 'line-through text-geek-muted font-normal' : 'text-[#b2c0b6] font-medium'} truncate`}>
                  {t.text}
                </span>
              </div>
              <i
                onClick={() => deleteTodo(t.id)}
                className="fas fa-trash-alt text-xs text-geek-muted opacity-0 group-hover:opacity-100 cursor-pointer hover:text-red-400 transition pl-2 pt-0.5"
                title="移入垃圾桶"
              />
            </div>
          ))}
        </div>
      </section>

      <div className="border-t border-geek-border/60 my-0.5"></div>

      <section className="flex-1 flex flex-col overflow-hidden">
        <div className="flex justify-between items-center mb-2.5">
          <h2 className="text-sm font-bold font-mono tracking-wider flex items-center">
            <i className="fas fa-sticky-note mr-2 text-emerald-500 text-base"></i>
            <span className="text-gradient-rss">便签</span>
          </h2>
          <button onClick={resetNotes} className="text-xs font-mono text-geek-muted hover:text-emerald-400 transition">重置</button>
        </div>
        <div className="flex mb-2.5 shadow-sm">
          <input
            id="note-input"
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addNote()}
            placeholder="记录瞬时灵感、暂存逻辑树断点..."
            className="flex-1 bg-[#0f1412] border border-geek-border rounded-l-md px-3 py-1.5 text-sm font-mono focus:outline-none focus:border-emerald-600 text-white placeholder-geek-muted"
          />
          <button onClick={addNote} className="bg-emerald-700 hover:bg-emerald-600 text-white px-3.5 rounded-r-md transition flex items-center">
            <i className="fas fa-plus text-xs"></i>
          </button>
        </div>
        <div id="note-list" className="space-y-2 text-[13px] font-mono overflow-y-auto no-scrollbar flex-1">
          {notes.map(note => {
            const isActive = note.id === activeNoteId
            return (
              <div
                key={note.id}
                onClick={() => selectNote(note.id)}
                className={`flex flex-col group p-2.5 rounded-lg border cursor-pointer transition-all duration-200 ${
                  isActive ? 'bg-[#131b18] border-emerald-500 shadow-[inset_0_0_8px_rgba(82,175,119,0.12)]' : 'bg-[#0f1412] border-geek-border hover:border-emerald-500/30'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-2 overflow-hidden flex-1 mr-2">
                    <i className={`fas fa-angle-right text-[11px] flex-shrink-0 ${isActive ? 'text-emerald-400 animate-pulse' : 'text-geek-muted'}`}></i>
                    <span className={`font-mono text-xs text-[#b2c0b6] ${isActive ? 'text-emerald-400 font-bold' : ''} ${isActive ? '' : 'truncate'}`}>
                      {isActive ? note.text.split('\n')[0] : note.text}
                    </span>
                  </div>
                  <div className="flex items-center space-x-1.5 flex-shrink-0">
                    <button
                      onClick={(e) => { e.stopPropagation(); onCreateSticker(note.id, note.text); }}
                      className="text-[11px] text-geek-muted hover:text-amber-400 transition-colors p-0.5"
                      title="钉在桌面置顶展示"
                    >
                      <i className="fas fa-thumbtack"></i>
                    </button>
                    <button
                      onClick={(e) => toggleNoteFold(e, note.id)}
                      className="text-[10px] text-geek-muted hover:text-emerald-400 transition-colors p-0.5"
                      title="展开/收起详情"
                    >
                      <i className={`fas ${isActive ? 'fa-chevron-up text-emerald-500' : 'fa-chevron-down'}`}></i>
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteNote(note.id); }}
                      className="text-xs text-geek-muted opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity p-0.5"
                      title="销毁便签"
                    >
                      <i className="fas fa-trash-alt"></i>
                    </button>
                  </div>
                </div>
                {isActive && (
                  <div className="mt-2 pt-2 border-t border-geek-border/40 text-[12px] text-geek-text font-mono leading-relaxed break-all whitespace-pre-wrap">
                    {note.text}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default LeftSidebar
