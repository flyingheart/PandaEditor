import { useState, useEffect, useCallback, useRef } from 'react'
import { readDir, mkdir, writeTextFile, exists, readTextFile } from '@tauri-apps/plugin-fs'
import { open, message } from '@tauri-apps/plugin-dialog'
import { invoke } from '@tauri-apps/api/core'
import { readJSON } from '../store'

interface FileTreeItem {
  id: string
  name: string
  type: 'file' | 'folder'
  path: string
  open?: boolean
  children?: FileTreeItem[]
}

interface MenuItem {
  label: string
  icon: string
  action: () => void
  divider?: boolean
}

interface Novel {
  id: string
  name: string
  path: string
  progress: number
  author: string
  lastChapter: string
  totalChapters: number
  currentChapter: number
}

const DEFAULT_WORKSPACE = (() => {
  // Will be resolved at startup, fallback
  return '/Users/macmini/Documents/PandaEditor/workspace'
})()

async function resolveDefaultWorkspace(): Promise<string> {
  try {
    const { homeDir } = await import('@tauri-apps/api/path')
    const home = await homeDir()
    return `${home}/Documents/PandaEditor/workspace`
  } catch {
    return '/Users/macmini/Documents/PandaEditor/workspace'
  }
}

function shelfPathFromWorkspace(workspacePath: string): string {
  // workspace: ~/Documents/PandaEditor/workspace
  // shelf: ~/Documents/PandaEditor/shelf
  const parent = workspacePath.substring(0, workspacePath.lastIndexOf('/'))
  return `${parent}/shelf`
}

function MiddleSidebar({ onFileOpen }: { onFileOpen: (path: string, type: 'md' | 'txt') => void }) {
  const [shelfExpanded, setShelfExpanded] = useState(true)
  const [files, setFiles] = useState<FileTreeItem[]>([])
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  const [creatingType, setCreatingType] = useState<'file' | 'folder' | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [novels, setNovels] = useState<Novel[]>([])
    const [workspacePath, setWorkspacePath] = useState(DEFAULT_WORKSPACE)
  const [currentFolder, setCurrentFolder] = useState<string>(DEFAULT_WORKSPACE)
  const [selectedFolder, setSelectedFolder] = useState<string>(DEFAULT_WORKSPACE)
  const contextMenuRef = useRef<HTMLDivElement>(null)

  const loadFileTree = useCallback(async (rootPath: string, keepOpenPaths: Set<string> = new Set()): Promise<FileTreeItem[]> => {
    try {
      const entries = await readDir(rootPath)
      const mdEntries = entries.filter(entry =>
        entry.isDirectory || (entry.isFile && entry.name.endsWith('.md'))
      )
      const items: FileTreeItem[] = await Promise.all(
        mdEntries.map(async (entry) => {
          const itemPath = `${rootPath}/${entry.name}`
          const item: FileTreeItem = {
            id: entry.name,
            name: entry.name,
            type: entry.isDirectory ? 'folder' : 'file',
            path: itemPath,
            open: keepOpenPaths.has(itemPath), // 保持之前的打开状态
          }
          if (entry.isDirectory) {
            item.children = await loadFileTree(itemPath, keepOpenPaths)
          }
          return item
        })
      )
      return items.sort((a, b) => {
        if (a.type === b.type) return a.name.localeCompare(b.name)
        return a.type === 'folder' ? -1 : 1
      })
    } catch {
      return []
    }
  }, [])

  const parseChapters = (content: string): string[] => {
    const chapterRegex = /第[零一二三四五六七八九十百千\d]+章[\s\S]*?(?=第[零一二三四五六七八九十百千\d]+章|$)/g
    const matches = content.match(chapterRegex) || []
    return matches.map((match) => {
      const chapterTitle = match.trim().split('\n')[0]
      return chapterTitle.length > 50 ? chapterTitle.substring(0, 50) + '...' : chapterTitle
    })
  }

  const loadNovels = useCallback(async (basePath: string) => {
    try {
      const novelsDir = shelfPathFromWorkspace(basePath)
      const progressFile = `${shelfPathFromWorkspace(basePath)}/progress.json`
      if (!(await exists(novelsDir))) {
        await mkdir(novelsDir)
        await writeTextFile(progressFile, JSON.stringify([]))
        return
      }

      if (!(await exists(progressFile))) {
        await writeTextFile(progressFile, JSON.stringify([]))
      }

      const progressData = await readTextFile(progressFile)
      const savedProgress: Novel[] = JSON.parse(progressData)

      const entries = await readDir(novelsDir)
      const txtFiles = entries.filter(entry => entry.isFile && entry.name.endsWith('.txt'))

      const novelList: Novel[] = await Promise.all(
        txtFiles.map(async (entry) => {
          const path = `${novelsDir}/${entry.name}`
          const savedNovel = savedProgress.find(n => n.path === path)

          let chapters: string[] = []
          try {
            const { invoke } = await import('@tauri-apps/api/core')
            const preview = await invoke<string>('read_file_preview', {
              path: path,
              maxBytes: 1048576
            })
            chapters = parseChapters(preview)
          } catch {
            // ignore
          }

          return {
            id: entry.name,
            name: entry.name.replace('.txt', ''),
            path,
            progress: savedNovel?.progress || 0,
            author: savedNovel?.author || '未知作者',
            lastChapter: savedNovel?.lastChapter || (chapters.length > 0 ? chapters[0] : '全新未读'),
            totalChapters: chapters.length,
            currentChapter: savedNovel?.currentChapter || 0
          }
        })
      )

      setNovels(novelList)
    } catch (err) {
      console.error('加载小说列表失败:', err)
    }
  }, [])

  useEffect(() => {
    resolveDefaultWorkspace().then(defaultWp => {
      readJSON<{workspacePath: string}>("workspace_path.json", {workspacePath: defaultWp}).then(config => {
        const wp = config.workspacePath
        mkdir(wp).catch(() => {})
        setWorkspacePath(wp)
        setCurrentFolder(wp)
        setSelectedFolder(wp)
        loadFileTree(wp).then(setFiles)
        loadNovels(wp)
      })
    })
  }, [loadFileTree, loadNovels])
  useEffect(() => {
    const handleClick = () => {
      setContextMenu(null)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  const toggleFolder = useCallback((item: FileTreeItem) => {
    const toggleRecursive = (items: FileTreeItem[]): FileTreeItem[] => {
      return items.map(i => {
        if (i.path === item.path) {
          return { ...i, open: !i.open }
        }
        if (i.children) {
          return { ...i, children: toggleRecursive(i.children) }
        }
        return i
      })
    }
    setFiles(toggleRecursive(files))
  }, [files])

  // 收集所有当前打开的文件夹路径
  const collectOpenPaths = useCallback((items: FileTreeItem[]): Set<string> => {
    const paths = new Set<string>()
    const collect = (treeItems: FileTreeItem[]) => {
      for (const item of treeItems) {
        if (item.type === 'folder' && item.open) {
          paths.add(item.path)
        }
        if (item.children) {
          collect(item.children)
        }
      }
    }
    collect(items)
    return paths
  }, [])

  // 确保选中的文件夹已展开
  const ensureFolderOpen = useCallback((folderPath: string) => {
    const findInTree = (items: FileTreeItem[]): FileTreeItem | undefined => {
      for (const item of items) {
        if (item.path === folderPath) return item
        if (item.children) {
          const found = findInTree(item.children)
          if (found) return found
        }
      }
      return undefined
    }
    
    const folderToOpen = findInTree(files)
    if (folderToOpen && !folderToOpen.open) {
      toggleFolder(folderToOpen)
    }
  }, [files, toggleFolder])

  const handleFileClick = useCallback((item: FileTreeItem) => {
    if (item.type === 'file') {
      if (item.name.endsWith('.md')) {
        onFileOpen(item.path, 'md')
      } else if (item.name.endsWith('.txt')) {
        onFileOpen(item.path, 'txt')
      }
    } else {
      toggleFolder(item)
      setCurrentFolder(item.path)
      setSelectedFolder(item.path)
    }
  }, [onFileOpen, toggleFolder])

  const handleRightClick = useCallback((e: React.MouseEvent) => {
    // 禁用右键菜单
    e.preventDefault()
  }, [])


  const handleCreateFile = async () => {
    console.log('[新建文件] 开始执行')
    if (!inputValue.trim()) {
      console.log('[新建文件] 输入为空，取消操作')
      return
    }
    
    const fileName = inputValue.trim().endsWith('.md') ? inputValue.trim() : `${inputValue.trim()}.md`
    const filePath = `${currentFolder}/${fileName}`
    
    console.log('[新建文件] 参数信息:', {
      inputValue: inputValue.trim(),
      currentFolder,
      fileName,
      filePath
    })
    
    try {
      console.log('[新建文件] 调用后端 create_file')
      const { invoke } = await import('@tauri-apps/api/core')
      await invoke('create_file', { path: filePath })
      console.log('[新建文件] 后端调用成功，重新加载文件树')
      
      // 保存当前打开的文件夹路径
      const openPaths = collectOpenPaths(files)
      const newTree = await loadFileTree(workspacePath, openPaths)
      setFiles(newTree)
      console.log('[新建文件] 文件树更新完成')
      
      // 成功后清空输入并关闭
      setCreatingType(null)
      setInputValue('')
    } catch (err) {
      console.error('[新建文件] 错误详情:', err)
      const errorMsg = err instanceof Error ? err.message : String(err)
      await message(`创建文件失败: ${errorMsg}`, {
        title: '错误'
      })
    }
    
    console.log('[新建文件] 操作结束')
  }

  const handleCreateFolder = async () => {
    console.log('[新建文件夹] 开始执行')
    if (!inputValue.trim()) {
      console.log('[新建文件夹] 输入为空，取消操作')
      return
    }
    
    const folderPath = `${currentFolder}/${inputValue.trim()}`
    
    console.log('[新建文件夹] 参数信息:', {
      inputValue: inputValue.trim(),
      currentFolder,
      folderPath
    })
    
    try {
      console.log('[新建文件夹] 调用后端 create_dir')
      const { invoke } = await import('@tauri-apps/api/core')
      await invoke('create_dir', { path: folderPath })
      console.log('[新建文件夹] 后端调用成功，重新加载文件树')
      
      // 保存当前打开的文件夹路径
      const openPaths = collectOpenPaths(files)
      const newTree = await loadFileTree(workspacePath, openPaths)
      setFiles(newTree)
      console.log('[新建文件夹] 文件树更新完成')
      
      // 成功后清空输入并关闭
      setCreatingType(null)
      setInputValue('')
    } catch (err) {
      console.error('[新建文件夹] 错误详情:', err)
      const errorMsg = err instanceof Error ? err.message : String(err)
      await message(`创建文件夹失败: ${errorMsg}`, {
        title: '错误'
      })
    }
    
    console.log('[新建文件夹] 操作结束')
  }

  const cancelCreate = () => {
    setCreatingType(null)
    setInputValue('')
  }

  const handleOpenWorkspace = async () => {
    try {
      console.log('打开 Workspace 文件夹:', workspacePath)
      await invoke('open_folder', { path: workspacePath })
    } catch (err) {
      console.error('打开文件夹失败:', err)
    }
  }

    const handleAddNovel = async () => {
    try {
      const result = await open({
        multiple: true,
        filters: [
          { name: 'TXT 文件', extensions: ['txt'] }
        ],
        directory: false,
      })

      if (!result || (Array.isArray(result) && result.length === 0)) return

      const novelsDir = shelfPathFromWorkspace(workspacePath)
      if (!(await exists(novelsDir))) {
        await mkdir(novelsDir)
      }

      const paths = Array.isArray(result) ? result : [result]
      const { invoke } = await import('@tauri-apps/api/core')
      const newNovels: Novel[] = []

      for (const rawPath of paths) {
        const fsPath = rawPath.startsWith('file://') ? rawPath.slice(7) : rawPath
        const fileName = fsPath.split('/').pop() || 'unknown.txt'
        const destPath = `${novelsDir}/${fileName}`

        if (!(await exists(destPath))) {
          try {
            await invoke('copy_file', { src: fsPath, dest: destPath })
          } catch (copyErr) {
            console.error('复制文件失败:', copyErr)
            continue
          }
        }
        newNovels.push({
          id: fileName,
          name: fileName.replace('.txt', ''),
          path: destPath,
          progress: 0,
          author: '未知作者',
          lastChapter: '全新未读',
          totalChapters: 0,
          currentChapter: 0
        })
      }

      if (newNovels.length > 0) {
        const updatedNovels = [...novels, ...newNovels]
        setNovels(updatedNovels)
        await saveNovelProgress(updatedNovels, workspacePath)
      }
    } catch (err) {
      console.error('添加小说失败:', err)
    }
  }

  const removeNovelFromShelf = async (novel: Novel) => {
    try {
      const updatedNovels = novels.filter(n => n.id !== novel.id)
      setNovels(updatedNovels)
      await saveNovelProgress(updatedNovels, workspacePath)
    } catch (err) {
      console.error('从书架移除失败:', err)
    }
  }

  const saveNovelProgress = async (novelList: Novel[], basePath: string) => {
    const novelsDir = shelfPathFromWorkspace(basePath)
    const progressFile = `${shelfPathFromWorkspace(basePath)}/progress.json`
    try {
      if (!(await exists(novelsDir))) {
        await mkdir(novelsDir)
      }
      await writeTextFile(progressFile, JSON.stringify(novelList))
    } catch (err) {
      console.error('保存阅读进度失败:', err)
    }
  }

  const handleNovelClick = async (novel: Novel) => {
    try {
      onFileOpen(novel.path, 'txt')
    } catch (err) {
      console.error('打开小说失败:', err)
      return
    }
    const updatedNovels = novels.map(n =>
      n.id === novel.id ? { ...n, lastChapter: `最后阅读: ${new Date().toLocaleDateString('zh-CN')}` } : n
    )
    setNovels(updatedNovels)
    await saveNovelProgress(updatedNovels, workspacePath)
  }

  const renderFileTree = (items: FileTreeItem[], depth = 0, _parentPath?: string) => {
    return items.map(item => (
      <div key={item.id}>
        <div
          className={`flex items-center justify-between group rounded-lg py-1 px-1.5 cursor-pointer overflow-hidden transition-colors ${
            item.type === 'folder' && item.path === selectedFolder 
              ? 'bg-[#16221b]/80 border border-emerald-500/40' 
              : 'hover:bg-[#16221b]/60'
          }`}
          style={{ paddingLeft: `${depth * 14}px` }}
          onContextMenu={(e) => handleRightClick(e)}
        >
          <div className="flex items-center space-x-1.5 flex-1 overflow-hidden min-w-0" onClick={() => handleFileClick(item)}>
            {item.type === 'folder' ? (
              <>
                <i className={`fas fa-chevron-right text-[10px] text-geek-muted transition-transform flex-shrink-0 ${item.open ? 'rotate-90' : ''}`}></i>
                <i className={`fas fa-folder text-xs flex-shrink-0 ${item.path === selectedFolder ? 'text-emerald-400' : 'text-amber-500'}`}></i>
              </>
            ) : (
              <>
                <span className="w-3 flex-shrink-0"></span>
                <i className="fas fa-file-alt text-emerald-500 text-xs flex-shrink-0"></i>
              </>
            )}
            <span className={`text-xs font-mono truncate ${item.path === selectedFolder ? 'text-emerald-300' : 'text-geek-text'}`}>{item.name}</span>
          </div>
        </div>
        {item.type === 'folder' && item.open && (
          <div>
            {item.children && item.children.length > 0 && renderFileTree(item.children, depth + 1, item.path)}
            {creatingType && currentFolder === item.path && renderCreateInput(depth + 1)}
          </div>
        )}
      </div>
    ))
  }

  const renderCreateInput = (depth: number) => (
    <div
      className="flex items-center px-2.5 py-1.5 border border-dashed border-geek-border rounded-md mx-1 mb-1 bg-[#0f1412]"
      style={{ paddingLeft: `${depth * 14 + 10}px` }}
    >
      <i className={`fas ${creatingType === 'file' ? 'fa-file-alt' : 'fa-folder'} text-[11px] text-emerald-400 mr-2`}></i>
      <input
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        className="flex-1 bg-transparent text-xs font-mono text-geek-text focus:outline-none placeholder-geek-muted"
        placeholder={creatingType === 'file' ? '文件名.md' : '文件夹名'}
        autoFocus
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            creatingType === 'file' ? handleCreateFile() : handleCreateFolder()
          } else if (e.key === 'Escape') {
            cancelCreate()
          }
        }}
        onBlur={() => {
          setTimeout(() => {
            if (creatingType) cancelCreate()
          }, 200)
        }}
      />
    </div>
  )

  return (
    <div className="flex flex-col h-full relative">
      <div className="flex flex-col h-full p-3.5 space-y-4">
        <section className="flex-1 flex flex-col overflow-hidden min-h-0">
          <div className="space-y-2 mb-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold font-mono tracking-wider flex items-center">
                <i className="fas fa-folder-open mr-2 text-amber-500 text-base"></i>
                <span className="text-gradient-knowledge">Workspace</span>
              </h2>
              <div className="flex items-center space-x-2">
                <button
                onClick={handleOpenWorkspace}
                className="text-[11px] text-geek-muted hover:text-emerald-400 transition-colors p-1"
                title="在 Finder 中打开 Workspace 文件夹"
              >
                <i className="fas fa-folder-open"></i>
              </button>
                <button
                onClick={() => {
                  ensureFolderOpen(selectedFolder)
                  setCurrentFolder(selectedFolder)
                  setCreatingType('file')
                  setInputValue('')
                }}
                className="text-[11px] text-geek-muted hover:text-emerald-400 transition-colors p-1"
                title="新建文件"
              >
                <i className="fas fa-file-alt"></i>
              </button>
              <button
                onClick={() => {
                  ensureFolderOpen(selectedFolder)
                  setCurrentFolder(selectedFolder)
                  setCreatingType('folder')
                  setInputValue('')
                }}
                className="text-[11px] text-geek-muted hover:text-emerald-400 transition-colors p-1"
                title="新建文件夹"
              >
                <i className="fas fa-folder-plus"></i>
              </button>
              </div>
            </div>
            {/* 显示当前选中路径 */}
            <div className="flex items-center text-[10px] text-geek-muted font-mono px-1.5">
              <i className="fas fa-location-arrow mr-1 text-emerald-500/60"></i>
              <span className="truncate">{selectedFolder.replace(workspacePath, '~')}</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto no-scrollbar">
            <div
              onContextMenu={(e) => handleRightClick(e)}
              className="space-y-0.5 text-[13px] font-mono"
            >
              {files.length === 0 ? (
                <>
                  <div className="text-geek-muted text-xs text-center py-4">
                    点击文件夹选中，然后新建文件
                  </div>
                  {creatingType && currentFolder === workspacePath && selectedFolder === workspacePath && renderCreateInput(0)}
                </>
              ) : (
                <>
                  {renderFileTree(files, 0, workspacePath)}
                  {creatingType && currentFolder === workspacePath && selectedFolder === workspacePath && renderCreateInput(0)}
                </>
              )}
            </div>
          </div>
        </section>

        <div className="border-t border-geek-border/60 my-0.5"></div>

        <section className={`${shelfExpanded ? "flex-1" : "shrink-0 mt-auto"} flex flex-col overflow-hidden min-h-0`}>
          <div
            className="flex items-center justify-between mb-2.5 cursor-pointer"
            onClick={() => setShelfExpanded(!shelfExpanded)}
          >
            <div className="flex items-center">
              <i className="fas fa-book mr-2 text-indigo-400 text-base"></i>
              <span className="text-gradient-shelf text-sm font-bold font-mono tracking-wider">书架</span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={(e) => { e.stopPropagation(); handleAddNovel(); }}
                className="text-[11px] text-geek-muted hover:text-emerald-400 transition-colors p-1"
                title="从本地导入 TXT 小说"
              >
                <i className="fas fa-plus"></i>
              </button>
              <i className={`fas fa-chevron-down text-[10px] text-geek-muted transition-transform ${shelfExpanded ? '' : 'rotate-180'}`}></i>
            </div>
          </div>
          {shelfExpanded && (
            <div id="shelf-grid" className="flex-1 overflow-y-auto no-scrollbar">
              {novels.length === 0 ? (
                <div className="text-geek-muted text-xs text-center py-4">
                  点击"导入"按钮从本地添加 TXT 小说
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                {novels.map(novel => (
                  <div
                    key={novel.id}
                    className="bg-geek-card border border-geek-border rounded-lg cursor-pointer hover:border-indigo-500/50 transition group relative flex-shrink-0"
                    style={{ width: '100px', height: '125px' }}
                    onClick={() => handleNovelClick(novel)}
                  >
                    <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity z-10 flex items-center space-x-0.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          removeNovelFromShelf(novel)
                        }}
                        className="text-[10px] text-geek-muted hover:text-red-400 transition-colors p-0.5"
                        title="从书架移除"
                      >
                        <i className="fas fa-times"></i>
                      </button>
                    </div>
                    <div className="h-full flex flex-col p-2">
                      <div className="flex-1 flex flex-col items-center justify-center">
                        <i className="fas fa-book-open text-2xl text-indigo-500/40 mb-2"></i>
                        <div className="text-xs font-mono text-geek-text text-center truncate max-w-full">{novel.name}</div>
                        <div className="text-[9px] text-geek-muted mt-0.5">{novel.author}</div>
                      </div>
                      <div className="mt-auto">
                        <div className="h-1 bg-geek-bg rounded-full overflow-hidden mb-1">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all"
                            style={{ width: `${novel.progress}%` }}
                          ></div>
                        </div>
                        <div className="text-[9px] text-geek-muted truncate">{novel.lastChapter}</div>
                      </div>
                    </div>
                  </div>
                ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="fixed z-50 bg-geek-bg border border-geek-border rounded-lg shadow-xl py-1 min-w-[150px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          {contextMenu.items.map((item, index) => (
            item.divider ? (
              <div key={index} className="border-t border-geek-border my-1"></div>
            ) : (
              <div
                key={index}
                className="px-3 py-1.5 text-xs font-mono text-geek-text hover:bg-[#16221b] cursor-pointer flex items-center"
                onClick={item.action}
              >
                <i className={`fas ${item.icon} mr-2 text-xs text-geek-muted`}></i>
                {item.label}
              </div>
            )
          ))}
        </div>
      )}

    </div>
  )
}

export default MiddleSidebar
