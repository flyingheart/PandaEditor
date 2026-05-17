import { useState } from 'react'

interface EditorProps {
  activeTab: 'markdown' | 'reader'
  onTabChange: (tab: 'markdown' | 'reader') => void
}

function Editor({ activeTab, onTabChange }: EditorProps) {
  const [showTableOfContents, setShowTableOfContents] = useState(false)
  const [readingProgress] = useState(35)
  const [chapters] = useState([
    { id: '1', title: '第1章 引言', position: 0 },
    { id: '2', title: '第2章 准备工作', position: 15 },
    { id: '3', title: '第3章 核心概念', position: 30 },
    { id: '4', title: '第4章 高级特性', position: 50 },
    { id: '5', title: '第5章 实战案例', position: 75 },
  ])

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-5 py-3 border-b border-geek-border flex justify-between items-center bg-[#0c110f] flex-shrink-0">
        <div className="flex items-center">
          <div id="file-breadcrumb" className="text-xs font-mono tracking-wide flex items-center">
            <i className="far fa-file-code mr-2 text-emerald-500 text-sm"></i>
            <span id="current-filename" className="text-white">第一章_黑暗森林.md</span>
            <span id="save-status" className="ml-4 text-[10px] opacity-0 text-lime-400 font-bold tracking-widest transition-opacity">
              ● SUCCESS COMPILED
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-4">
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
          <button className="text-geek-muted hover:text-emerald-400 transition">
            <i id="save-icon" className="fas fa-save text-base"></i>
          </button>
          <button
            onClick={() => setShowTableOfContents(!showTableOfContents)}
            className="text-geek-muted hover:text-emerald-400 transition"
          >
            <i className="fas fa-list text-base"></i>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-hidden relative" id="editor-container">
        {activeTab === 'markdown' && (
          <textarea
            id="editor-md"
            className="w-full h-full bg-transparent p-6 text-sm font-mono focus:outline-none resize-none text-geek-text caret-emerald-500 leading-relaxed no-scrollbar"
            placeholder="# 开始编写高维宇宙架构 logic 大纲..."
            defaultValue={`# 第一章：黑暗森林法则

宇宙就是一座黑暗森林，每个文明都是带枪的猎人。像幽灵般潜行于林间，轻轻拨开挡道的树枝，竭力不让脚步发出一点儿声音，连呼吸都必须小心翼翼。

## 1.1 基本公理

### 公理一：生存是文明的第一需要

> 文明的首要目标是确保自身的延续和发展。

### 公理二：文明不断增长和扩张，但宇宙中的物质总量保持不变

资源的有限性决定了文明之间必然存在竞争关系。

## 1.2 猜疑链

在宇宙尺度上，文明之间无法建立有效的信任：

1. **善意文明**：即使一个文明表现出善意，其他文明无法确定其真实意图
2. **技术爆炸**：文明的技术发展可能呈指数级增长，今天的弱势文明可能在短时间内超越强势文明
3. **距离障碍**：星际距离导致沟通延迟，无法及时建立信任关系

## 1.3 黑暗森林法则

基于以上公理，宇宙社会学推导出**黑暗森林法则**：

> **隐藏自己，清理对手**

任何暴露自己存在的文明都将很快被消灭，这就是宇宙的生存法则。

\`\`\`rust
fn main() {
    // 探测到坐标广播
    if detect_signal() {
        // 分析信号来源
        let source = analyze_source();
        
        // 判断威胁等级
        if is_threat(source) {
            // 执行清理
            execute_cleanup(source);
        }
    }
}
\`\`\`

---

**本章小结**：黑暗森林法则揭示了宇宙文明之间的残酷现实，为后续的故事发展奠定了理论基础。
`}
          />
        )}

        {activeTab === 'reader' && (
          <div id="editor-reading" className="w-full h-full bg-geek-bg overflow-y-auto no-scrollbar">
            <div className="reading-mode-content">
              <h1 className="text-2xl font-bold text-white mb-6 text-center">第一章：黑暗森林法则</h1>
              
              <p className="mb-4">
                宇宙就是一座黑暗森林，每个文明都是带枪的猎人。像幽灵般潜行于林间，轻轻拨开挡道的树枝，竭力不让脚步发出一点儿声音，连呼吸都必须小心翼翼。
              </p>

              <h2 className="text-xl font-bold text-emerald-400 mt-8 mb-4">1.1 基本公理</h2>
              
              <h3 className="text-lg font-semibold text-geek-text mt-6 mb-3">公理一：生存是文明的第一需要</h3>
              <blockquote className="border-l-2 border-emerald-500 pl-4 italic text-geek-muted my-4">
                文明的首要目标是确保自身的延续和发展。
              </blockquote>

              <h3 className="text-lg font-semibold text-geek-text mt-6 mb-3">公理二：文明不断增长和扩张，但宇宙中的物质总量保持不变</h3>
              <p className="mb-4">
                资源的有限性决定了文明之间必然存在竞争关系。
              </p>

              <h2 className="text-xl font-bold text-emerald-400 mt-8 mb-4">1.2 猜疑链</h2>
              <p className="mb-4">
                在宇宙尺度上，文明之间无法建立有效的信任：
              </p>
              <ol className="list-decimal list-inside space-y-2 mb-4">
                <li><strong className="text-emerald-400">善意文明</strong>：即使一个文明表现出善意，其他文明无法确定其真实意图</li>
                <li><strong className="text-emerald-400">技术爆炸</strong>：文明的技术发展可能呈指数级增长，今天的弱势文明可能在短时间内超越强势文明</li>
                <li><strong className="text-emerald-400">距离障碍</strong>：星际距离导致沟通延迟，无法及时建立信任关系</li>
              </ol>

              <h2 className="text-xl font-bold text-emerald-400 mt-8 mb-4">1.3 黑暗森林法则</h2>
              <p className="mb-4">
                基于以上公理，宇宙社会学推导出<strong className="text-amber-400">黑暗森林法则</strong>：
              </p>
              <blockquote className="border-l-2 border-amber-500 pl-4 italic text-amber-400 my-4 bg-geek-card rounded-r-lg">
                隐藏自己，清理对手
              </blockquote>
              <p className="mb-4">
                任何暴露自己存在的文明都将很快被消灭，这就是宇宙的生存法则。
              </p>

              <div className="bg-geek-card rounded-lg p-4 mb-6 overflow-x-auto">
                <pre className="text-xs font-mono text-geek-text">
{`fn main() {
    // 探测到坐标广播
    if detect_signal() {
        // 分析信号来源
        let source = analyze_source();
        
        // 判断威胁等级
        if is_threat(source) {
            // 执行清理
            execute_cleanup(source);
        }
    }
}`}
                </pre>
              </div>

              <hr className="border-geek-border my-6" />
              <p className="text-geek-muted text-sm">
                <strong className="text-emerald-400">本章小结</strong>：黑暗森林法则揭示了宇宙文明之间的残酷现实，为后续的故事发展奠定了理论基础。
              </p>
            </div>
          </div>
        )}

        {showTableOfContents && (
          <div className="absolute right-4 top-16 w-56 bg-geek-card border border-geek-border rounded-lg p-3 shadow-lg z-10">
            <h3 className="text-xs font-bold font-mono text-emerald-400 mb-2 tracking-wider">目录</h3>
            <div className="space-y-1">
              {chapters.map(chapter => (
                <button
                  key={chapter.id}
                  className="w-full text-left text-xs font-mono text-geek-text hover:text-emerald-400 transition truncate"
                >
                  {chapter.title}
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
