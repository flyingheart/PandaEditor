import { useState, useEffect, useRef } from 'react'
import { readJSON, writeJSON } from '../store'

interface Todo {
  id: number
  text: string
  completed: boolean
}

interface LeftSidebarProps {
  onCreateSticker: (noteId: number, text: string) => void
  todos: Todo[]
  onToggleTodo: (id: number) => void
  onDeleteTodo: (id: number) => void
  onAddTodo: (text: string) => void
}

function LeftSidebar({ onCreateSticker, todos, onToggleTodo, onDeleteTodo, onAddTodo }: LeftSidebarProps) {
  
  const [notes, setNotes] = useState<{ id: number; text: string }[]>([])
  
  const [activeNoteId, setActiveNoteId] = useState<number | null>(null)
  const notesLoaded = useRef(false)

  // Load notes from disk on startup
  useEffect(() => {
    readJSON<{ id: number; text: string }[]>('notes.json', []).then(data => {
      setNotes(data)
      notesLoaded.current = true
    })
  }, [])

  // Persist notes on change
  useEffect(() => {
    if (!notesLoaded.current) return
    writeJSON('notes.json', notes)
  }, [notes])
  const [newTodo, setNewTodo] = useState('')
  const [newNote, setNewNote] = useState('')

  const addTodo = () => {
    if (!newTodo.trim()) return
    onAddTodo(newTodo.trim())
    setNewTodo('')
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

  return (
    <div className="flex flex-col h-full space-y-4 w-full">
      <section className="flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center mb-2.5">
          <h2 className="text-sm font-bold font-mono tracking-wider flex items-center">
            <i className="fas fa-terminal mr-2 text-emerald-500 text-base"></i>
            <span className="text-gradient-todo">ToDo</span>
          </h2>
        </div>
        <div className="flex mb-2.5 shadow-sm">
          <input
            id="todo-input"
            type="text"
            value={newTodo}
            onChange={(e) => setNewTodo(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addTodo()}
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
                  onChange={() => onToggleTodo(t.id)}
                  className="custom-checkbox"
                />
                <span className={`${t.completed ? 'line-through text-geek-muted font-normal' : 'text-[#b2c0b6] font-medium'} truncate`}>
                  {t.text}
                </span>
              </div>
              <i
                onClick={() => onDeleteTodo(t.id)}
                className="fas fa-trash-alt text-xs text-geek-muted opacity-0 group-hover:opacity-100 cursor-pointer hover:text-red-400 transition pl-2 pt-0.5"
                title="移入垃圾桶"
              />
            </div>
          ))}
        </div>
      </section>

      <div className="border-t border-geek-border/60 my-0.5"></div>

      <section className="flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center mb-2.5">
          <h2 className="text-sm font-bold font-mono tracking-wider flex items-center">
            <i className="fas fa-sticky-note mr-2 text-emerald-500 text-base"></i>
            <span className="text-gradient-rss">便签</span>
          </h2>
        </div>
        <div className="flex mb-2.5 shadow-sm">
          <input
            id="note-input"
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addNote()}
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
