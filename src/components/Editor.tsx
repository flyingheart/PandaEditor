import { useState, useEffect, useRef, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface EditorProps {
  activeTab: 'markdown' | 'reader'
  onTabChange: (tab: 'markdown' | 'reader') => void
  currentFile?: { path: string; content: string; type: 'md' | 'txt'; chapters?: { title: string; offset: number; length: number }[]; currentChapterIndex?: number } | null
  onLoadChapter?: (chapterIndex: number) => void
}


type EditorMode = 'edit' | 'preview'

function Editor({ activeTab, onTabChange, currentFile, onLoadChapter }: EditorProps) {
  const [showTableOfContents, setShowTableOfContents] = useState(false)
  const [readingProgress, setReadingProgress] = useState(0)
  const readerRef = useRef<HTMLDivElement>(null)
  
  const [editorMode, setEditorMode] = useState<EditorMode>('edit')
  const [markdownText, setMarkdownText] = useState(`# Markdown 语法示例

欢迎使用 PandaEditor！以下是常用的 Markdown 语法示例：

## 标题

# 一级标题
## 二级标题
### 三级标题
#### 四级标题
##### 五级标题
###### 六级标题

## 文本格式

**粗体文本**
*斜体文本*
~~删除线文本~~
**_粗体斜体_**

## 列表

### 无序列表
- 项目一
- 项目二
  - 嵌套项目 A
  - 嵌套项目 B
- 项目三

### 有序列表
1. 第一项
2. 第二项
3. 第三项

## 链接与图片

[访问 GitHub](https://github.com)

![图片描述](https://picsum.photos/200/100)

## 引用

> 这是一段引用文本。
> 
> 引用可以包含多个段落。

## 代码

### 行内代码

使用 \`npm install\` 安装依赖。

### 代码块

\`\`\`javascript
function greet(name) {
  console.log(\`Hello, \${name}!\`);
}

greet('World');
\`\`\`

\`\`\`python
def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n-1) + fibonacci(n-2)
\`\`\`

## 表格

| 功能 | 快捷键 | 说明 |
|------|--------|------|
| 保存 | Ctrl+S | 保存当前文件 |
| 切换模式 | Ctrl+E | 编辑/预览切换 |
| 查找 | Ctrl+F | 搜索内容 |

## 分割线

---

## 任务列表

- [x] 完成项目初始化
- [x] 实现 Markdown 编辑器
- [ ] 添加代码高亮
- [ ] 支持导出功能

---

*开始编写你的文档吧！*
`)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const lineNumberRef = useRef<HTMLDivElement>(null)
  const [readerText, setReaderText] = useState('')

  // Derive chapter info from currentFile
  const chapters: { title: string; offset: number; length: number }[] = currentFile?.type === 'txt' && currentFile?.chapters ? currentFile.chapters : []
  const currentChapterIndex = currentFile?.type === 'txt' ? (currentFile?.currentChapterIndex ?? 0) : -1
  const currentChapterTitle = currentChapterIndex >= 0 && chapters[currentChapterIndex] ? chapters[currentChapterIndex].title : ''

  const goToChapter = (index: number) => {
    if (onLoadChapter) onLoadChapter(index)
    setShowTableOfContents(false)
  }

  // Close TOC when clicking outside
  useEffect(() => {
    if (!showTableOfContents) return
    const handleClick = (e: MouseEvent) => {
      const toc = document.getElementById('toc-panel')
      const btn = document.getElementById('toc-toggle-btn')
      if (toc && !toc.contains(e.target as Node) && btn && !btn.contains(e.target as Node)) {
        setShowTableOfContents(false)
      }
    }
    // Delay to avoid the same click that opened it
    const timer = setTimeout(() => document.addEventListener('click', handleClick), 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('click', handleClick)
    }
  }, [showTableOfContents])

  const toggleEditorMode = useCallback(() => {
    setEditorMode(prev => prev === 'edit' ? 'preview' : 'edit')
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'e') {
        e.preventDefault()
        toggleEditorMode()
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        handleSave()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [toggleEditorMode])

  useEffect(() => {
    if (editorMode === 'edit' && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [editorMode])

  useEffect(() => {
    if (currentFile) {
      if (currentFile.type === 'md') {
        setMarkdownText(currentFile.content)
      } else {
        setReaderText(currentFile.content)
        if (readerRef.current) readerRef.current.scrollTop = 0
      }
    }
  }, [currentFile])

  // Auto-save: debounced save on every edit
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!currentFile || currentFile.type !== 'md' || !currentFile.path) return
    if (markdownText === currentFile.content) return

    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current)
    autoSaveTimer.current = setTimeout(async () => {
      try {
        const { writeTextFile } = await import('@tauri-apps/plugin-fs')
        await writeTextFile(currentFile.path, markdownText)
        const statusEl = document.getElementById('save-status')
        if (statusEl) {
          statusEl.style.opacity = '1'
          setTimeout(() => { statusEl.style.opacity = '0' }, 2000)
        }
      } catch (err) {
        console.error('自动保存失败:', err)
      }
    }, 800)
    return () => { if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current) }
  }, [markdownText, currentFile])

  const handleSave = async () => {
    if (currentFile && currentFile.type === 'md') {
      try {
        const { writeTextFile } = await import('@tauri-apps/plugin-fs')
        await writeTextFile(currentFile.path, markdownText)
        const statusEl = document.getElementById('save-status')
        if (statusEl) {
          statusEl.style.opacity = '1'
          setTimeout(() => { statusEl.style.opacity = '0' }, 2000)
        }
      } catch (err) {
        console.error('保存失败:', err)
      }
    }
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-5 py-3 border-b border-geek-border flex justify-between items-center bg-[#0c110f] flex-shrink-0">
        <div className="flex items-center">
          <div id="file-breadcrumb" className="text-xs font-mono tracking-wide flex items-center">
            <i className="far fa-file-code mr-2 text-emerald-500 text-sm"></i>
            <span id="current-filename" className="text-white">
              {currentFile ? currentFile.path.split('/').pop() : 'Markdown基础语法.md'}
            </span>
            <span id="save-status" className="ml-4 text-[10px] opacity-0 text-lime-400 font-bold tracking-widest transition-opacity">
              ● SUCCESS COMPILED
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {activeTab === 'reader' && (
            <button
              id="toc-toggle-btn"
              onClick={() => setShowTableOfContents(!showTableOfContents)}
              className="text-geek-muted hover:text-emerald-400 transition"
            >
              <i className="fas fa-list text-base"></i>
            </button>
          )}
          
          {activeTab === 'markdown' && (
            <div className="flex items-center space-x-2">
              <button
                id="editor-mode-toggle"
                onClick={toggleEditorMode}
                title="切换编辑/预览模式 (Cmd/Ctrl + E)"
                className={`text-[11px] transition-colors p-1 flex items-center justify-center ${
                  editorMode === 'preview'
                    ? 'text-emerald-400'
                    : 'text-geek-muted hover:text-emerald-400'
                }`}
              >
                {editorMode === 'preview' ? (
                  <i className="fas fa-eye" style={{ fontSize: '12px' }}></i>
                ) : (
                  <i className="fas fa-eye-slash" style={{ fontSize: '12px' }}></i>
                )}
              </button>
              <button 
                onClick={handleSave} 
                className="text-[11px] text-geek-muted hover:text-emerald-400 transition-colors p-1"
                title="保存文件 (Cmd/Ctrl + S)"
              >
                <i className="fas fa-save text-base"></i>
              </button>
            </div>
          )}
          
          <div id="mode-tabs" className="flex bg-geek-bg border border-geek-border rounded-lg p-0.5 shadow-inner">
            <button
              id="tab-md"
              onClick={() => onTabChange('markdown')}
              className={`px-3 py-1 text-xs font-mono font-bold rounded-md transition ${
                activeTab === 'markdown'
                  ? 'bg-[#16221b] text-emerald-400 border border-geek-lightBorder/50 shadow-sm'
                  : 'text-geek-muted hover:text-geek-text'
              }`}
            >
              Markdown
            </button>
            <button
              id="tab-reading"
              onClick={() => onTabChange('reader')}
              className={`px-3 py-1 text-xs font-mono font-bold rounded-md transition ${
                activeTab === 'reader'
                  ? 'bg-[#16221b] text-emerald-400 border border-geek-lightBorder/50 shadow-sm'
                  : 'text-geek-muted hover:text-geek-text'
              }`}
            >
              Reader
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden relative" id="editor-container">
        {activeTab === 'markdown' && (
          <>
            {editorMode === 'edit' && (
              <div className="w-full h-full flex overflow-hidden">
                <div ref={lineNumberRef} className="w-12 bg-[#0a0e0c] border-r border-geek-border flex-shrink-0 overflow-y-auto no-scrollbar">
                  <div className="p-6 text-sm font-mono text-geek-muted/70 leading-relaxed select-none">
                    {markdownText.split('\n').map((_, index) => (
                      <div key={index} className="leading-relaxed">{index + 1}</div>
                    ))}
                  </div>
                </div>
                <textarea
                  ref={textareaRef}
                  id="editor-md"
                  className="flex-1 bg-transparent p-6 text-sm font-mono focus:outline-none resize-none text-geek-text caret-emerald-500 leading-relaxed no-scrollbar"
                  onScroll={() => {
                    if (textareaRef.current && lineNumberRef.current) {
                      lineNumberRef.current.scrollTop = textareaRef.current.scrollTop
                    }
                  }}
                  placeholder="# 开始编写你的文档..."
                  value={markdownText}
                  onChange={(e) => setMarkdownText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab') {
                      e.preventDefault()
                      const target = e.target as HTMLTextAreaElement
                      const start = target.selectionStart
                      const end = target.selectionEnd
                      if (e.shiftKey) {
                        if (start > 0) {
                          const prevChar = markdownText.charAt(start - 1)
                          if (prevChar === '\t') {
                            setMarkdownText(prev => prev.substring(0, start - 1) + prev.substring(end))
                            setTimeout(() => {
                              if (textareaRef.current) {
                                textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start - 1
                              }
                            }, 0)
                          } else {
                            const lineStart = markdownText.lastIndexOf('\n', start - 1) + 1
                            const lineContent = markdownText.substring(lineStart, start)
                            const tabCount = (lineContent.match(/^\t*/) || [''])[0].length
                            if (tabCount > 0) {
                              setMarkdownText(prev => prev.substring(0, lineStart + tabCount - 1) + prev.substring(end))
                              setTimeout(() => {
                                if (textareaRef.current) {
                                  textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start - 1
                                }
                              }, 0)
                            }
                          }
                        }
                      } else {
                        setMarkdownText(prev => prev.substring(0, start) + '\t' + prev.substring(end))
                        setTimeout(() => {
                          if (textareaRef.current) {
                            textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 1
                          }
                        }, 0)
                      }
                    }
                  }}
                />
              </div>
            )}
            
            {editorMode === 'preview' && (
              <div 
                id="editor-preview" 
                className="w-full h-full bg-geek-card overflow-y-auto p-6 no-scrollbar markdown-preview-sm"
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {markdownText}
                </ReactMarkdown>
              </div>
            )}
          </>
        )}

        {activeTab === 'reader' && (
          <div 
            ref={readerRef}
            id="editor-reading" 
            className="w-full h-full bg-geek-bg overflow-y-auto no-scrollbar"
            onScroll={(e) => {
              const target = e.target as HTMLElement
              const scrollPercent = (target.scrollTop / (target.scrollHeight - target.clientHeight)) * 100
              setReadingProgress(Math.round(scrollPercent))
            }}
          >
            <div className="reading-mode-content">
              {readerText ? (
                <>
                  <pre className="whitespace-pre-wrap text-sm font-serif text-geek-text leading-relaxed p-8">
                    {readerText}
                  </pre>
                  {chapters.length > 1 && (
                    <div className="flex items-center justify-between px-8 pb-8">
                      <button
                        onClick={() => goToChapter(currentChapterIndex - 1)}
                        disabled={currentChapterIndex <= 0}
                        className="flex items-center space-x-2 text-xs font-mono text-geek-text px-4 py-2 rounded-lg border border-geek-border hover:border-emerald-500 disabled:opacity-30 disabled:cursor-not-allowed transition"
                      >
                        <i className="fas fa-chevron-left text-[10px]"></i>
                        <span>上一章</span>
                      </button>
                      <span className="text-[11px] font-mono text-geek-muted">
                        {currentChapterTitle}
                      </span>
                      <button
                        onClick={() => goToChapter(currentChapterIndex + 1)}
                        disabled={currentChapterIndex >= chapters.length - 1}
                        className="flex items-center space-x-2 text-xs font-mono text-geek-text px-4 py-2 rounded-lg border border-geek-border hover:border-emerald-500 disabled:opacity-30 disabled:cursor-not-allowed transition"
                      >
                        <span>下一章</span>
                        <i className="fas fa-chevron-right text-[10px]"></i>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-geek-muted">
                  <i className="fas fa-book-open text-4xl mb-4"></i>
                  <p className="text-sm font-mono">请从文件树中打开一个 TXT 文件</p>
                </div>
              )}
            </div>
          </div>
        )}

        {showTableOfContents && (
          <div id="toc-panel" className="absolute right-4 top-16 w-56 bg-geek-card border border-geek-border rounded-lg p-3 shadow-lg z-10">
            <h3 className="text-xs font-bold font-mono text-emerald-400 mb-2 tracking-wider">目录</h3>
            <div className="space-y-1 max-h-48 overflow-y-auto no-scrollbar">
              {chapters.map((chapter, idx) => (
                <button
                  key={idx}
                  onClick={() => goToChapter(idx)}
                  className={`w-full text-left text-xs font-mono transition truncate flex items-center justify-between group ${
                    idx === currentChapterIndex ? 'text-emerald-400 font-bold' : 'text-geek-text hover:text-emerald-400'
                  }`}
                >
                  <span>{chapter.title}</span>
                  <i className="fas fa-chevron-right text-[10px] opacity-0 group-hover:opacity-100 transition-opacity text-geek-muted"></i>
                </button>
              ))}
            </div>
            <div className="mt-3 pt-2 border-t border-geek-border">
              <div className="flex items-center justify-between text-[10px] font-mono text-geek-muted mb-1">
                <span>阅读进度</span>
                <span>{readingProgress}%</span>
              </div>
              <div className="h-1 bg-geek-bg rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${readingProgress}%` }}
                ></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Editor
