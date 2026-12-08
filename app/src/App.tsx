import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import MarkdownIt from 'markdown-it'
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  FolderGit2,
  GraduationCap,
  Library,
  LoaderCircle,
  Mail,
  Menu,
  Presentation,
  Search,
  Users,
  X,
} from 'lucide-react'
import {
  assignments,
  cases,
  documents,
  getDocument,
  repositoryUrl,
  sourceUrl,
  submissionLinks,
  type CourseDocument,
} from './data/course'

const baseUrl = import.meta.env.BASE_URL

function encodeContentPath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/')
}

function contentUrl(path: string) {
  return `${baseUrl}content/${encodeContentPath(path)}`
}

function resolveRelativePath(documentPath: string, relativePath: string) {
  const parts = documentPath.split('/').slice(0, -1)
  for (const part of relativePath.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') parts.pop()
    else parts.push(part)
  }
  return parts.join('/')
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[：:，,。．.（）()「」『』《》<>【】]/g, '')
    .replaceAll('[', '')
    .replaceAll(']', '')
    .replace(/\s+/g, '-')
}

const markdown = new MarkdownIt({ html: false, linkify: true, typographer: true })
const defaultLinkOpen = markdown.renderer.rules.link_open ?? ((tokens, index, options, _env, self) => self.renderToken(tokens, index, options))

markdown.renderer.rules.heading_open = (tokens, index, options, _env, self) => {
  const content = tokens[index + 1]?.content ?? ''
  tokens[index].attrSet('id', slugify(content))
  return self.renderToken(tokens, index, options)
}

markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  const token = tokens[index]
  const href = String(token.attrGet('href') ?? '')
  const documentPath = (env as { documentPath?: string }).documentPath ?? ''
  token.attrSet('data-original-href', href)

  if (/^https?:\/\//.test(href)) {
    token.attrSet('target', '_blank')
    token.attrSet('rel', 'noreferrer')
  } else if (href.startsWith('#')) {
    token.attrSet('data-anchor', decodeURIComponent(href.slice(1)))
  } else if (!href.startsWith('mailto:')) {
    const [rawPath, anchor = ''] = href.split('#')
    const resolved = resolveRelativePath(documentPath, rawPath)
    if (resolved.endsWith('.md')) {
      token.attrSet('data-document-path', resolved)
      token.attrSet('data-anchor', decodeURIComponent(anchor))
      token.attrSet('href', `#doc=${encodeURIComponent(resolved)}`)
    } else {
      token.attrSet('href', contentUrl(resolved))
    }
  }

  return defaultLinkOpen(tokens, index, options, env, self)
}

function shortDate(date: string) {
  const [, month, day] = date.split('-').map(Number)
  return `${month} 月 ${day} 日`
}

function daysUntil(date: string) {
  const now = new Date()
  const [year, month, day] = date.split('-').map(Number)
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const deadline = Date.UTC(year, month - 1, day)
  return Math.round((deadline - today) / 86_400_000)
}

function deadlineLabel(date: string) {
  const days = daysUntil(date)
  if (days < 0) return '已截止'
  if (days === 0) return '今天截止'
  if (days === 1) return '明天截止'
  return `${days} 天后截止`
}

function deadlineClass(date: string) {
  const days = daysUntil(date)
  if (days < 0) return 'is-past'
  if (days <= 3) return 'is-urgent'
  return 'is-upcoming'
}

function parseDocumentHash() {
  if (!window.location.hash.startsWith('#doc=')) return null
  const parameters = new URLSearchParams(window.location.hash.slice(1))
  const path = parameters.get('doc')
  return path ? { path, anchor: parameters.get('section') ?? '' } : null
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [searchIndex, setSearchIndex] = useState<Record<string, string>>({})
  const [activeDocument, setActiveDocument] = useState<CourseDocument | null>(() => {
    const target = parseDocumentHash()
    return target ? getDocument(target.path) ?? null : null
  })
  const [activeAnchor, setActiveAnchor] = useState(() => parseDocumentHash()?.anchor ?? '')
  const [documentBody, setDocumentBody] = useState('')
  const [documentLoading, setDocumentLoading] = useState(true)
  const [documentError, setDocumentError] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const readerScrollRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const sortedAssignments = useMemo(
    () => [...assignments].sort((a, b) => a.due.localeCompare(b.due)),
    [],
  )
  const nextAssignment = sortedAssignments.find((assignment) => daysUntil(assignment.due) >= 0) ?? sortedAssignments[sortedAssignments.length - 1]
  const sameDayAssignments = sortedAssignments.filter((assignment) => assignment.due === nextAssignment.due)

  const openDocument = useCallback((document: CourseDocument, anchor = '') => {
    previousFocusRef.current = window.document.activeElement as HTMLElement
    setDocumentLoading(true)
    setDocumentError('')
    setDocumentBody('')
    setActiveDocument(document)
    setActiveAnchor(anchor)
    const hash = `#doc=${encodeURIComponent(document.path)}${anchor ? `&section=${encodeURIComponent(anchor)}` : ''}`
    window.history.pushState(null, '', hash)
  }, [])

  const closeDocument = useCallback(() => {
    setActiveDocument(null)
    setDocumentBody('')
    setDocumentError('')
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
    previousFocusRef.current?.focus()
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all(
      documents.map(async (document) => {
        const response = await fetch(contentUrl(document.path))
        if (!response.ok) throw new Error(`无法读取 ${document.path}`)
        return [document.path, await response.text()] as const
      }),
    )
      .then((entries) => {
        if (!cancelled) setSearchIndex(Object.fromEntries(entries))
      })
      .catch(() => {
        if (!cancelled) setSearchIndex({})
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const handleHistory = () => {
      const target = parseDocumentHash()
      if (!target) {
        setActiveDocument(null)
        return
      }
      const document = getDocument(target.path)
      if (document) {
        setDocumentLoading(true)
        setDocumentError('')
        setDocumentBody('')
        setActiveDocument(document)
        setActiveAnchor(target.anchor)
      }
    }
    window.addEventListener('popstate', handleHistory)
    return () => window.removeEventListener('popstate', handleHistory)
  }, [])

  useEffect(() => {
    if (!activeDocument) return
    let cancelled = false
    fetch(contentUrl(activeDocument.path))
      .then((response) => {
        if (!response.ok) throw new Error('资料读取失败，请稍后重试。')
        return response.text()
      })
      .then((body) => {
        if (!cancelled) setDocumentBody(body)
      })
      .catch((error: Error) => {
        if (!cancelled) setDocumentError(error.message)
      })
      .finally(() => {
        if (!cancelled) setDocumentLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [activeDocument, reloadToken])

  useEffect(() => {
    if (!activeDocument) return
    const previousOverflow = window.document.body.style.overflow
    window.document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDocument()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activeDocument, closeDocument])

  useEffect(() => {
    if (!activeAnchor || documentLoading || !documentBody) return
    const timer = window.setTimeout(() => {
      const heading = window.document.getElementById(activeAnchor)
      heading?.scrollIntoView({ block: 'start' })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [activeAnchor, documentBody, documentLoading])

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (event.key === '/' && !activeDocument && !['INPUT', 'TEXTAREA'].includes(target.tagName)) {
        event.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [activeDocument])

  const searchResults = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return documents
    return documents.filter((document) =>
      `${document.title} ${document.summary} ${searchIndex[document.path] ?? ''}`.toLowerCase().includes(keyword),
    )
  }, [query, searchIndex])

  const renderedDocument = useMemo(() => {
    if (!activeDocument || !documentBody) return ''
    return markdown.render(documentBody, { documentPath: activeDocument.path })
  }, [activeDocument, documentBody])

  const handleDocumentLink = (event: React.MouseEvent<HTMLDivElement>) => {
    const link = (event.target as HTMLElement).closest('a')
    if (!link) return
    const targetPath = link.dataset.documentPath
    const anchor = link.dataset.anchor ?? ''
    if (targetPath) {
      event.preventDefault()
      const targetDocument = getDocument(targetPath)
      if (targetDocument) openDocument(targetDocument, anchor)
      return
    }
    if (link.getAttribute('href')?.startsWith('#') && anchor) {
      event.preventDefault()
      window.document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const closeMenu = () => setMenuOpen(false)

  return (
    <div className="site-shell" id="top">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#top" onClick={closeMenu} aria-label="公司金融课程资料站首页">
            <span className="brand-mark">CF</span>
            <span className="brand-name">公司金融<span>课程资料站</span></span>
          </a>
          <nav className="desktop-nav" aria-label="主导航">
            <a href="#overview">课程概览</a>
            <a href="#schedule">作业安排</a>
            <a href="#cases">小组案例</a>
            <a href="#resources">资料检索</a>
          </nav>
          <a className="repository-link" href={repositoryUrl} target="_blank" rel="noreferrer">
            <FolderGit2 size={18} aria-hidden="true" />
            <span>GitHub</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </a>
          <button
            className="menu-button"
            type="button"
            aria-label={menuOpen ? '关闭导航菜单' : '打开导航菜单'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
        {menuOpen && (
          <nav className="mobile-nav" aria-label="移动端导航">
            <a href="#overview" onClick={closeMenu}>课程概览<ChevronRight size={18} /></a>
            <a href="#schedule" onClick={closeMenu}>作业安排<ChevronRight size={18} /></a>
            <a href="#cases" onClick={closeMenu}>小组案例<ChevronRight size={18} /></a>
            <a href="#resources" onClick={closeMenu}>资料检索<ChevronRight size={18} /></a>
            <a href={repositoryUrl} target="_blank" rel="noreferrer" onClick={closeMenu}>GitHub 仓库<ArrowUpRight size={18} /></a>
          </nav>
        )}
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-grid page-width">
            <div className="hero-copy">
              <p className="hero-kicker"><span />UNDERGRADUATE · 2026 FALL</p>
              <h1 id="hero-title">公司金融</h1>
              <p className="hero-english">Corporate Finance</p>
              <p className="hero-description">课程通知、作业要求与案例分析资料，<br className="desktop-break" />集中一处，随时查阅。</p>
              <div className="hero-actions">
                <a className="primary-button" href="#schedule">查看近期安排<ArrowRight size={19} aria-hidden="true" /></a>
                <button className="text-button" type="button" onClick={() => openDocument(documents[0])}>阅读课程原文<ArrowUpRight size={17} aria-hidden="true" /></button>
              </div>
              <div className="hero-meta" aria-label="课程资料统计">
                <span><strong>7</strong> 次个人作业</span>
                <span><strong>3</strong> 个小组案例</span>
                <span><strong>23:59</strong> 统一截止</span>
              </div>
            </div>

            <aside className="next-deadline" aria-label="最近作业截止时间">
              <div className="deadline-topline">
                <span><Clock3 size={17} aria-hidden="true" />最近截止</span>
                <span className={`deadline-status ${deadlineClass(nextAssignment.due)}`}>{deadlineLabel(nextAssignment.due)}</span>
              </div>
              <div className="deadline-date">
                <strong>{nextAssignment.due.slice(8)}</strong>
                <span>{nextAssignment.due.slice(5, 7)} 月<br />2026</span>
              </div>
              <div className="deadline-rule" />
              <p className="deadline-label">NEXT ASSIGNMENT</p>
              <h2>{sameDayAssignments.map((assignment) => assignment.id).join(' · ')}</h2>
              <p>{sameDayAssignments.map((assignment) => assignment.title).join('、')}</p>
              <button className="deadline-link" type="button" onClick={() => openDocument(nextAssignment.document)}>
                查看作业要求<ArrowRight size={18} aria-hidden="true" />
              </button>
              <svg className="deadline-chart" viewBox="0 0 420 90" role="img" aria-label="抽象的金融数据折线装饰图">
                <path d="M0 73H420M0 45H420M0 17H420" className="chart-grid" />
                <path d="M0 70L45 63L86 67L128 43L170 50L213 31L256 39L300 15L342 29L380 10L420 16" className="chart-line" />
                <circle cx="300" cy="15" r="4" />
                <circle cx="380" cy="10" r="4" />
              </svg>
            </aside>
          </div>
          <div className="hero-notice">
            <div className="page-width notice-inner">
              <span className="notice-label">课程提示</span>
              <p>个人作业与小组案例报告均通过坚果云提交，截止前可再次提交同名文件。</p>
              <a href="#submission">前往提交入口<ArrowRight size={16} aria-hidden="true" /></a>
            </div>
          </div>
        </section>

        <section className="section page-width" id="overview" aria-labelledby="overview-title">
          <div className="section-heading split-heading">
            <div>
              <p className="section-kicker">COURSE OVERVIEW</p>
              <h2 id="overview-title">课程概览</h2>
            </div>
            <p>连玉君老师主讲的公司金融本科课程。以教材、习题与真实企业案例连接金融理论和决策实践。</p>
          </div>
          <div className="overview-grid">
            <div className="course-facts">
              <div className="fact-row">
                <GraduationCap aria-hidden="true" />
                <div><span>任课教师</span><strong>连玉君</strong></div>
                <a href="mailto:arlionn@163.com" aria-label="发送邮件给连玉君老师"><Mail size={19} /></a>
              </div>
              <div className="fact-row">
                <BookOpen aria-hidden="true" />
                <div><span>英文教材</span><strong>Corporate Finance · 6th ed.</strong><small>Berk & DeMarzo, 2024</small></div>
                <a href="https://www.pearson.com/en-us/subject-catalog/p/corporate-finance/P200000009791/9780137844906?tab=table-of-contents" target="_blank" rel="noreferrer" aria-label="查看英文教材信息"><ArrowUpRight size={19} /></a>
              </div>
              <div className="fact-row">
                <Library aria-hidden="true" />
                <div><span>中文教材</span><strong>《公司理财》第三版</strong><small>乔纳森·伯克、彼得·德马佐 著</small></div>
              </div>
            </div>
            <div className="assessment">
              <div className="assessment-heading"><h3>成绩构成</h3><span>总计 100%</span></div>
              <div className="assessment-bar" aria-label="课堂参与和考勤 10%，课后习题 15%，小组案例报告 15%，期末考试 60%">
                <span style={{ width: '10%' }} className="bar-participation" />
                <span style={{ width: '15%' }} className="bar-homework" />
                <span style={{ width: '15%' }} className="bar-case" />
                <span style={{ width: '60%' }} className="bar-exam" />
              </div>
              <div className="assessment-list">
                <div><span><i className="dot-participation" />课堂参与和考勤</span><strong>10%</strong></div>
                <div><span><i className="dot-homework" />课后习题</span><strong>15%</strong></div>
                <div><span><i className="dot-case" />小组案例报告</span><strong>15%</strong></div>
                <div><span><i className="dot-exam" />期末考试</span><strong>60%</strong></div>
              </div>
              <p className="exam-note"><Check size={17} aria-hidden="true" />闭卷考试，可携带一张双面 A4 备忘纸和计算器。</p>
            </div>
          </div>
        </section>

        <section className="section schedule-section" id="schedule" aria-labelledby="schedule-title">
          <div className="page-width">
            <div className="section-heading split-heading">
              <div>
                <p className="section-kicker">ASSIGNMENT SCHEDULE</p>
                <h2 id="schedule-title">个人作业安排</h2>
              </div>
              <p>所有日期均以北京时间 23:59 为截止时间。点击任一作业，即可阅读完整题目、格式与提交要求。</p>
            </div>
            <div className="schedule-list">
              {sortedAssignments.map((assignment) => (
                <button className="schedule-row" type="button" key={assignment.id} onClick={() => openDocument(assignment.document)}>
                  <span className="schedule-id">{assignment.id}</span>
                  <span className="schedule-name">{assignment.title}</span>
                  <span className="schedule-date"><CalendarDays size={17} aria-hidden="true" />{shortDate(assignment.due)}</span>
                  <span className={`schedule-status ${deadlineClass(assignment.due)}`}>{deadlineLabel(assignment.due)}</span>
                  <span className="schedule-arrow"><ArrowRight size={19} aria-hidden="true" /></span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="section page-width" id="cases" aria-labelledby="cases-title">
          <div className="section-heading split-heading">
            <div>
              <p className="section-kicker">GROUP CASE STUDIES</p>
              <h2 id="cases-title">小组案例分析</h2>
            </div>
            <p>全班组成 6 个小组，每组负责 1 个案例。课堂展示 20–30 分钟，报告与幻灯片须在展示前一天提交。</p>
          </div>
          <div className="case-list">
            {cases.map((caseItem) => (
              <article className="case-item" key={caseItem.id}>
                <div className="case-number">{caseItem.id}</div>
                <div className="case-content">
                  <h3>{caseItem.company}</h3>
                  <p>{caseItem.focus}</p>
                </div>
                <div className="case-date"><span>课堂展示</span><strong>{shortDate(caseItem.date)}</strong><small>{caseItem.weekday}</small></div>
                <button type="button" className="round-link" aria-label={`查看 ${caseItem.company} 案例思考题`} onClick={() => openDocument(documents[9])}>
                  <ArrowUpRight aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
          <div className="case-guide-row">
            <div><Presentation size={22} aria-hidden="true" /><span>报告结构、幻灯片排版与提交格式</span></div>
            <button type="button" onClick={() => openDocument(documents[10])}>查看案例规范<ArrowRight size={18} /></button>
          </div>
        </section>

        <section className="section resource-section" id="resources" aria-labelledby="resources-title">
          <div className="page-width">
            <div className="section-heading resource-heading">
              <p className="section-kicker">COURSE LIBRARY</p>
              <h2 id="resources-title">课程资料检索</h2>
              <p>搜索作业、案例、提交规范或资料正文。按 <kbd>/</kbd> 可快速聚焦搜索框。</p>
            </div>
            <label className="search-box">
              <Search size={22} aria-hidden="true" />
              <span className="sr-only">搜索课程资料</span>
              <input ref={searchInputRef} type="search" placeholder="例如：NPV、学术诚信、贵州茅台……" value={query} onChange={(event) => setQuery(event.target.value)} />
              {query && <button type="button" aria-label="清空搜索" onClick={() => setQuery('')}><X size={18} /></button>}
            </label>
            <div className="search-summary" aria-live="polite">
              <span>{query ? `找到 ${searchResults.length} 份相关资料` : `全部 ${documents.length} 份课程资料`}</span>
              <span>原文与源仓库保持同步</span>
            </div>
            <div className="document-list">
              {searchResults.map((document) => (
                <button className="document-row" type="button" key={document.id} onClick={() => openDocument(document)}>
                  <span className="document-icon"><FileText size={21} aria-hidden="true" /></span>
                  <span className="document-copy"><small>{document.kind}</small><strong>{document.title}</strong><span>{document.summary}</span></span>
                  <ArrowRight className="document-arrow" size={20} aria-hidden="true" />
                </button>
              ))}
              {searchResults.length === 0 && (
                <div className="empty-state"><Search size={28} aria-hidden="true" /><h3>没有找到相关资料</h3><p>试试更短的关键词，或清空搜索查看全部资料。</p><button type="button" onClick={() => setQuery('')}>查看全部资料</button></div>
              )}
            </div>
          </div>
        </section>

        <section className="section submission-section" id="submission" aria-labelledby="submission-title">
          <div className="page-width">
            <div className="section-heading split-heading light-heading">
              <div><p className="section-kicker">SUBMISSION</p><h2 id="submission-title">提交与学术诚信</h2></div>
              <p>请核对文件格式与命名要求。使用 AI 工具时，须在作业文首披露工具、用途、关键提示词与对话链接。</p>
            </div>
            <div className="submission-links">
              <a href={submissionLinks.personal} target="_blank" rel="noreferrer">
                <span className="submission-icon"><FileText aria-hidden="true" /></span>
                <span><small>坚果云收件入口</small><strong>个人作业提交</strong><p>当前入口用于 HW-04，提交编号为 Hola-Kola。</p></span>
                <ArrowUpRight aria-hidden="true" />
              </a>
              <a href={submissionLinks.group} target="_blank" rel="noreferrer">
                <span className="submission-icon"><Users aria-hidden="true" /></span>
                <span><small>坚果云收件入口</small><strong>小组案例报告提交</strong><p>由组长统一提交报告、幻灯片及附件。</p></span>
                <ArrowUpRight aria-hidden="true" />
              </a>
            </div>
            <button className="integrity-link" type="button" onClick={() => openDocument(documents[1], 'ai-工具的使用')}>
              阅读 AI 使用与学术诚信说明<ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="page-width footer-grid">
          <div><a className="brand footer-brand" href="#top"><span className="brand-mark">CF</span><span className="brand-name">公司金融<span>课程资料站</span></span></a><p>让课程资料更易读，让重要安排更清楚。</p></div>
          <div className="footer-links"><strong>资料来源</strong><a href={sourceUrl} target="_blank" rel="noreferrer">Gitee 源仓库<ArrowUpRight size={14} /></a><a href="https://github.com/lianxhcn/CF" target="_blank" rel="noreferrer">原课程 GitHub<ArrowUpRight size={14} /></a><a href={repositoryUrl} target="_blank" rel="noreferrer">本站 GitHub 仓库<ArrowUpRight size={14} /></a></div>
          <div className="footer-links"><strong>课程联系</strong><a href="mailto:arlionn@163.com">连玉君老师<Mail size={14} /></a><a href="mailto:pjb201935019@163.com">浦进博助教<Mail size={14} /></a></div>
          <a className="back-to-top" href="#top" aria-label="返回页面顶部"><ArrowUp aria-hidden="true" /></a>
        </div>
        <div className="page-width footer-bottom"><span>Corporate Finance · Undergraduate Course</span><span>资料内容以课程通知原文为准</span></div>
      </footer>

      {activeDocument && (
        <div className="reader-overlay" role="dialog" aria-modal="true" aria-labelledby="reader-title" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDocument() }}>
          <div className="reader-panel">
            <header className="reader-header">
              <div className="reader-header-title"><span>{activeDocument.kind}</span><h2 id="reader-title">{activeDocument.title}</h2></div>
              <div className="reader-actions">
                <a href={`${repositoryUrl}/blob/main/${encodeContentPath(activeDocument.path)}`} target="_blank" rel="noreferrer"><FolderGit2 size={17} />查看原文</a>
                <button ref={closeButtonRef} type="button" onClick={closeDocument} aria-label="关闭资料阅读器"><X aria-hidden="true" /></button>
              </div>
            </header>
            <div className="reader-layout">
              <aside className="reader-sidebar" aria-label="课程资料目录">
                <p>课程资料</p>
                {documents.map((document) => (
                  <button type="button" key={document.id} className={document.path === activeDocument.path ? 'active' : ''} onClick={() => openDocument(document)}>
                    <span>{document.shortTitle}</span><ChevronRight size={15} aria-hidden="true" />
                  </button>
                ))}
              </aside>
              <div className="reader-scroll" ref={readerScrollRef}>
                {documentLoading && <div className="reader-state"><LoaderCircle className="spin" size={30} aria-hidden="true" /><p>正在读取课程资料…</p></div>}
                {documentError && <div className="reader-state reader-error"><p>{documentError}</p><button type="button" onClick={() => { setDocumentLoading(true); setDocumentError(''); setReloadToken((token) => token + 1) }}>重新加载</button></div>}
                {!documentLoading && !documentError && (
                  <article className="markdown-body" onClick={handleDocumentLink} dangerouslySetInnerHTML={{ __html: renderedDocument }} />
                )}
                <div className="reader-end"><span>END OF DOCUMENT</span><button type="button" onClick={() => readerScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}>返回文首<ArrowUp size={15} /></button></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
