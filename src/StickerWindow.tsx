import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { listen } from '@tauri-apps/api/event'
import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { PhysicalPosition } from '@tauri-apps/api/dpi'
import './index.css'

interface StickerData {
  id: string
  title: string
  content: string
  x: number
  y: number
}

function StickerWindow() {
  const [stickerData, setStickerData] = useState<StickerData | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const windowRef = useRef(getCurrentWindow())

  useEffect(() => {
    // 监听来自 Rust 的数据
    const unlisten = listen<StickerData>('sticker-data', (event) => {
      setStickerData(event.payload)
    })

    // 窗口移动结束时保存位置
    const unlistenMove = listen('tauri://move', async () => {
      if (stickerData) {
        // 窗口位置变化记录，暂不持久化
      }
    })

    return () => {
      unlisten.then(f => f())
      unlistenMove.then(f => f())
    }
  }, [stickerData])

  const handleClose = async () => {
    if (stickerData) {
      await invoke('close_sticker_window', { id: stickerData.id })
    }
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.sticker-close')) return
    setIsDragging(true)
    setDragOffset({
      x: e.clientX,
      y: e.clientY
    })
  }

  const handleMouseMove = async (e: React.MouseEvent) => {
    if (!isDragging) return
    const deltaX = e.clientX - dragOffset.x
    const deltaY = e.clientY - dragOffset.y
    const currentPos = await windowRef.current.outerPosition()
    await windowRef.current.setPosition(new PhysicalPosition(currentPos.x + deltaX, currentPos.y + deltaY))
    setDragOffset({ x: e.clientX, y: e.clientY })
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  if (!stickerData) {
    return (
      <div className="sticker-container">
        <div className="sticker-loading">加载中...</div>
      </div>
    )
  }

  return (
    <div
      className="sticker-container"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div className="sticker-header">
        <span className="sticker-title">{stickerData.title}</span>
        <button className="sticker-close" onClick={handleClose}>
          <i className="fas fa-times"></i>
        </button>
      </div>
      <div className="sticker-content">
        <pre>{stickerData.content}</pre>
      </div>
    </div>
  )
}

const root = createRoot(document.getElementById('root') as HTMLElement)
root.render(<StickerWindow />)
