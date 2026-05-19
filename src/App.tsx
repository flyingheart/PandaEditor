import { useState, useEffect, useCallback, useRef } from 'react'
import Header from './components/Header'
import LeftSidebar from './components/LeftSidebar'
import MiddleSidebar from './components/MiddleSidebar'
import Editor from './components/Editor'
import { readJSON, writeJSON } from './store'
import { invoke } from '@tauri-apps/api/core'

interface Sticker {
  id: number
  noteId: number
  text: string
  x: number
  y: number
}

interface Todo {
  id: number
  text: string
  completed: boolean
}

interface Preferences {
  mainSidebarWidth: number
  folderSidebarWidth: number
  mainSidebarExpanded: boolean
  folderSidebarExpanded: boolean
}

const DEFAULT_PREFS: Preferences = {
  mainSidebarWidth: 310,
  folderSidebarWidth: 250,
  mainSidebarExpanded: true,
  folderSidebarExpanded: true
}

const DEFAULT_TODOS: Todo[] = [
  { id: 1, text: 'Fix: 修复 Ghostty 终端高级 Nerd Font 的多字节渲染断缝隙问题', completed: false },
  { id: 2, text: 'Refactor: 考虑将当前的个人核心子模组全面迁移重构至 Tauri 2.0', completed: true },
  { id: 3, text: 'Optimize: 深度调优 Starship prompt 自定义 TOML 配置从而消除冷启动延迟', completed: false },
  { id: 4, text: 'Shopping: 在 618 平台大促期间对比并评估购入最新 Apple Watch 的价格优惠', completed: false }
]

function App() {
  const [mainSidebarWidth, setMainSidebarWidth] = useState(DEFAULT_PREFS.mainSidebarWidth)
  const [folderSidebarWidth, setFolderSidebarWidth] = useState(DEFAULT_PREFS.folderSidebarWidth)
  const [mainSidebarExpanded, setMainSidebarExpanded] = useState(DEFAULT_PREFS.mainSidebarExpanded)
  const [folderSidebarExpanded, setFolderSidebarExpanded] = useState(DEFAULT_PREFS.folderSidebarExpanded)
  const [activeResizer, setActiveResizer] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'markdown' | 'reader'>('markdown')

  const [stickers, setStickers] = useState<Sticker[]>([])
  const [activeSticker, setActiveSticker] = useState<HTMLElement | null>(null)
  const [stickerOffset, setStickerOffset] = useState({ x: 0, y: 0 })
  const [currentFile, setCurrentFile] = useState<{ path: string; content: string; type: 'md' | 'txt'; chapters?: { title: string; offset: number; length: number }[]; currentChapterIndex?: number } | null>(null)

  const [todos, setTodos] = useState<Todo[]>([])

  const dataLoaded = useRef(false)

  // Load all persisted data on startup
  useEffect(() => {
    (async () => {
      const [prefs, savedStickers, savedTodos] = await Promise.all([
        readJSON<Preferences>('preferences.json', DEFAULT_PREFS),
        readJSON<Sticker[]>('stickers.json', []),
        readJSON<Todo[]>('todo.json', DEFAULT_TODOS)
      ])
      setMainSidebarWidth(prefs.mainSidebarWidth)
      setFolderSidebarWidth(prefs.folderSidebarWidth)
      setMainSidebarExpanded(prefs.mainSidebarExpanded)
      setFolderSidebarExpanded(prefs.folderSidebarExpanded)
      setStickers(savedStickers)
      setTodos(savedTodos)
      dataLoaded.current = true
    })()
  }, [])

  // Save preferences when they change
  useEffect(() => {
    if (!dataLoaded.current) return
    const prefs: Preferences = {
      mainSidebarWidth,
      folderSidebarWidth,
      mainSidebarExpanded,
      folderSidebarExpanded,
    }
    writeJSON('preferences.json', prefs)
  }, [mainSidebarWidth, folderSidebarWidth,
      mainSidebarExpanded, folderSidebarExpanded])

  // Save stickers when they change
  useEffect(() => {
    if (!dataLoaded.current) return
    writeJSON('stickers.json', stickers)
  }, [stickers])

  // Save todos when they change
  useEffect(() => {
    if (!dataLoaded.current) return
    writeJSON('todo.json', todos)
  }, [todos])

  const toggleTodo = useCallback((id: number) => {
    setTodos(prev => prev.map(t => t.id === id ? { ...t, completed: !t.completed } : t))
  }, [])

  const deleteTodo = useCallback((id: number) => {
    setTodos(prev => prev.filter(t => t.id !== id))
  }, [])

  const addTodo = useCallback((text: string) => {
    if (!text.trim()) return
    setTodos(prev => [...prev, { id: Date.now(), text: text.trim(), completed: false }])
  }, [])

  const handleMouseUp = useCallback(() => {
    setActiveResizer(null)
    setActiveSticker(null)
    document.body.style.cursor = 'default'
    document.getElementById('resizer-main')?.classList.remove('active')
    document.getElementById('resizer-folder')?.classList.remove('active')
  }, [])

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (activeSticker) {
      const x = e.clientX - stickerOffset.x
      const y = e.clientY - stickerOffset.y
      const newX = Math.max(10, Math.min(window.innerWidth - 230, x))
      const newY = Math.max(10, Math.min(window.innerHeight - 150, y))
      activeSticker.style.left = `${newX}px`
      activeSticker.style.top = `${newY}px`
      
      setStickers(prev => prev.map(s => {
        if (s.id === parseInt(activeSticker.dataset.stickerId || '0')) {
          return { ...s, x: newX, y: newY }
        }
        return s
      }))
      return
    }

    if (!activeResizer) return

    if (activeResizer === 'main') {
      const newWidth = Math.max(200, Math.min(360, e.clientX - 12))
      setMainSidebarWidth(newWidth)
      if (!mainSidebarExpanded) {
        setMainSidebarExpanded(true)
      }
    } else if (activeResizer === 'folder') {
      const mainSidebar = document.getElementById('main-sidebar')
      if (mainSidebar) {
        const mainWidth = mainSidebar.getBoundingClientRect().width
        const newWidth = Math.max(180, Math.min(320, e.clientX - mainWidth - 20))
        setFolderSidebarWidth(newWidth)
        if (!folderSidebarExpanded) {
          setFolderSidebarExpanded(true)
        }
      }
    }
  }, [activeResizer, activeSticker, stickerOffset, mainSidebarExpanded, folderSidebarExpanded])

  useEffect(() => {
    document.addEventListener('mouseup', handleMouseUp)
    document.addEventListener('mousemove', handleMouseMove)
    return () => {
      document.removeEventListener('mouseup', handleMouseUp)
      document.removeEventListener('mousemove', handleMouseMove)
    }
  }, [handleMouseUp, handleMouseMove])

  const startResize = (type: string) => {
    setActiveResizer(type)
    document.body.style.cursor = 'col-resize'
    const elId = type === 'main' ? 'resizer-main' : 'resizer-folder'
    document.getElementById(elId)?.classList.add('active')
  }

  const toggleMainSidebar = () => {
    setMainSidebarExpanded(!mainSidebarExpanded)
  }

  const toggleFolderSidebar = () => {
    setFolderSidebarExpanded(!folderSidebarExpanded)
  }

  const createSticker = (noteId: number, text: string) => {
    const existingSticker = stickers.find(s => s.noteId === noteId)
    if (existingSticker) {
      const el = document.getElementById(`sticker-node-${noteId}`)
      if (el) {
        el.style.transform = 'scale(1.05)'
        setTimeout(() => { if (el) el.style.transform = 'scale(1)' }, 150)
      }
      return
    }

    const randomOffset = Math.floor(Math.random() * 60) - 30
    const newSticker: Sticker = {
      id: Date.now(),
      noteId,
      text,
      x: (window.innerWidth / 2) - 110 + randomOffset,
      y: (window.innerHeight / 2) - 70 + randomOffset
    }
    setStickers([...stickers, newSticker])
  }

  const closeSticker = (noteId: number) => {
    setStickers(stickers.filter(s => s.noteId !== noteId))
  }

  const startStickerDrag = (e: React.MouseEvent, noteId: number) => {
    if ((e.target as HTMLElement).closest('button')) return
    const el = document.getElementById(`sticker-node-${noteId}`) as HTMLElement
    if (!el) return
    setActiveSticker(el)
    setStickerOffset({ x: e.clientX - el.offsetLeft, y: e.clientY - el.offsetTop })
    
    const allStickers = document.querySelectorAll<HTMLElement>('.desktop-sticker')
    allStickers.forEach(s => s.style.zIndex = '999')
    el.style.zIndex = '1000'
  }

  const updateStickerText = (noteId: number, text: string) => {
    setStickers(stickers.map(s => s.noteId === noteId ? { ...s, text } : s))
  }

  const handleFileOpen = async (path: string, type: 'md' | 'txt') => {
    try {
      if (type === 'md') {
        const { readTextFile } = await import('@tauri-apps/plugin-fs')
        const content = await readTextFile(path)
        setCurrentFile({ path, content, type })
        setActiveTab('markdown')
      } else {
        // For TXT (novel): parse chapters first, then load first chapter
        const chapters: { title: string; offset: number; length: number }[] = await invoke('parse_chapters', { path })
        if (chapters.length > 0) {
          const chapter = await invoke<string>('read_chapter', { path, offset: chapters[0].offset, length: chapters[0].length })
          setCurrentFile({ path, content: chapter, type, chapters, currentChapterIndex: 0 })
        } else {
          const { readTextFile } = await import('@tauri-apps/plugin-fs')
          const content = await readTextFile(path)
          setCurrentFile({ path, content, type })
        }
        setActiveTab('reader')
      }
    } catch (err) {
      console.error('打开文件失败:', err)
    }
  }

  const loadChapter = useCallback(async (chapterIndex: number) => {
    const file = currentFile
    if (!file || file.type !== 'txt' || !file.chapters) return
    if (chapterIndex < 0 || chapterIndex >= file.chapters.length) return
    try {
      const chapter = await invoke<string>('read_chapter', { path: file.path, offset: file.chapters[chapterIndex].offset, length: file.chapters[chapterIndex].length })
      setCurrentFile(prev => prev ? { ...prev, content: chapter, currentChapterIndex: chapterIndex } : prev)
    } catch (err) {
      console.error('加载章节失败:', err)
    }
  }, [currentFile])

  const uncompletedTodos = todos.filter(t => !t.completed)

  return (
    <div className="h-screen flex flex-col bg-geek-bg overflow-hidden p-3 select-none" style={{ paddingTop: 'env(titlebar-area-height, 12px)' }}>
      <div id="sticker-canvas" className="absolute inset-0 pointer-events-none z-[999]">
        {stickers.map(sticker => (
          <div
            key={sticker.id}
            id={`sticker-node-${sticker.noteId}`}
            data-sticker-id={sticker.id}
            className="desktop-sticker"
            style={{ left: sticker.x, top: sticker.y }}
            onMouseDown={(e) => startStickerDrag(e, sticker.noteId)}
          >
            <div
              className="flex items-center justify-between px-2 py-1.5 border-b border-geek-border select-none cursor-grab active:cursor-grabbing"
              onMouseDown={(e) => startStickerDrag(e, sticker.noteId)}
            >
              <div className="flex items-center space-x-1.5 text-[11px] font-mono text-emerald-400 font-bold">
                <i className="fas fa-thumbtack rotate-45 text-amber-400 text-[10px]"></i>
                <span>STICKER</span>
              </div>
              <button 
                onClick={() => closeSticker(sticker.noteId)} 
                className="text-geek-muted hover:text-red-400 transition-colors text-xs"
              >
                <i className="fas fa-times-circle"></i>
              </button>
            </div>
            <textarea
              className="flex-1 w-full bg-transparent text-xs font-mono mt-2 text-geek-text focus:outline-none resize-none leading-relaxed no-scrollbar max-h-[120px]"
              value={sticker.text}
              onChange={(e) => updateStickerText(sticker.noteId, e.target.value)}
              placeholder="输入便签内容..."
            />
          </div>
        ))}
      </div>
      <Header uncompletedTodos={uncompletedTodos} />
      
      <div className="flex flex-1 space-x-0 h-[calc(100vh-70px)] overflow-hidden">
        <aside
            id="main-sidebar"
            className="flex flex-col h-full left-container-box rounded-xl p-3.5 space-y-4 flex-shrink-0"
            style={{
              width: mainSidebarExpanded ? mainSidebarWidth + 'px' : '0px',
              maxWidth: mainSidebarExpanded ? '360px' : '0px',
              minWidth: mainSidebarExpanded ? '200px' : '0px',
              opacity: mainSidebarExpanded ? 1 : 0,
              padding: mainSidebarExpanded ? '14px' : '0px'
            }}
          >
          <LeftSidebar
            onCreateSticker={createSticker}
            todos={todos}
            onToggleTodo={toggleTodo}
            onDeleteTodo={deleteTodo}
            onAddTodo={addTodo}
          />
        </aside>

        <div
          className="main-resizer-h flex items-center justify-start"
          id="resizer-main"
          onMouseDown={() => startResize('main')}
        >
          <button
            onClick={(e: React.MouseEvent) => { e.stopPropagation(); toggleMainSidebar(); }}
            className="ear-button rounded-r-md absolute left-0 z-50"
          >
            <i className={`fas ${mainSidebarExpanded ? 'fa-chevron-left' : 'fa-chevron-right'}`}></i>
          </button>
        </div>

        <section className="flex-1 panel-box rounded-xl p-0 flex h-full overflow-hidden relative bg-geek-bg">
          <aside
            id="file-folder-sidebar"
            className="bg-[#0b100e] h-full flex flex-col overflow-hidden flex-shrink-0 border-r border-geek-border"
            style={{
              width: folderSidebarExpanded ? folderSidebarWidth + 'px' : '0px',
              maxWidth: folderSidebarExpanded ? '320px' : '0px',
              minWidth: folderSidebarExpanded ? '180px' : '0px',
              opacity: folderSidebarExpanded ? 1 : 0
            }}
          >
            <MiddleSidebar onFileOpen={handleFileOpen} />
          </aside>

          <div
            className="desktop-separator flex items-center justify-center relative"
            id="resizer-folder"
            onMouseDown={() => startResize('folder')}
          >
            <button
              onClick={(e: React.MouseEvent) => { e.stopPropagation(); toggleFolderSidebar(); }}
              className="ear-button rounded-r-md absolute left-0 z-50 border-l-0"
            >
              <i className={`fas ${folderSidebarExpanded ? 'fa-chevron-left' : 'fa-chevron-right'}`}></i>
            </button>
          </div>

          <div className="flex-1 h-full flex flex-col overflow-hidden bg-geek-card">
            <Editor activeTab={activeTab} onTabChange={setActiveTab} currentFile={currentFile} onLoadChapter={loadChapter} />

          </div>
        </section>
      </div>
    </div>
  )
}

export default App
