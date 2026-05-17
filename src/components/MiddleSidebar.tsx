import { useState } from 'react'

interface FileTreeItem {
  id: number
  name: string
  type: 'file' | 'folder'
  open?: boolean
  children?: FileTreeItem[]
}

function MiddleSidebar() {
  const [shelfExpanded, setShelfExpanded] = useState(true)
  
  const [files, setFiles] = useState<FileTreeItem[]>([
    {
      id: 1,
      type: 'folder',
      name: '【量化开发与资产配置】',
      open: true,
      children: [
        { id: 2, type: 'file', name: '环境配置与终端模拟器.md' },
        { id: 3, type: 'file', name: 'Clash生态规则集.mrs' }
      ]
    },
    {
      id: 4,
      type: 'folder',
      name: '【技术工程沉淀】',
      open: false,
      children: [
        { id: 5, type: 'file', name: 'Rust并发机制学习.md' }
      ]
    },
    { id: 6, type: 'file', name: '第一章_黑暗森林.md' }
  ])
  
  const [novels] = useState([
    { id: 1, name: '赛博纪元：深空禁区.txt', progress: 45, author: '极客撰稿人', lastChapter: '第14章 矩阵安全觉醒' },
    { id: 2, name: '量化风云：消失的K线.txt', progress: 92, author: '智子算法', lastChapter: '第88章 终极阈值归零' },
    { id: 3, name: '黑暗森林绝地防线.txt', progress: 0, author: '刘慈欣', lastChapter: '全新未读' }
  ])

  const toggleFolder = (item: FileTreeItem) => {
    const toggleRecursive = (items: FileTreeItem[]): FileTreeItem[] => {
      return items.map(i => {
        if (i.id === item.id) {
          return { ...i, open: !i.open }
        }
        if (i.children) {
          return { ...i, children: toggleRecursive(i.children) }
        }
        return i
      })
    }
    setFiles(toggleRecursive(files))
  }

  const renderFileTree = (items: FileTreeItem[], depth = 0) => {
    return items.map(item => (
      <div key={item.id}>
        <div
          className="flex items-center justify-between group hover:bg-[#16221b]/60 rounded-lg py-1 px-1.5 cursor-pointer overflow-hidden"
          style={{ paddingLeft: `${depth * 14}px` }}
          onClick={() => item.type === 'folder' && toggleFolder(item)}
        >
          <div className="flex items-center space-x-1.5 flex-1 overflow-hidden min-w-0">
            {item.type === 'folder' ? (
              <>
                <i className={`fas fa-chevron-right text-[10px] text-geek-muted transition-transform flex-shrink-0 ${item.open ? 'rotate-90' : ''}`}></i>
                <i className="fas fa-folder text-amber-500 text-xs flex-shrink-0"></i>
              </>
            ) : (
              <>
                <span className="w-3 flex-shrink-0"></span>
                {item.name.endsWith('.md') ? (
                  <i className="fas fa-file-alt text-emerald-500 text-xs flex-shrink-0"></i>
                ) : item.name.endsWith('.mrs') ? (
                  <i className="fas fa-file-code text-blue-400 text-xs flex-shrink-0"></i>
                ) : (
                  <i className="fas fa-file text-geek-muted text-xs flex-shrink-0"></i>
                )}
              </>
            )}
            <span className="text-xs font-mono text-geek-text truncate">{item.name}</span>
          </div>
        </div>
        {item.type === 'folder' && item.open && item.children && (
          <div>{renderFileTree(item.children, depth + 1)}</div>
        )}
      </div>
    ))
  }

  return (
    <div className="flex flex-col h-full">
      <div id="knowledge-panel" className="flex-1 p-3.5 flex flex-col overflow-hidden">
        <div className="text-sm font-bold font-mono tracking-wider mb-2.5 px-1 flex justify-between items-center">
          <span className="flex items-center">
            <i className="fas fa-folder-tree mr-2 text-amber-500 text-base"></i>
            <span className="text-gradient-knowledge">Workspace</span>
          </span>
          <div className="flex space-x-2 text-geek-muted">
            <i className="fas fa-file-medical cursor-pointer hover:text-amber-400 transition text-sm" title="新建设定文本"></i>
            <i className="fas fa-folder-plus cursor-pointer hover:text-amber-400 transition text-sm" title="新建类目树"></i>
          </div>
        </div>
        <div id="file-tree" className="space-y-1.5 text-[13px] font-mono overflow-y-auto no-scrollbar">
          {renderFileTree(files)}
        </div>
      </div>

      <div 
        id="bookshelf-panel" 
        className="p-3.5 flex flex-col overflow-hidden border-t border-geek-border bg-[#0c110f] relative transition-all duration-300"
        style={{ height: shelfExpanded ? '50%' : '42px' }}
      >
        <div className="flex justify-between items-center mb-2.5 px-1">
          <div className="text-sm font-bold font-mono tracking-wider flex items-center">
            <i className="fas fa-cubes mr-2 text-indigo-400 text-base"></i>
            <span className="text-gradient-shelf">书架</span>
          </div>
          <div className="flex items-center space-x-2">
            <i className="fas fa-plus text-xs text-indigo-400 cursor-pointer hover:text-indigo-300 transition"></i>
            <i 
              id="fold-shelf-btn"
              onClick={() => setShelfExpanded(!shelfExpanded)}
              className="fas fa-chevron-down text-xs text-geek-muted hover:text-indigo-400 cursor-pointer transition"
              style={{ transform: shelfExpanded ? 'rotate(0deg)' : 'rotate(180deg)' }}
            ></i>
          </div>
        </div>
        {shelfExpanded && (
          <div id="shelf-grid" className="grid grid-cols-2 gap-2.5 flex-1 overflow-y-auto no-scrollbar">
            {novels.map(novel => (
              <div
                key={novel.id}
                className="bg-geek-card border border-geek-border rounded-lg p-2.5 cursor-pointer hover:border-indigo-500/50 transition"
              >
                <div className="text-[11px] font-mono text-geek-text truncate mb-1.5">{novel.name}</div>
                <div className="h-1 bg-geek-bg rounded-full overflow-hidden mb-1.5">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all"
                    style={{ width: `${novel.progress}%` }}
                  ></div>
                </div>
                <div className="text-[10px] text-geek-muted truncate">{novel.lastChapter}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default MiddleSidebar
