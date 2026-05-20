import { useState, useEffect, useCallback, useRef } from 'react'
import Header from './components/Header'
import LeftSidebar from './components/LeftSidebar'
import MiddleSidebar from './components/MiddleSidebar'
import Editor from './components/Editor'
import { readJSON, writeJSON } from './store'
import { invoke } from '@tauri-apps/api/core'

interface Todo {
  id: number
  title: string
  content: string
  completed: boolean
}

interface Preferences {
  mainSidebarWidth: number
  folderSidebarWidth: number
  mainSidebarExpanded: boolean
  folderSidebarExpanded: boolean
  closeBehavior: 'minimize' | 'exit'
}

const DEFAULT_PREFS: Preferences = {
  mainSidebarWidth: 250,
  folderSidebarWidth: 250,
  mainSidebarExpanded: true,
  folderSidebarExpanded: true,
  closeBehavior: 'exit'
}

const DEFAULT_TODOS: Todo[] = []

function App() {
  const [mainSidebarWidth, setMainSidebarWidth] = useState(DEFAULT_PREFS.mainSidebarWidth)
  const [folderSidebarWidth, setFolderSidebarWidth] = useState(DEFAULT_PREFS.folderSidebarWidth)
  const [mainSidebarExpanded, setMainSidebarExpanded] = useState(DEFAULT_PREFS.mainSidebarExpanded)
  const [folderSidebarExpanded, setFolderSidebarExpanded] = useState(DEFAULT_PREFS.folderSidebarExpanded)
  const [activeResizer, setActiveResizer] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'markdown' | 'reader'>('markdown')
  
  const [currentFile, setCurrentFile] = useState<{ path: string; content: string; type: 'md' | 'txt'; chapters?: { title: string; offset: number; length: number }[]; currentChapterIndex?: number } | null>(null)

  const [todos, setTodos] = useState<Todo[]>([])

  const [closeBehavior, setCloseBehavior] = useState<'minimize' | 'exit'>('exit')

  const dataLoaded = useRef(false)

  // Load all persisted data on startup
  useEffect(() => {
    (async () => {
      const [prefs, savedTodos] = await Promise.all([
        readJSON<Preferences>('preferences.json', DEFAULT_PREFS),
        readJSON<Todo[]>('todo.json', DEFAULT_TODOS)
      ])
      // 强制使用新的默认宽度 250
      setMainSidebarWidth(250)
      setFolderSidebarWidth(prefs.folderSidebarWidth)
      setMainSidebarExpanded(prefs.mainSidebarExpanded)
      setFolderSidebarExpanded(prefs.folderSidebarExpanded)
      setCloseBehavior(prefs.closeBehavior)
      // 同步后端关闭行为
      invoke('set_close_behavior', { minimize: prefs.closeBehavior === 'minimize' })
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
      closeBehavior,
    }
    writeJSON('preferences.json', prefs)
  }, [mainSidebarWidth, folderSidebarWidth,
      mainSidebarExpanded, folderSidebarExpanded, closeBehavior])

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

  const addTodo = useCallback((title: string, content: string) => {
    if (!title.trim()) return
    setTodos(prev => [...prev, { id: Date.now(), title: title.trim(), content: content.trim(), completed: false }])
  }, [])

  const handleCloseBehaviorChange = useCallback((v: 'minimize' | 'exit') => {
    setCloseBehavior(v)
    invoke('set_close_behavior', { minimize: v === 'minimize' })
  }, [])

  const handleMouseUp = useCallback(() => {
    setActiveResizer(null)
    document.body.style.cursor = 'default'
    document.getElementById('resizer-main')?.classList.remove('active')
    document.getElementById('resizer-folder')?.classList.remove('active')
  }, [])

  const handleMouseMove = useCallback((e: MouseEvent) => {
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
  }, [activeResizer, mainSidebarExpanded, folderSidebarExpanded])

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
      <Header uncompletedTodos={uncompletedTodos} closeBehavior={closeBehavior} onCloseBehaviorChange={handleCloseBehaviorChange} />
      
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
