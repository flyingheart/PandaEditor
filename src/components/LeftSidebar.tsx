import { useState, useEffect, useRef } from 'react'
import { readJSON, writeJSON } from '../store'
import { invoke } from '@tauri-apps/api/core'

interface Todo {
  id: number
  title: string
  content: string
  completed: boolean
}

interface LeftSidebarProps {
  todos: Todo[]
  onToggleTodo: (id: number) => void
  onDeleteTodo: (id: number) => void
  onAddTodo: (title: string, content: string) => void
}

function LeftSidebar({ todos, onToggleTodo, onDeleteTodo, onAddTodo }: LeftSidebarProps) {
  
  const [notes, setNotes] = useState<{ id: number; title: string; content: string }[]>([])
  
  const [activeNoteId, setActiveNoteId] = useState<number | null>(null)
  const notesLoaded = useRef(false)

  // Load notes from disk on startup
  useEffect(() => {
    readJSON<any[]>('notes.json', []).then(data => {
      // 兼容旧数据格式，将 text 转换为 title + content
      const convertedData = data.map(item => {
        if ('text' in item && !('title' in item)) {
          return {
            id: item.id,
            title: item.text.split('\n')[0] || '未命名便签',
            content: item.text
          }
        }
        return item
      })
      setNotes(convertedData)
      notesLoaded.current = true
    })
  }, [])

  // Persist notes on change
  useEffect(() => {
    if (!notesLoaded.current) return
    writeJSON('notes.json', notes)
  }, [notes])
  
  const [showTodoModal, setShowTodoModal] = useState(false)
  const [todoModalTitle, setTodoModalTitle] = useState('')
  const [todoModalContent, setTodoModalContent] = useState('')
  const [expandedTodoId, setExpandedTodoId] = useState<number | null>(null)
  
  const [showNoteModal, setShowNoteModal] = useState(false)
  const [noteModalTitle, setNoteModalTitle] = useState('')
  const [noteModalContent, setNoteModalContent] = useState('')

  const openTodoModal = () => {
    setTodoModalTitle('')
    setTodoModalContent('')
    setShowTodoModal(true)
  }

  const closeTodoModal = () => {
    setShowTodoModal(false)
    setTodoModalTitle('')
    setTodoModalContent('')
  }

  const addTodo = () => {
    if (!todoModalTitle.trim()) return
    onAddTodo(todoModalTitle.trim(), todoModalContent.trim())
    closeTodoModal()
  }

  const openNoteModal = () => {
    setNoteModalTitle('')
    setNoteModalContent('')
    setShowNoteModal(true)
  }

  const closeNoteModal = () => {
    setShowNoteModal(false)
    setNoteModalTitle('')
    setNoteModalContent('')
  }

  const addNote = () => {
    if (!noteModalTitle.trim()) return
    const newId = Date.now()
    setNotes([...notes, { id: newId, title: noteModalTitle.trim(), content: noteModalContent.trim() }])
    setActiveNoteId(newId)
    closeNoteModal()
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

  return (
    <>
      <div className="flex flex-col h-full space-y-4 w-full">
        <section className="flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-sm font-bold font-mono tracking-wider flex items-center">
              <i className="fas fa-terminal mr-2 text-emerald-500 text-base"></i>
              <span className="text-gradient-todo">ToDo</span>
            </h2>
            <button
              onClick={openTodoModal}
              className="text-emerald-400 hover:text-emerald-300 hover:bg-emerald-900/30 px-2 py-1 rounded transition flex items-center text-[11px] border border-emerald-700/30 hover:border-emerald-600/50"
            >
              <i className="fas fa-plus mr-1 text-[10px]"></i>
              添加
            </button>
          </div>
          <div id="todo-list" className="space-y-2 text-[13px] font-mono overflow-y-auto no-scrollbar flex-1">
            {todos.map(t => (
              <div key={t.id} className="flex flex-col group bg-[#0f1412] p-2.5 rounded-lg border border-geek-border hover:border-emerald-500/40 hover:bg-[#131b18] transition">
                <div className="flex items-start justify-between w-full">
                  <div className="flex items-center space-x-2.5 flex-1 overflow-hidden min-w-0 cursor-pointer" onClick={() => setExpandedTodoId(expandedTodoId === t.id ? null : t.id)}>
                    <input
                      type="checkbox"
                      checked={t.completed}
                      onChange={(e) => { e.stopPropagation(); onToggleTodo(t.id); }}
                      className="custom-checkbox"
                    />
                    <i
                      className={`fas fa-chevron-right text-[10px] text-geek-muted transition-transform flex-shrink-0 ${expandedTodoId === t.id ? 'rotate-90' : ''}`}
                    ></i>
                    <span className={`${t.completed ? 'line-through text-geek-muted font-normal' : 'text-[#b2c0b6] font-medium'}`}>
                      {t.title}
                    </span>
                  </div>
                  <i
                    onClick={(e) => { e.stopPropagation(); onDeleteTodo(t.id); }}
                    className="fas fa-trash-alt text-xs text-geek-muted opacity-0 group-hover:opacity-100 cursor-pointer hover:text-red-400 transition pl-2 pt-0.5"
                    title="移入垃圾桶"
                  />
                </div>
                {expandedTodoId === t.id && (
                  <div className="mt-2 pt-2 border-t border-geek-border/40 text-[12px] text-geek-text font-mono leading-relaxed break-all whitespace-pre-wrap">
                    {t.content}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <div className="border-t border-geek-border/60 my-0.5"></div>

        <section className="flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-sm font-bold font-mono tracking-wider flex items-center">
              <i className="fas fa-sticky-note mr-2 text-emerald-500 text-base"></i>
              <span className="text-gradient-rss">便签</span>
            </h2>
            <button
              onClick={openNoteModal}
              className="text-emerald-400 hover:text-emerald-300 hover:bg-emerald-900/30 px-2 py-1 rounded transition flex items-center text-[11px] border border-emerald-700/30 hover:border-emerald-600/50"
            >
              <i className="fas fa-plus mr-1 text-[10px]"></i>
              添加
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
                        {note.title}
                      </span>
                    </div>
                    <div className="flex items-center space-x-1.5 flex-shrink-0">
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await invoke('create_sticker_window', {
                              data: {
                                id: note.id.toString(),
                                title: note.title,
                                content: note.content,
                                x: 100,
                                y: 100
                              }
                            });
                          } catch (err) {
                            console.error('创建便签窗口失败:', err);
                          }
                        }}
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
                      {note.content}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      </div>

      {/* ToDo 添加弹框 */}
      {showTodoModal && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[9999] pointer-events-auto" onClick={closeTodoModal}>
          <div className="bg-[#0c120f] border border-geek-border rounded-xl shadow-2xl w-[500px] max-h-[80vh] flex flex-col z-[10000] pointer-events-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-geek-border/60">
              <h3 className="text-sm font-bold font-mono tracking-wider text-white flex items-center">
                <i className="fas fa-terminal mr-2 text-emerald-500"></i>
                添加 ToDo
              </h3>
              <button
                onClick={closeTodoModal}
                className="text-geek-muted hover:text-white transition-colors p-1"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>
            <div className="p-4 flex-1 space-y-4">
              <div>
                <label className="block text-xs font-mono text-geek-muted mb-1">标题</label>
                <input
                  autoFocus
                  value={todoModalTitle}
                  onChange={(e) => setTodoModalTitle(e.target.value)}
                  placeholder="输入待办标题..."
                  className="w-full bg-[#0f1412] border border-geek-border rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-emerald-600 text-white placeholder-geek-muted"
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-geek-muted mb-1">正文</label>
                <textarea
                  value={todoModalContent}
                  onChange={(e) => setTodoModalContent(e.target.value)}
                  placeholder="输入详细的任务描述..."
                  className="w-full h-36 bg-[#0f1412] border border-geek-border rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-emerald-600 text-white placeholder-geek-muted resize-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-end space-x-2 p-4 border-t border-geek-border/60">
              <button
                onClick={closeTodoModal}
                className="px-3 py-1.5 text-sm font-mono text-geek-muted hover:text-white transition-colors border border-geek-border rounded hover:border-emerald-500/40"
              >
                取消
              </button>
              <button
                onClick={addTodo}
                className="px-3 py-1.5 text-sm font-mono bg-emerald-700 hover:bg-emerald-600 text-white rounded transition"
              >
                确认添加
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 便签添加弹框 */}
      {showNoteModal && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[9999] pointer-events-auto" onClick={closeNoteModal}>
          <div className="bg-[#0c120f] border border-geek-border rounded-xl shadow-2xl w-[500px] max-h-[80vh] flex flex-col z-[10000] pointer-events-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-geek-border/60">
              <h3 className="text-sm font-bold font-mono tracking-wider text-white flex items-center">
                <i className="fas fa-sticky-note mr-2 text-emerald-500"></i>
                添加便签
              </h3>
              <button
                onClick={closeNoteModal}
                className="text-geek-muted hover:text-white transition-colors p-1"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>
            <div className="p-4 flex-1 space-y-4">
              <div>
                <label className="block text-xs font-mono text-geek-muted mb-1">标题</label>
                <input
                  autoFocus
                  value={noteModalTitle}
                  onChange={(e) => setNoteModalTitle(e.target.value)}
                  placeholder="输入便签标题..."
                  className="w-full bg-[#0f1412] border border-geek-border rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-emerald-600 text-white placeholder-geek-muted"
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-geek-muted mb-1">正文</label>
                <textarea
                  value={noteModalContent}
                  onChange={(e) => setNoteModalContent(e.target.value)}
                  placeholder="输入便签详情..."
                  className="w-full h-36 bg-[#0f1412] border border-geek-border rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-emerald-600 text-white placeholder-geek-muted resize-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-end space-x-2 p-4 border-t border-geek-border/60">
              <button
                onClick={closeNoteModal}
                className="px-3 py-1.5 text-sm font-mono text-geek-muted hover:text-white transition-colors border border-geek-border rounded hover:border-emerald-500/40"
              >
                取消
              </button>
              <button
                onClick={addNote}
                className="px-3 py-1.5 text-sm font-mono bg-emerald-700 hover:bg-emerald-600 text-white rounded transition"
              >
                确认添加
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default LeftSidebar
