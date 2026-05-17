import { useState, useEffect, useCallback, useRef } from 'react'
import Header from './components/Header'
import LeftSidebar from './components/LeftSidebar'
import MiddleSidebar from './components/MiddleSidebar'
import Editor from './components/Editor'
import Terminal from './components/Terminal'

interface Sticker {
  id: number
  noteId: number
  text: string
  x: number
  y: number
}

function App() {
  const [mainSidebarWidth, setMainSidebarWidth] = useState(310)
  const [folderSidebarWidth, setFolderSidebarWidth] = useState(250)
  const [terminalHeight, setTerminalHeight] = useState(170)
  
  const [mainSidebarExpanded, setMainSidebarExpanded] = useState(true)
  const [folderSidebarExpanded, setFolderSidebarExpanded] = useState(true)
  const [terminalExpanded, setTerminalExpanded] = useState(true)
  
  const [activeResizer, setActiveResizer] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'markdown' | 'reader'>('markdown')

  const [stickers, setStickers] = useState<Sticker[]>([])
  const [activeSticker, setActiveSticker] = useState<HTMLElement | null>(null)
  const [stickerOffset, setStickerOffset] = useState({ x: 0, y: 0 })

  const resizeStart = useRef({ x: 0, y: 0, initialWidth: 0, initialHeight: 0 })

  const handleMouseUp = useCallback(() => {
    setActiveResizer(null)
    setActiveSticker(null)
    document.body.style.cursor = 'default'
    document.getElementById('resizer-main')?.classList.remove('active')
    document.getElementById('resizer-folder')?.classList.remove('active')
    document.getElementById('resizer-terminal')?.classList.remove('active')
  }, [])

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (activeSticker) {
      const x = e.clientX - stickerOffset.x
      const y = e.clientY - stickerOffset.y
      activeSticker.style.left = `${Math.max(10, Math.min(window.innerWidth - 230, x))}px`
      activeSticker.style.top = `${Math.max(10, Math.min(window.innerHeight - 150, y))}px`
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
    } else if (activeResizer === 'terminal') {
      const delta = resizeStart.current.y - e.clientY
      const newHeight = Math.max(60, Math.min(window.innerHeight * 0.7, resizeStart.current.initialHeight + delta))
      setTerminalHeight(newHeight)
      if (!terminalExpanded) {
        setTerminalExpanded(true)
      }
    }
  }, [activeResizer, activeSticker, stickerOffset, mainSidebarExpanded, folderSidebarExpanded, terminalExpanded])

  useEffect(() => {
    document.addEventListener('mouseup', handleMouseUp)
    document.addEventListener('mousemove', handleMouseMove)
    return () => {
      document.removeEventListener('mouseup', handleMouseUp)
      document.removeEventListener('mousemove', handleMouseMove)
    }
  }, [handleMouseUp, handleMouseMove])

  const startResize = (type: string, e: React.MouseEvent) => {
    setActiveResizer(type)
    resizeStart.current = {
      x: e.clientX,
      y: e.clientY,
      initialWidth: type === 'main' ? mainSidebarWidth : folderSidebarWidth,
      initialHeight: terminalHeight
    }
    document.body.style.cursor = type === 'terminal' ? 'row-resize' : 'col-resize'
    const elId = type === 'main' ? 'resizer-main' : (type === 'folder' ? 'resizer-folder' : 'resizer-terminal')
    document.getElementById(elId)?.classList.add('active')
  }

  const resetTerminalHeight = () => {
    setTerminalHeight(170)
  }

  const toggleMainSidebar = () => {
    setMainSidebarExpanded(!mainSidebarExpanded)
  }

  const toggleFolderSidebar = () => {
    setFolderSidebarExpanded(!folderSidebarExpanded)
  }

  const toggleTerminal = () => {
    setTerminalExpanded(!terminalExpanded)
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

  return (
    <div className="h-screen flex flex-col bg-geek-bg overflow-hidden p-3 select-none" style={{ paddingTop: 'env(titlebar-area-height, 12px)' }}>
      <div id="sticker-canvas" className="absolute inset-0 pointer-events-none z-[999]">
        {stickers.map(sticker => (
          <div
            key={sticker.id}
            id={`sticker-node-${sticker.noteId}`}
            className="desktop-sticker rounded-xl p-3 flex flex-col pointer-events-auto transition-transform duration-150"
            style={{ left: `${sticker.x}px`, top: `${sticker.y}px` }}
          >
            <div 
              className="flex items-center justify-between pb-1.5 border-b border-geek-border select-none"
              onMouseDown={(e) => startStickerDrag(e, sticker.noteId)}
            >
              <div className="flex items-center space-x-1.5 text-[11px] font-mono text-emerald-400 font-bold">
                <i className="fas fa-thumbtack rotate-45 text-amber-400 text-[10px]"></i>
                <span>STICKER // PINNED</span>
              </div>
              <button 
                onClick={() => closeSticker(sticker.noteId)} 
                className="text-geek-muted hover:text-red-400 transition-colors text-xs"
              >
                <i className="fas fa-times-circle"></i>
              </button>
            </div>
            <textarea
              className="flex-1 w-full bg-transparent text-xs font-mono mt-2 text-geek-text focus:outline-none resize-none leading-relaxed no-scrollbar"
              value={sticker.text}
              onChange={(e) => updateStickerText(sticker.noteId, e.target.value)}
            />
          </div>
        ))}
      </div>
      <Header />
      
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
          <LeftSidebar onCreateSticker={createSticker} />
        </aside>

        <div
          className="main-resizer-h flex items-center justify-start"
          id="resizer-main"
          onMouseDown={(e) => startResize('main', e)}
        >
          <button
            onClick={(e) => { e.stopPropagation(); toggleMainSidebar(); }}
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
            <MiddleSidebar />
          </aside>

          <div
            className="desktop-separator flex items-center justify-center relative"
            id="resizer-folder"
            onMouseDown={(e) => startResize('folder', e)}
          >
            <button
              onClick={(e) => { e.stopPropagation(); toggleFolderSidebar(); }}
              className="ear-button rounded-r-md absolute left-0 z-50 border-l-0"
            >
              <i className={`fas ${folderSidebarExpanded ? 'fa-chevron-left' : 'fa-chevron-right'}`}></i>
            </button>
          </div>

          <div className="flex-1 h-full flex flex-col overflow-hidden bg-geek-card">
            <Editor activeTab={activeTab} onTabChange={setActiveTab} />

            <div
              className="resizer-v flex justify-center items-center relative"
              id="resizer-terminal"
              onMouseDown={(e) => startResize('terminal', e)}
              onDoubleClick={resetTerminalHeight}
            >
              <button
                onClick={(e) => { e.stopPropagation(); toggleTerminal(); }}
                className="w-16 h-6 bg-[#16221b] border border-geek-border rounded-b text-[11px] text-geek-muted flex items-center justify-center absolute -top-3 shadow-sm cursor-pointer hover:text-emerald-400 transition hover:border-emerald-400/30 z-10"
              >
                <i className={`fas ${terminalExpanded ? 'fa-chevron-down' : 'fa-chevron-up'}`}></i>
              </button>
            </div>

            <section
              id="terminal-panel"
              className="bg-[#040605] overflow-hidden"
              style={{
                display: terminalExpanded ? 'flex' : 'none',
                flexDirection: 'column',
                flex: `0 0 ${terminalHeight}px`
              }}
            >
              <div className="flex flex-col h-full">
                <Terminal />
              </div>
            </section>
          </div>
        </section>
      </div>
    </div>
  )
}

export default App
