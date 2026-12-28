import { Link } from '@tanstack/react-router'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  Add01Icon,
  BotIcon,
  Brain02Icon,
  Cancel01Icon,
  CheckListIcon,
  CheckmarkCircle01Icon,
  CodeIcon,
  CpuIcon,
  DatabaseIcon,
  Delete02Icon,
  Edit02Icon,
  File01Icon,
  FolderOpenIcon,
  GitBranchIcon,
  Globe02Icon,
  HelpCircleIcon,
  Image01Icon,
  Key01Icon,
  Message01Icon,
  MoonStarIcon,
  RefreshIcon,
  Search01Icon,
  Settings02Icon,
  SparklesIcon,
  StopIcon,
  Sun01Icon,
  Upload01Icon,
  UserMultipleIcon,
} from '@hugeicons/core-free-icons'
import { useCallback, useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'

import {
  GlassActionButton,
  GlassBadge,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassCard,
  GlassSlideToConfirm,
  GlassTabs,
} from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { turnTheme, useTheme } from './theme'

type EngineName = 'deepseek' | 'gemini' | 'hydrogen'

interface AgentInfo {
  id: 1 | 2
  engine: EngineName
  account_id: string
  account_label: string
  busy: boolean
  step: number
  task: string
  last_reason: string
  work_dir: string
  work_dir_name: string
  session_id: string | null
  current_title: string
  is_loaded_history: boolean
  model: string
  thinking_enabled: boolean
  show_thoughts: boolean
  search_enabled: boolean
  inject_queue_len: number
  has_token: boolean
}

interface AccountInfo {
  id: string
  label: string
  cookies: string
  profile: string
  exhausted?: boolean
}

interface BoardInfo {
  claims: { agent_id: number; text: string }[]
  events: string[]
  file_owners: Record<string, number>
  done_flags: Record<string, boolean>
  inboxes: Record<string, number>
  total_msgs_sent: Record<string, number>
}

interface StatsInfo {
  reads: number
  read_cache_hits: number
  chars_sent: number
  cmds: number
  patches: number
  files_written: number
  cache_entries: number
  cache_hit_pct: number
}

interface AgentState {
  agents: { '1': AgentInfo; '2': AgentInfo }
  accounts: AccountInfo[]
  team_mode: boolean
  split_ws: boolean
  board: BoardInfo
  config: {
    run_timeout_sec: number
    auto_vision_max: number
    custom_sys_prompt: string
    shared_dir: string
    split_dir_1: string
    split_dir_2: string
  }
  stats: StatsInfo
  capabilities: {
    has_gemini: boolean
    gemini_err: string
    has_aistudio: boolean
    aistudio_err: string
    has_mss: boolean
    has_pil: boolean
  }
}

interface AgentEvent {
  id: number
  ts: number
  kind: string
  agent_id?: number
  step?: number
  engine?: string
  chunk_kind?: 'think' | 'answer'
  text?: string
  tool?: string
  target?: string
  cmd?: string
  rc?: number
  stdout?: string
  stderr?: string
  summary?: string
  cache_hit?: boolean
  hunks?: number
  files?: string[]
  logs?: string
  team_acts?: string[]
  images?: string[]
  work_dir?: string
  reason?: string
  level?: 'success' | 'error' | 'info' | 'warning'
  title?: string
  description?: string
}

interface ChatSession {
  id: string
  title: string
  updated_at: number
  updated_fmt: string
  active: boolean
}

interface WorkspaceFile {
  path: string
  size: number
  mtime: number
  is_image: boolean
  owner?: number
}

interface TodoItem {
  text: string
  done: boolean
}

interface CheckpointItem {
  id: string
  ts: number
  label: string
  files: number
}

const DEFAULT_AGENT = (id: 1 | 2): AgentInfo => ({
  id,
  engine: 'deepseek',
  account_id: id === 1 ? 'acc1' : 'acc2',
  account_label: id === 1 ? 'Konto 1' : 'Konto 2',
  busy: false,
  step: 0,
  task: '',
  last_reason: 'Ready',
  work_dir: 'workspace',
  work_dir_name: 'workspace',
  session_id: null,
  current_title: '(not started)',
  is_loaded_history: false,
  model: 'deepseek-reasoner',
  thinking_enabled: true,
  show_thoughts: true,
  search_enabled: false,
  inject_queue_len: 0,
  has_token: true,
})

const DEFAULT_STATE: AgentState = {
  agents: { '1': DEFAULT_AGENT(1), '2': DEFAULT_AGENT(2) },
  accounts: [
    { id: 'acc1', label: 'Konto 1', cookies: 'cookies.json', profile: 'deepseek_profile' },
    { id: 'acc2', label: 'Konto 2', cookies: 'cookies_acc2.json', profile: 'deepseek_profile_acc2' },
  ],
  team_mode: false,
  split_ws: false,
  board: {
    claims: [],
    events: [],
    file_owners: {},
    done_flags: { '1': false, '2': false },
    inboxes: { '1': 0, '2': 0 },
    total_msgs_sent: { '1': 0, '2': 0 },
  },
  config: {
    run_timeout_sec: 500,
    auto_vision_max: 1,
    custom_sys_prompt: '',
    shared_dir: 'workspace',
    split_dir_1: 'workspace_1',
    split_dir_2: 'workspace_2',
  },
  stats: {
    reads: 0,
    read_cache_hits: 0,
    chars_sent: 0,
    cmds: 0,
    patches: 0,
    files_written: 0,
    cache_entries: 0,
    cache_hit_pct: 0,
  },
  capabilities: {
    has_gemini: true,
    gemini_err: '',
    has_aistudio: true,
    aistudio_err: '',
    has_mss: true,
    has_pil: true,
  },
}

function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function fmtClock(ts: number): string {
  try {
    return new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return ''
  }
}

async function apiJson<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const detail = (data as { detail?: string; error?: string }).detail || (data as { error?: string }).error || `HTTP ${res.status}`
    throw new Error(detail)
  }
  return data as T
}

export function AgentGui() {
  const [theme] = useTheme()
  const [connected, setConnected] = useState(false)
  const [state, setState] = useState<AgentState>(DEFAULT_STATE)
  const [events, setEvents] = useState<AgentEvent[]>([])
  const [streamBuf, setStreamBuf] = useState<{ '1': { think: string; answer: string }; '2': { think: string; answer: string } }>({
    '1': { think: '', answer: '' },
    '2': { think: '', answer: '' },
  })

  // Composer & mode state
  const [runMode, setRunMode] = useState<'solo' | 'team' | 'dual'>('solo')
  const [dualSplit, setDualSplit] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [prompt2, setPrompt2] = useState('')
  const [injectTarget, setInjectTarget] = useState<'0' | '1' | '2'>('0')
  const [pendingImages, setPendingImages] = useState<{ name: string; path: string; rel: string }[]>([])

  // View tabs
  const [centerTab, setCenterTab] = useState<'feed' | 'split' | 'console'>('feed')
  const [rightTab, setRightTab] = useState<'board' | 'files' | 'tools'>('board')
  const [wsView, setWsView] = useState<'shared' | '1' | '2'>('shared')
  const [autoScroll, setAutoScroll] = useState(true)

  // Inspector data
  const [files, setFiles] = useState<WorkspaceFile[]>([])
  const [fileFilter, setFileFilter] = useState('')
  const [todos, setTodos] = useState<TodoItem[]>([])
  const [todoInput, setTodoInput] = useState('')
  const [checkpoints, setCheckpoints] = useState<CheckpointItem[]>([])
  const [cpLabel, setCpLabel] = useState('')
  const [gitInfo, setGitInfo] = useState<{ status: string; log: string; diff: string }>({ status: '', log: '', diff: '' })
  const [commitMsg, setCommitMsg] = useState('')
  const [grepPattern, setGrepPattern] = useState('')
  const [grepOutput, setGrepOutput] = useState('')
  const [webUrl, setWebUrl] = useState('')
  const [webOutput, setWebOutput] = useState('')

  // Dialogs
  const [chatsOpen, setChatsOpen] = useState(false)
  const [chatsAgent, setChatsAgent] = useState<1 | 2>(1)
  const [chatsList, setChatsList] = useState<ChatSession[]>([])
  const [chatsLoading, setChatsLoading] = useState(false)
  const [chatsError, setChatsError] = useState<string | null>(null)
  const [chatsNeedsToken, setChatsNeedsToken] = useState(false)
  const [renameTarget, setRenameTarget] = useState<{ id: string; title: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ChatSession | null>(null)

  const [sysOpen, setSysOpen] = useState(false)
  const [sysText, setSysText] = useState('')

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [previewFile, setPreviewFile] = useState<{ path: string; ws: string; isImage: boolean; content?: string } | null>(null)
  const [models1, setModels1] = useState<string[]>([])

  const feedEndRef = useRef<HTMLDivElement>(null)
  const imgInputRef = useRef<HTMLInputElement>(null)
  const taskFileInputRef = useRef<HTMLInputElement>(null)

  const anyBusy = state.agents['1'].busy || state.agents['2'].busy

  // Sync runMode with team_mode initially when toggled externally
  useEffect(() => {
    setRunMode((prev) => {
      if (prev === 'dual') return prev
      return state.team_mode ? 'team' : 'solo'
    })
  }, [state.team_mode])

  useEffect(() => {
    if (!state.split_ws) {
      setWsView('shared')
    } else if (wsView === 'shared') {
      setWsView('1')
    }
  }, [state.split_ws, wsView])

  const refreshFiles = useCallback(async (ws = wsView) => {
    try {
      const data = await apiJson<{ files: WorkspaceFile[] }>(`/api/workspace/files?ws=${ws}`)
      setFiles(data.files || [])
    } catch {
      // ignore
    }
  }, [wsView])

  const refreshTools = useCallback(async (ws = wsView) => {
    try {
      const [td, cp, gt] = await Promise.all([
        apiJson<{ items: TodoItem[] }>(`/api/tools/todo?ws=${ws}`),
        apiJson<{ checkpoints: CheckpointItem[] }>(`/api/tools/checkpoints?ws=${ws}`),
        apiJson<{ status: string; log: string; diff: string }>(`/api/tools/git?ws=${ws}`),
      ])
      setTodos(td.items || [])
      setCheckpoints(cp.checkpoints || [])
      setGitInfo({ status: gt.status || '', log: gt.log || '', diff: gt.diff || '' })
    } catch {
      // ignore
    }
  }, [wsView])

  // Initial fetch & WebSocket real-time stream
  useEffect(() => {
    let ws: WebSocket | null = null
    let closed = false
    let reconnectTimer: number | undefined

    const loadInitial = async () => {
      try {
        const st = await apiJson<AgentState>('/api/state')
        setState(st)
        setSysText(st.config.custom_sys_prompt || '')
      } catch {
        // retry via ws
      }
    }
    loadInitial()

    const connect = () => {
      if (closed) return
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const url = `${proto}//${window.location.host}/ws`
      ws = new WebSocket(url)

      ws.onopen = () => {
        setConnected(true)
      }

      ws.onclose = () => {
        setConnected(false)
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 1800)
        }
      }

      ws.onerror = () => {
        ws?.close()
      }

      ws.onmessage = (msg) => {
        try {
          const payload = JSON.parse(msg.data)
          if (payload.kind === 'init') {
            if (payload.state) {
              setState(payload.state)
              setSysText(payload.state.config?.custom_sys_prompt || '')
            }
            if (Array.isArray(payload.history)) {
              setEvents(payload.history)
            }
            return
          }
          if (payload.kind === 'state_sync' && payload.state) {
            setState(payload.state)
            return
          }
          if (payload.kind === 'stream_chunk') {
            const aid = String(payload.agent_id === 2 ? 2 : 1) as '1' | '2'
            const ck = payload.chunk_kind === 'think' ? 'think' : 'answer'
            const txt = String(payload.text || '')
            setStreamBuf((prev) => ({
              ...prev,
              [aid]: {
                ...prev[aid],
                [ck]: prev[aid][ck] + txt,
              },
            }))
            return
          }
          if (payload.kind === 'step_start') {
            const aid = String(payload.agent_id === 2 ? 2 : 1) as '1' | '2'
            setStreamBuf((prev) => ({ ...prev, [aid]: { think: '', answer: '' } }))
          }
          if (payload.kind === 'agent_response' || payload.kind === 'agent_done') {
            const aid = String(payload.agent_id === 2 ? 2 : 1) as '1' | '2'
            setStreamBuf((prev) => ({ ...prev, [aid]: { think: '', answer: '' } }))
            refreshFiles()
          }
          if (payload.kind === 'toast') {
            const lvl = payload.level || 'info'
            if (lvl === 'success') toast.success(payload.title || 'Done', { description: payload.description })
            else if (lvl === 'error') toast.error(payload.title || 'Error', { description: payload.description })
            else toast.info(payload.title || 'Notice', { description: payload.description })
            return
          }
          setEvents((prev) => [...prev.slice(-399), payload as AgentEvent])
        } catch {
          // ignore malformed packet
        }
      }
    }

    connect()
    const pingId = window.setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send('ping')
    }, 25000)

    return () => {
      closed = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      clearInterval(pingId)
      ws?.close()
    }
  }, [refreshFiles])

  useEffect(() => {
    refreshFiles(wsView)
    if (rightTab === 'tools') refreshTools(wsView)
  }, [wsView, rightTab, refreshFiles, refreshTools])

  useEffect(() => {
    if (autoScroll) {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [events.length, streamBuf, autoScroll])

  // Load models when engine is gemini/deepseek
  useEffect(() => {
    apiJson<{ models: string[] }>('/api/models?agent_id=1')
      .then((d) => setModels1(d.models || []))
      .catch(() => {})
  }, [state.agents['1'].engine])

  const updateSettings = async (patch: Record<string, unknown>) => {
    try {
      const res = await apiJson<{ state: AgentState }>('/api/settings', {
        method: 'POST',
        body: JSON.stringify(patch),
      })
      if (res.state) setState(res.state)
    } catch (err) {
      toast.error('Settings error', { description: (err as Error).message })
    }
  }

  const changeEngine = async (agentId: 1 | 2, engine: EngineName) => {
    try {
      const res = await apiJson<{ state: AgentState }>('/api/engine', {
        method: 'POST',
        body: JSON.stringify({ agent_id: agentId, engine }),
      })
      setState(res.state)
      toast.success(`Agent ${agentId} -> ${engine.toUpperCase()}`)
    } catch (err) {
      toast.error(`Engine switch failed`, { description: (err as Error).message })
    }
  }

  const changeAccount = async (agentId: 1 | 2, accountId: string) => {
    try {
      const res = await apiJson<{ state: AgentState }>('/api/account', {
        method: 'POST',
        body: JSON.stringify({ agent_id: agentId, account_id: accountId }),
      })
      setState(res.state)
      toast.success(`Agent ${agentId} account -> ${accountId}`)
    } catch (err) {
      toast.error('Account switch failed', { description: (err as Error).message })
    }
  }

  const refreshToken = async (agentId: 1 | 2) => {
    try {
      const res = await apiJson<{ message: string }>('/api/token/refresh', {
        method: 'POST',
        body: JSON.stringify({ agent_id: agentId }),
      })
      toast.info(`Browser login opened (Agent ${agentId})`, { description: res.message })
    } catch (err) {
      toast.error('Token refresh error', { description: (err as Error).message })
    }
  }

  const sendTaskOrInject = async (overrideMode?: 'solo' | 'team' | 'dual' | 'a1' | 'a2' | 'inject') => {
    const txt = prompt.trim()
    if (!txt) {
      toast.warning('Enter a prompt or /command first')
      return
    }
    const mode = overrideMode ?? (anyBusy ? 'inject' : runMode)
    if (mode === 'dual' && dualSplit && !prompt2.trim() && !txt.includes('||')) {
      toast.warning('Provide Task 2 for split Dual mode')
      return
    }
    try {
      const res = await apiJson<{ ok: boolean; injected?: number[]; output?: string; state: AgentState }>('/api/task', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          text: txt,
          task2: dualSplit ? prompt2.trim() : '',
          target_agent: Number(injectTarget),
          images: pendingImages.map((im) => im.path),
        }),
      })
      if (res.state) setState(res.state)
      setPrompt('')
      if (dualSplit) setPrompt2('')
      setPendingImages([])
      if (res.injected?.length) {
        toast.success(`Message injected to Agent ${res.injected.join(', ')}`)
      } else if (res.output) {
        toast.info('Command executed', { description: res.output.slice(0, 140) })
      } else {
        toast.success(`Started (${mode.toUpperCase()})`)
      }
    } catch (err) {
      toast.error('Action failed', { description: (err as Error).message })
    }
  }

  const stopAgents = async () => {
    try {
      const res = await apiJson<{ state: AgentState }>('/api/stop', {
        method: 'POST',
        body: JSON.stringify({ agent_id: 0 }),
      })
      setState(res.state)
      toast.warning('Stop signal sent to agents')
    } catch (err) {
      toast.error('Stop failed', { description: (err as Error).message })
    }
  }

  const addAccount = async () => {
    try {
      const res = await apiJson<{ state: AgentState; account: { id: string; label: string } }>('/api/accounts/add', {
        method: 'POST',
        body: JSON.stringify({}),
      })
      if (res.state) setState(res.state)
      toast.success('Account ' + (res.account?.id || '') + ' added')
    } catch (err) {
      toast.error('Add account failed', { description: (err as Error).message })
    }
  }

  const removeAccount = async (id: string) => {
    try {
      const res = await apiJson<{ state: AgentState }>('/api/accounts/remove', {
        method: 'POST',
        body: JSON.stringify({ id }),
      })
      if (res.state) setState(res.state)
      toast.success('Account ' + id + ' removed')
    } catch (err) {
      toast.error('Remove failed', { description: (err as Error).message })
    }
  }

  const clearCache = async () => {
    try {
      const res = await apiJson<{ state: AgentState }>('/api/cache/clear', { method: 'POST' })
      setState(res.state)
      toast.success('Read cache cleared')
    } catch (err) {
      toast.error('Clear cache failed', { description: (err as Error).message })
    }
  }

  const openChatsDialog = async (aid: 1 | 2) => {
    setChatsAgent(aid)
    setChatsOpen(true)
    setChatsLoading(true)
    setChatsError(null)
    setChatsNeedsToken(false)
    try {
      const res = await apiJson<{ ok: boolean; chats: ChatSession[]; error?: string; needs_token?: boolean }>(`/api/chats?agent_id=${aid}`)
      if (!res.ok) {
        setChatsError(res.error || 'Failed to load chats')
        setChatsNeedsToken(Boolean(res.needs_token))
      }
      setChatsList(res.chats || [])
    } catch (err) {
      const msg = (err as Error).message
      setChatsError(msg)
      toast.error('Failed to fetch chats', { description: msg })
    } finally {
      setChatsLoading(false)
    }
  }

  const handleOpenChat = async (chat: ChatSession) => {
    try {
      const res = await apiJson<{ messages: number; state: AgentState }>('/api/chats/open', {
        method: 'POST',
        body: JSON.stringify({ agent_id: chatsAgent, session_id: chat.id, title: chat.title }),
      })
      setState(res.state)
      setChatsOpen(false)
      toast.success(`Agent ${chatsAgent} loaded chat`, { description: `${chat.title} (${res.messages} msgs)` })
    } catch (err) {
      toast.error('Open chat failed', { description: (err as Error).message })
    }
  }

  const handleNewChat = async (aid: 1 | 2) => {
    try {
      const res = await apiJson<{ state: AgentState }>('/api/chats/new', {
        method: 'POST',
        body: JSON.stringify({ agent_id: aid }),
      })
      setState(res.state)
      if (chatsOpen) openChatsDialog(aid)
      toast.success(`Created new chat for Agent ${aid}`)
    } catch (err) {
      toast.error('New chat failed', { description: (err as Error).message })
    }
  }

  const handleRenameChat = async () => {
    if (!renameTarget) return
    try {
      const res = await apiJson<{ state: AgentState }>('/api/chats/rename', {
        method: 'POST',
        body: JSON.stringify({ agent_id: chatsAgent, session_id: renameTarget.id, title: renameTarget.title }),
      })
      setState(res.state)
      setRenameTarget(null)
      openChatsDialog(chatsAgent)
      toast.success('Chat renamed')
    } catch (err) {
      toast.error('Rename failed', { description: (err as Error).message })
    }
  }

  const handleDeleteChat = async (chat: ChatSession) => {
    try {
      const res = await apiJson<{ state: AgentState }>('/api/chats/delete', {
        method: 'POST',
        body: JSON.stringify({ agent_id: chatsAgent, session_id: chat.id }),
      })
      setState(res.state)
      setDeleteTarget(null)
      openChatsDialog(chatsAgent)
      toast.success('Chat deleted')
    } catch (err) {
      toast.error('Delete failed', { description: (err as Error).message })
    }
  }

  const uploadAttachment = async (file: File, kind: 'image' | 'task') => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('kind', kind)
    fd.append('ws', wsView)
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Upload failed')
      if (kind === 'task') {
        setPrompt((prev) => (prev ? `${prev}\n${data.text}` : data.text))
        toast.success(`Loaded task from ${data.filename}`)
      } else {
        setPendingImages((prev) => [...prev, { name: data.filename, path: data.path, rel: data.rel_path }])
        toast.success(`Attached image: ${data.filename}`)
      }
    } catch (err) {
      toast.error('Upload error', { description: (err as Error).message })
    }
  }

  const onPromptPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items
    if (!items) return
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile()
        if (f) {
          e.preventDefault()
          uploadAttachment(f, 'image')
        }
      }
    }
  }

  const onPromptKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendTaskOrInject()
    }
  }

  const openFilePreview = async (f: WorkspaceFile) => {
    if (f.is_image) {
      setPreviewFile({ path: f.path, ws: wsView, isImage: true })
      return
    }
    try {
      const data = await apiJson<{ content: string }>(`/api/workspace/file?path=${encodeURIComponent(f.path)}&ws=${wsView}`)
      setPreviewFile({ path: f.path, ws: wsView, isImage: false, content: data.content })
    } catch (err) {
      toast.error('Cannot preview file', { description: (err as Error).message })
    }
  }

  const filteredFiles = useMemo(() => {
    const q = fileFilter.trim().toLowerCase()
    if (!q) return files
    return files.filter((f) => f.path.toLowerCase().includes(q))
  }, [files, fileFilter])

  const structuredEvents = useMemo(
    () => events.filter((e) => e.kind === 'step_start' || e.kind === 'tool_event' || e.kind === 'agent_response' || e.kind === 'agent_done'),
    [events],
  )
  const consoleLogs = useMemo(
    () => events.filter((e) => e.kind === 'log'),
    [events],
  )

  const renderEventItem = (ev: AgentEvent) => {
    const aid = ev.agent_id === 2 ? 2 : 1
    const agentBadgeClass = aid === 1 ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300' : 'bg-violet-500/15 text-violet-600 dark:text-violet-300'

    if (ev.kind === 'step_start') {
      return (
        <div key={ev.id} className="flex items-center gap-2 pt-2 text-xs text-muted-foreground">
          <span className={`rounded-full px-2 py-0.5 font-semibold ${agentBadgeClass}`}>AGENT {aid}</span>
          <span className="font-mono font-medium text-foreground">Step {ev.step}</span>
          <span className="uppercase">{ev.engine}</span>
          <span className="ml-auto font-mono opacity-60">{fmtClock(ev.ts)}</span>
        </div>
      )
    }

    if (ev.kind === 'tool_event') {
      const isHit = ev.tool === 'READ' && ev.cache_hit
      const isRun = ev.tool === 'RUN'
      const isImg = ev.tool === 'SCREENSHOT' || ev.tool === 'INSPECT' || ev.tool === 'AUTO_VISION'
      const imgWs = ev.work_dir?.endsWith('workspace_1') ? '1' : ev.work_dir?.endsWith('workspace_2') ? '2' : 'shared'

      return (
        <div key={ev.id} className="rounded-2xl border border-border bg-surface/80 p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 font-semibold ${agentBadgeClass}`}>A{aid}</span>
            <span className="rounded-md bg-muted px-2 py-0.5 font-mono font-semibold text-foreground">{ev.tool}</span>
            {isHit && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">CACHE HIT</span>}
            {isRun && (
              <span className={`rounded-full px-2 py-0.5 font-mono font-semibold ${ev.rc === 0 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'}`}>
                rc={ev.rc}
              </span>
            )}
            <span className="min-w-0 flex-1 truncate font-mono text-foreground">{ev.summary || ev.target || ev.cmd}</span>
            <span className="font-mono text-[11px] text-muted-foreground">{fmtClock(ev.ts)}</span>
          </div>
          {isRun && (ev.stdout || ev.stderr) && (
            <details className="mt-2">
              <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">Output</summary>
              <pre className="mt-1.5 max-h-56 overflow-auto rounded-xl bg-code p-2.5 font-mono text-[11px] whitespace-pre-wrap text-foreground">
                {ev.stdout}
                {ev.stderr ? `\n[STDERR]\n${ev.stderr}` : ''}
              </pre>
            </details>
          )}
          {isImg && ev.target && (
            <button
              type="button"
              onClick={() => setPreviewFile({ path: ev.target!, ws: imgWs, isImage: true })}
              className="mt-2 block overflow-hidden rounded-xl border border-border transition hover:opacity-90"
            >
              <img
                src={`/api/workspace/file?path=${encodeURIComponent(ev.target)}&ws=${imgWs}&raw=1`}
                alt={ev.target}
                className="max-h-44 w-auto object-contain"
              />
            </button>
          )}
        </div>
      )
    }

    if (ev.kind === 'agent_response') {
      return (
        <div key={ev.id} className="rounded-2xl border border-border bg-surface p-3.5 shadow-xs">
          <div className="mb-2 flex items-center gap-2 text-xs">
            <span className={`rounded-full px-2 py-0.5 font-semibold ${agentBadgeClass}`}>Agent {aid}</span>
            <span className="font-medium text-muted-foreground">Response · Step {ev.step}</span>
            {ev.files && ev.files.length > 0 && (
              <span className="rounded-full bg-blue-500/12 px-2 py-0.5 text-[11px] font-medium text-blue-600 dark:text-blue-300">
                {ev.files.length} file(s)
              </span>
            )}
            <span className="ml-auto font-mono text-[11px] text-muted-foreground">{fmtClock(ev.ts)}</span>
          </div>
          <pre className="max-h-80 overflow-auto font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">{ev.text}</pre>
        </div>
      )
    }

    if (ev.kind === 'agent_done') {
      return (
        <div key={ev.id} className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          <HugeiconsIcon icon={CheckmarkCircle01Icon} className="size-4 shrink-0" />
          <span className="font-semibold">Agent {aid} Finished:</span>
          <span>{ev.reason}</span>
          <span className="ml-auto font-mono opacity-70">Step {ev.step}</span>
        </div>
      )
    }

    return null
  }

  const renderAgentCard = (aid: 1 | 2) => {
    const info = state.agents[String(aid) as '1' | '2']
    const isDs = info.engine === 'deepseek'
    return (
      <GlassCard surface="frosted" tintAmount="default" className="flex flex-col gap-2.5 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`flex size-7 items-center justify-center rounded-full text-xs font-bold ${aid === 1 ? 'bg-sky-500 text-white' : 'bg-violet-500 text-white'}`}>
              A{aid}
            </span>
            <div className="leading-tight">
              <div className="text-sm font-semibold">{aid === 1 ? 'Agent 1 · Leader' : 'Agent 2 · Partner'}</div>
              <div className="text-[11px] text-muted-foreground">
                {info.work_dir_name} · {info.current_title}
              </div>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              info.busy
                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            <span className={`size-1.5 rounded-full ${info.busy ? 'animate-pulse bg-amber-500' : 'bg-emerald-500'}`} />
            {info.busy ? `Step ${info.step}` : 'IDLE'}
          </span>
        </div>

        <div className="text-xs text-muted-foreground">
          {info.busy ? (
            <span className="line-clamp-1 font-medium text-foreground">Task: {info.task || '...'}</span>
          ) : (
            <span className="line-clamp-1">Last: {info.last_reason}</span>
          )}
        </div>

        <GlassTabs
          aria-label={`Agent ${aid} engine`}
          size="sm"
          value={info.engine}
          onValueChange={(v) => changeEngine(aid, v as EngineName)}
          className="w-full justify-between"
          options={[
            { value: 'deepseek', label: 'DeepSeek' },
            { value: 'gemini', label: 'Gemini' },
            { value: 'hydrogen', label: 'Hydrogen' },
          ]}
        />

        {isDs && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <GlassTabs
                aria-label={`Agent ${aid} DeepSeek account`}
                size="sm"
                value={info.account_id}
                onValueChange={(v) => changeAccount(aid, v)}
                options={state.accounts.map((a) => ({ value: a.id, label: a.exhausted ? `${a.id} ⚠` : a.id }))}
              />
              <GlassButton size="sm" icon={<HugeiconsIcon icon={Key01Icon} />} onClick={() => refreshToken(aid)}>
                Token
              </GlassButton>
            </div>
            <div className="flex items-center gap-2">
              <GlassButton size="sm" className="flex-1" icon={<HugeiconsIcon icon={Message01Icon} />} onClick={() => openChatsDialog(aid)}>
                Chats
              </GlassButton>
              <GlassButton size="sm" icon={<HugeiconsIcon icon={Add01Icon} />} onClick={() => handleNewChat(aid)}>
                New
              </GlassButton>
            </div>
          </div>
        )}

        {aid === 1 && (
          <div className="flex flex-col gap-2 border-t border-black/8 pt-2 dark:border-white/10">
            {info.engine !== 'hydrogen' && models1.length > 0 && (
              <GlassSelect
                label="Model"
                value={info.model}
                onValueChange={(m) => m && updateSettings({ agent_id: 1, model: m })}
                options={models1.map((m) => ({ value: m, label: m }))}
                className="!w-full"
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-1">
              <Switch
                size="sm"
                label="Think"
                checked={info.thinking_enabled}
                onChange={(v) => updateSettings({ agent_id: 1, thinking_enabled: v })}
              />
              <Switch
                size="sm"
                label="Show"
                checked={info.show_thoughts}
                onChange={(v) => updateSettings({ agent_id: 1, show_thoughts: v })}
              />
              <Switch
                size="sm"
                label="Search"
                checked={info.search_enabled}
                onChange={(v) => updateSettings({ agent_id: 1, search_enabled: v })}
              />
            </div>
          </div>
        )}
      </GlassCard>
    )
  }

  return (
    <div className="relative isolate flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground">
      {/* Subtle atmospheric backdrop & architectural grid for real WebGL2 Liquid Glass refraction */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-28 -left-24 size-[420px] rounded-full bg-sky-400/20 blur-3xl dark:bg-sky-500/18" />
        <div className="absolute top-12 right-12 size-[360px] rounded-full bg-indigo-400/18 blur-3xl dark:bg-violet-500/16" />
        <div className="absolute -bottom-28 left-1/3 size-[400px] rounded-full bg-emerald-400/14 blur-3xl dark:bg-teal-500/12" />
        <div
          className="absolute inset-0 opacity-[0.35] dark:opacity-[0.2]"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--rail) 1px, transparent 1px), linear-gradient(to bottom, var(--rail) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      {/* Top Navigation & Control Bar */}
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border bg-surface/65 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sm">
            <HugeiconsIcon icon={BotIcon} className="size-5" />
          </div>
          <span className="text-base font-semibold tracking-tight">NextAgent</span>
          <GlassBadge className="bg-[#3291FF]">GUI</GlassBadge>
          <span
            title={connected ? 'WebSocket connected' : 'Reconnecting...'}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              connected ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
            }`}
          >
            <span className={`size-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'animate-ping bg-rose-500'}`} />
            {connected ? 'Live' : 'Offline'}
          </span>
        </div>

        <GlassTabs
          aria-label="Execution mode"
          size="md"
          value={runMode}
          onValueChange={(v) => {
            const next = v as 'solo' | 'team' | 'dual'
            setRunMode(next)
            if (next === 'solo') updateSettings({ team_mode: false })
            if (next === 'team') updateSettings({ team_mode: true })
          }}
          options={[
            { value: 'solo', label: 'Solo', icon: <HugeiconsIcon icon={CpuIcon} /> },
            { value: 'team', label: 'Team', icon: <HugeiconsIcon icon={UserMultipleIcon} /> },
            { value: 'dual', label: 'Dual', icon: <HugeiconsIcon icon={SparklesIcon} /> },
          ]}
        />

        <GlassTabs
          aria-label="Workspace mode"
          size="md"
          value={state.split_ws ? 'split' : 'shared'}
          onValueChange={(v) => updateSettings({ split_ws: v === 'split' })}
          options={[
            { value: 'shared', label: 'Shared WS' },
            { value: 'split', label: 'Split WS' },
          ]}
        />

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <GlassButtonGroup aria-label="Workspace actions" size="md">
            <GlassButtonGroupItem reveal="Chats" onClick={() => openChatsDialog(1)}>
              <HugeiconsIcon icon={Message01Icon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem reveal="System Prompt" onClick={() => setSysOpen(true)}>
              <HugeiconsIcon icon={Brain02Icon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem reveal="Settings & Stats" onClick={() => setSettingsOpen(true)}>
              <HugeiconsIcon icon={Settings02Icon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem reveal="Clear Cache" onClick={clearCache}>
              <HugeiconsIcon icon={DatabaseIcon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem reveal="Help" onClick={() => setHelpOpen(true)}>
              <HugeiconsIcon icon={HelpCircleIcon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem asChild>
              <Link to="/{-$locale}/docs" params={{ locale: undefined }} aria-label="Liquid Glass Docs">
                <HugeiconsIcon icon={CodeIcon} />
              </Link>
            </GlassButtonGroupItem>
          </GlassButtonGroup>

          <GlassButton
            size="md"
            className="w-10 !px-0"
            aria-label="Toggle theme"
            onClick={(e) => turnTheme(theme === 'dark' ? 'light' : 'dark', e.currentTarget)}
          >
            <HugeiconsIcon icon={theme === 'dark' ? Sun01Icon : MoonStarIcon} />
          </GlassButton>

          {anyBusy && (
            <GlassButton
              size="md"
              material="tinted"
              className="bg-rose-600 text-white"
              icon={<HugeiconsIcon icon={StopIcon} />}
              onClick={stopAgents}
            >
              Stop
            </GlassButton>
          )}
        </div>
      </header>

      {/* Main 3-Column Grid */}
      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-[340px_minmax(0,1fr)_348px]">
        {/* Left Column: Agents + Runtime Config */}
        <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-0.5">
          {renderAgentCard(1)}
          {renderAgentCard(2)}

          <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface/80 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Engine & Cache</span>
              <button type="button" onClick={clearCache} className="text-brand hover:underline">
                Flush ({state.stats.cache_entries})
              </button>
            </div>

            <RangeSlider
              label="RUN Timeout (s)"
              size="sm"
              min={5}
              max={600}
              step={5}
              value={Math.min(600, state.config.run_timeout_sec)}
              onChange={(val) => updateSettings({ run_timeout_sec: val })}
            />

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium">Auto-Vision</span>
              <GlassTabs
                aria-label="Auto vision limit"
                size="sm"
                value={String(state.config.auto_vision_max)}
                onValueChange={(v) => updateSettings({ auto_vision_max: Number(v) })}
                options={[
                  { value: '0', label: '0' },
                  { value: '1', label: '1' },
                  { value: '2', label: '2' },
                  { value: '3', label: '3' },
                  { value: '4', label: '4' },
                ]}
              />
            </div>

            
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium">Auto-Switch Account (limit)</span>
              <GlassTabs
                aria-label="Auto switch account on limit"
                size="sm"
                value={state.config.auto_switch_enabled ? 'on' : 'off'}
                onValueChange={(v) => setAutoSwitch(v === 'on')}
                options={[{ value: 'on', label: 'ON' }, { value: 'off', label: 'OFF' }]}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium">Auto-Token Refresh</span>
              <GlassTabs
                aria-label="Auto token refresh"
                size="sm"
                value={state.config.auto_refresh_enabled ? 'on' : 'off'}
                onValueChange={(v) => setAutoToken(v === 'on')}
                options={[{ value: 'on', label: 'ON' }, { value: 'off', label: 'OFF' }]}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium">Context checkpoint (steps)</span>
              <GlassTabs
                aria-label="Context checkpoint interval"
                size="sm"
                value={String(state.config.agent_context_interval ?? 10)}
                onValueChange={(v) => setContextInterval(Number(v))}
                options={[
                  { value: '0', label: 'Off' },
                  { value: '5', label: '5' },
                  { value: '10', label: '10' },
                  { value: '20', label: '20' },
                ]}
              />
            </div>

<div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div className="rounded-xl bg-muted/70 p-2">
                <div className="font-mono text-sm font-semibold">{state.stats.reads}</div>
                <div className="text-[10px] text-muted-foreground">Reads</div>
              </div>
              <div className="rounded-xl bg-muted/70 p-2">
                <div className="font-mono text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  {state.stats.cache_hit_pct}%
                </div>
                <div className="text-[10px] text-muted-foreground">Saved</div>
              </div>
              <div className="rounded-xl bg-muted/70 p-2">
                <div className="font-mono text-sm font-semibold">{state.stats.cmds}</div>
                <div className="text-[10px] text-muted-foreground">RUN</div>
              </div>
            </div>
          </div>
          {/* Accounts list */}
          <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface/80 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Accounts ({state.accounts.length})</span>
              <button
                type="button"
                onClick={addAccount}
                aria-label="Add account"
                className="text-brand hover:underline"
              >
                + Add
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await apiJson<{ state: AgentState }>('/api/autoswitch', { method: 'POST', body: JSON.stringify({ reset: true }) })
                    if (res.state) setState(res.state)
                    toast.success('Exhausted accounts reset')
                  } catch (err) {
                    toast.error('Reset failed', { description: (err as Error).message })
                  }
                }}
                className="text-brand hover:underline"
              >
                Reset
              </button>
            </div>
            {state.accounts.length === 0 && (
              <div className="rounded-xl border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                No accounts in dsk/accounts.json
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              {state.accounts.map((a) => {
                const inA1 = state.agents['1'].account_id === a.id
                const inA2 = state.agents['2'].account_id === a.id
                return (
                  <div
                    key={a.id}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${a.exhausted ? 'border-rose-500/40 bg-rose-500/5' : 'border-border bg-background/60'}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold">{a.id}</span>
                        {a.exhausted && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300">LIMIT</span>
                        )}
                        {inA1 && (
                          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-300">A1</span>
                        )}
                        {inA2 && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">A2</span>
                        )}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">{a.label}</div>
                    </div>
                    <GlassButton size="sm" className="!px-2" aria-label={`Use ${a.id} for Agent 1`} onClick={() => changeAccount(1, a.id)}>A1</GlassButton>
                    <GlassButton size="sm" className="!px-2" aria-label={`Use ${a.id} for Agent 2`} onClick={() => changeAccount(2, a.id)}>A2</GlassButton>
                    <button
                      type="button"
                      aria-label={`Remove ${a.id}`}
                      onClick={() => removeAccount(a.id)}
                      className="px-1 text-rose-500 hover:text-rose-700"
                    >
                      ×
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </aside>

        {/* Center Column: Activity Stream + Interactive Composer */}
        <section className="flex min-h-0 flex-col gap-3">
          {/* Feed Header */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface/75 px-3 py-2">
            <GlassTabs
              aria-label="Feed view"
              size="sm"
              value={centerTab}
              onValueChange={(v) => setCenterTab(v as 'feed' | 'split' | 'console')}
              options={[
                { value: 'feed', label: 'Activity Feed' },
                { value: 'split', label: 'Split A1 | A2' },
                { value: 'console', label: `Console (${consoleLogs.length})` },
              ]}
            />
            <div className="flex items-center gap-2">
              <Switch size="sm" label="Auto-scroll" checked={autoScroll} onChange={setAutoScroll} />
              <GlassButton
                size="sm"
                icon={<HugeiconsIcon icon={Delete02Icon} />}
                onClick={() => setEvents([])}
              >
                Clear
              </GlassButton>
            </div>
          </div>

          {/* Stream Content */}
          <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-border bg-surface/55 p-3">
            {centerTab === 'feed' && (
              <div className="flex flex-col gap-2.5">
                {structuredEvents.length === 0 && !streamBuf['1'].answer && !streamBuf['1'].think && !streamBuf['2'].answer && (
                  <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-muted-foreground">
                    <HugeiconsIcon icon={SparklesIcon} className="size-8 opacity-60" />
                    <p className="text-sm font-medium text-foreground">NextAgent Ready</p>
                    <p className="max-w-md text-xs">
                      Type a task below, switch between Solo / Team / Dual modes, or enter any slash command (e.g.{' '}
                      <code className="font-mono">/dual</code>, <code className="font-mono">/a1</code>,{' '}
                      <code className="font-mono">/chats</code>, <code className="font-mono">/stats</code>).
                    </p>
                  </div>
                )}

                {structuredEvents.map(renderEventItem)}

                {(['1', '2'] as const).map((aid) => {
                  const buf = streamBuf[aid]
                  if (!buf.think && !buf.answer) return null
                  return (
                    <div key={`live-${aid}`} className="rounded-2xl border border-sky-500/30 bg-sky-500/5 p-3.5">
                      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-300">
                        <span className="size-2 animate-pulse rounded-full bg-sky-500" />
                        Agent {aid} streaming...
                      </div>
                      {buf.think && (
                        <details open className="mb-2 rounded-xl bg-muted/70 p-2.5 text-xs text-muted-foreground">
                          <summary className="cursor-pointer font-medium">Thinking trace</summary>
                          <pre className="mt-1.5 max-h-40 overflow-auto font-mono text-[11px] whitespace-pre-wrap">{buf.think}</pre>
                        </details>
                      )}
                      {buf.answer && (
                        <pre className="max-h-72 overflow-auto font-mono text-xs whitespace-pre-wrap text-foreground">{buf.answer}</pre>
                      )}
                    </div>
                  )
                })}
                <div ref={feedEndRef} />
              </div>
            )}

            {centerTab === 'split' && (
              <div className="grid h-full min-h-0 grid-cols-1 gap-3 md:grid-cols-2">
                {([1, 2] as const).map((aid) => (
                  <div key={aid} className="flex min-h-0 flex-col gap-2 overflow-y-auto rounded-xl border border-border bg-surface/60 p-2.5">
                    <div className="sticky top-0 z-10 flex items-center justify-between rounded-lg bg-surface/90 px-2 py-1 text-xs font-semibold">
                      <span>Agent {aid} ({state.agents[String(aid) as '1' | '2'].engine.toUpperCase()})</span>
                      <span className="text-muted-foreground">{state.agents[String(aid) as '1' | '2'].busy ? 'BUSY' : 'IDLE'}</span>
                    </div>
                    {structuredEvents.filter((e) => (e.agent_id ?? 1) === aid).map(renderEventItem)}
                    {(streamBuf[String(aid) as '1' | '2'].think || streamBuf[String(aid) as '1' | '2'].answer) && (
                      <pre className="rounded-xl bg-sky-500/10 p-2.5 font-mono text-xs whitespace-pre-wrap">
                        {streamBuf[String(aid) as '1' | '2'].think}
                        {streamBuf[String(aid) as '1' | '2'].answer}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}

            {centerTab === 'console' && (
              <div className="flex flex-col gap-1 font-mono text-xs">
                {consoleLogs.map((l) => (
                  <div key={l.id} className="flex gap-2 border-b border-border/40 py-0.5">
                    <span className="shrink-0 text-muted-foreground">{fmtClock(l.ts)}</span>
                    <span className="whitespace-pre-wrap break-words text-foreground">{l.text}</span>
                  </div>
                ))}
                <div ref={feedEndRef} />
              </div>
            )}
          </div>

          {/* Prompt Composer & Live Message Injection */}
          <div className="shrink-0 rounded-2xl border border-border bg-surface/85 p-3 shadow-sm">
            {anyBusy && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-500/12 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-300">
                <span className="font-medium">
                  Agent(s) running — typing here injects `[USER MESSAGE]` live at the next step.
                </span>
                <GlassTabs
                  aria-label="Inject target"
                  size="sm"
                  value={injectTarget}
                  onValueChange={(v) => setInjectTarget(v as '0' | '1' | '2')}
                  options={[
                    { value: '0', label: 'Active' },
                    { value: '1', label: 'A1' },
                    { value: '2', label: 'A2' },
                  ]}
                />
              </div>
            )}

            {runMode === 'dual' && !anyBusy && (
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  Dual mode: shared collaborative goal or independent tasks (Task 1 || Task 2)
                </span>
                <Switch size="sm" label="Independent tasks (||)" checked={dualSplit} onChange={setDualSplit} />
              </div>
            )}

            {pendingImages.length > 0 && (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {pendingImages.map((im, idx) => (
                  <div key={`${im.path}-${idx}`} className="flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-xs">
                    <HugeiconsIcon icon={Image01Icon} className="size-3.5" />
                    <span className="max-w-36 truncate">{im.name}</span>
                    <button
                      type="button"
                      onClick={() => setPendingImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <textarea
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onPaste={onPromptPaste}
                onKeyDown={onPromptKeyDown}
                placeholder={
                  anyBusy
                    ? 'Inject live message into running agent(s), or /stop, /status...'
                    : runMode === 'dual' && dualSplit
                      ? 'Task 1 for Agent 1...'
                      : 'Describe a coding task, paste multi-line text, or type any /command (/a1, /a2, /dual, /help)...'
                }
                className="w-full resize-y rounded-xl border border-border bg-background/70 px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
              />

              {runMode === 'dual' && dualSplit && !anyBusy && (
                <textarea
                  rows={2}
                  value={prompt2}
                  onChange={(e) => setPrompt2(e.target.value)}
                  placeholder="Task 2 for Agent 2..."
                  className="w-full resize-y rounded-xl border border-border bg-background/70 px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    ref={imgInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) uploadAttachment(f, 'image')
                      e.target.value = ''
                    }}
                  />
                  <input
                    ref={taskFileInputRef}
                    type="file"
                    accept=".txt,.md,.py,.json,.prompt"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) uploadAttachment(f, 'task')
                      e.target.value = ''
                    }}
                  />
                  <GlassButton
                    size="sm"
                    icon={<HugeiconsIcon icon={Image01Icon} />}
                    onClick={() => imgInputRef.current?.click()}
                  >
                    Image
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    icon={<HugeiconsIcon icon={Upload01Icon} />}
                    onClick={() => taskFileInputRef.current?.click()}
                  >
                    Load File
                  </GlassButton>
                </div>

                <div className="flex items-center gap-2">
                  {!anyBusy && (
                    <>
                      <GlassButton size="sm" onClick={() => sendTaskOrInject('a1')}>
                        A1
                      </GlassButton>
                      <GlassButton size="sm" onClick={() => sendTaskOrInject('a2')}>
                        A2
                      </GlassButton>
                    </>
                  )}
                  <GlassActionButton
                    material="tinted"
                    size="md"
                    className="bg-[#0088ff] text-white"
                    pendingLabel={anyBusy ? 'Injecting' : 'Starting'}
                    successLabel={anyBusy ? 'Injected' : 'Started'}
                    resetAfter={1200}
                    onAction={() => sendTaskOrInject()}
                  >
                    {anyBusy ? 'Inject Message' : runMode === 'team' ? 'Start Team' : runMode === 'dual' ? 'Start Dual' : 'Run Task'}
                  </GlassActionButton>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Team Board, Files, Built-in Tools */}
        <aside className="flex min-h-0 flex-col gap-3 rounded-2xl border border-border bg-surface/75 p-3">
          <div className="flex shrink-0 items-center justify-center">
            <GlassTabs
              aria-label="Inspector tabs"
              size="sm"
              value={rightTab}
              onValueChange={(v) => setRightTab(v as 'board' | 'files' | 'tools')}
              className="w-fit"
              options={[
                { value: 'board', label: 'Board' },
                { value: 'files', label: 'Files' },
                { value: 'tools', label: 'Tools' },
              ]}
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            {rightTab === 'board' && (
              <div className="flex flex-col gap-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  {(['1', '2'] as const).map((aid) => (
                    <div key={aid} className="rounded-xl border border-border bg-background/60 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">AGENT {aid}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${state.board.done_flags[aid] ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'}`}>
                          {state.board.done_flags[aid] ? 'READY' : 'WORKING'}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        Inbox: {state.board.inboxes[aid]} · Sent: {state.board.total_msgs_sent[aid]}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="mb-1.5 font-semibold uppercase tracking-wider text-muted-foreground">Task Claims</div>
                  {state.board.claims.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-3 text-center text-muted-foreground">No claims yet</div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {state.board.claims.map((c, i) => (
                        <div key={i} className="rounded-xl border border-border bg-background/60 px-2.5 py-2">
                          <span className="mr-1.5 font-semibold text-sky-600 dark:text-sky-400">A{c.agent_id}:</span>
                          <span>{c.text}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 font-semibold uppercase tracking-wider text-muted-foreground">Recent Team Events</div>
                  {state.board.events.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-3 text-center text-muted-foreground">No events yet</div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {state.board.events.slice(-12).reverse().map((ev, i) => (
                        <div key={i} className="rounded-lg bg-muted/60 px-2.5 py-1.5 font-mono text-[11px]">
                          {ev}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {rightTab === 'files' && (
              <div className="flex flex-col gap-2.5 text-xs">
                {state.split_ws && (
                  <GlassTabs
                    aria-label="Workspace selector"
                    size="sm"
                    value={wsView}
                    onValueChange={(v) => setWsView(v as 'shared' | '1' | '2')}
                    options={[
                      { value: '1', label: 'WS 1' },
                      { value: '2', label: 'WS 2' },
                    ]}
                  />
                )}
                <div className="flex items-center gap-2">
                  <GlassInput
                    size="sm"
                    placeholder="Filter files..."
                    value={fileFilter}
                    onValueChange={setFileFilter}
                    className="!w-0 min-w-0 flex-1"
                    start={<HugeiconsIcon icon={Search01Icon} />}
                  />
                  <GlassButton size="sm" className="w-8 !px-0" aria-label="Refresh files" onClick={() => refreshFiles(wsView)}>
                    <HugeiconsIcon icon={RefreshIcon} />
                  </GlassButton>
                </div>

                <div className="flex flex-col gap-1">
                  {filteredFiles.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border p-4 text-center text-muted-foreground">Workspace empty</div>
                  )}
                  {filteredFiles.map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => openFilePreview(f)}
                      className="flex items-center gap-2 rounded-xl border border-transparent px-2.5 py-1.5 text-left transition hover:border-border hover:bg-muted/70"
                    >
                      <HugeiconsIcon icon={f.is_image ? Image01Icon : File01Icon} className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate font-mono">{f.path}</span>
                      {f.owner && (
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-300">
                          A{f.owner}
                        </span>
                      )}
                      <span className="shrink-0 text-[10px] text-muted-foreground">{fmtBytes(f.size)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {rightTab === 'tools' && (
              <div className="flex flex-col gap-4 text-xs">
                {/* TODO Planner */}
                <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/60 p-3">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <HugeiconsIcon icon={CheckListIcon} className="size-4" />
                    <span>TODO Plan</span>
                  </div>
                  {todos.map((td, idx) => (
                    <Checkbox
                      key={`${idx}-${td.text}`}
                      size="sm"
                      checked={td.done}
                      label={td.text}
                      onChange={async (checked) => {
                        const res = await apiJson<{ items: TodoItem[] }>('/api/tools/todo', {
                          method: 'POST',
                          body: JSON.stringify({ ws: wsView, action: 'toggle', index: idx + 1, done: checked }),
                        })
                        setTodos(res.items || [])
                      }}
                    />
                  ))}
                  <div className="flex items-center gap-2 pt-1">
                    <GlassInput
                      size="sm"
                      placeholder="item1 | item2..."
                      value={todoInput}
                      onValueChange={setTodoInput}
                      className="!w-0 min-w-0 flex-1"
                    />
                    <GlassButton
                      size="sm"
                      onClick={async () => {
                        const items = todoInput.split('|').map((s) => s.trim()).filter(Boolean)
                        if (!items.length) return
                        const res = await apiJson<{ items: TodoItem[] }>('/api/tools/todo', {
                          method: 'POST',
                          body: JSON.stringify({ ws: wsView, action: 'set', items }),
                        })
                        setTodos(res.items || [])
                        setTodoInput('')
                      }}
                    >
                      Set
                    </GlassButton>
                  </div>
                </div>

                {/* Checkpoints */}
                <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/60 p-3">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <HugeiconsIcon icon={FolderOpenIcon} className="size-4" />
                    <span>Checkpoints (Undo)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <GlassInput
                      size="sm"
                      placeholder="Snapshot label..."
                      value={cpLabel}
                      onValueChange={setCpLabel}
                      className="!w-0 min-w-0 flex-1"
                    />
                    <GlassButton
                      size="sm"
                      onClick={async () => {
                        const res = await apiJson<{ output: string; checkpoints: CheckpointItem[] }>('/api/tools/checkpoints', {
                          method: 'POST',
                          body: JSON.stringify({ ws: wsView, action: 'create', label: cpLabel }),
                        })
                        setCheckpoints(res.checkpoints || [])
                        setCpLabel('')
                        toast.success(res.output)
                      }}
                    >
                      Save
                    </GlassButton>
                  </div>
                  {checkpoints.slice(0, 4).map((cp) => (
                    <div key={cp.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-2.5 py-1.5">
                      <div className="min-w-0">
                        <div className="truncate font-mono font-medium">{cp.label || cp.id}</div>
                        <div className="text-[10px] text-muted-foreground">{cp.files} files</div>
                      </div>
                      <GlassButton
                        size="sm"
                        onClick={async () => {
                          const res = await apiJson<{ output: string }>('/api/tools/checkpoints', {
                            method: 'POST',
                            body: JSON.stringify({ ws: wsView, action: 'restore', id: cp.id }),
                          })
                          toast.success(res.output)
                          refreshFiles(wsView)
                        }}
                      >
                        Restore
                      </GlassButton>
                    </div>
                  ))}
                  {checkpoints.length > 0 && (
                    <GlassSlideToConfirm
                      size="sm"
                      pendingLabel="Restoring"
                      successLabel="Restored"
                      resetAfter={1800}
                      onConfirm={async () => {
                        const res = await apiJson<{ output: string }>('/api/tools/checkpoints', {
                          method: 'POST',
                          body: JSON.stringify({ ws: wsView, action: 'restore', id: checkpoints[0].id }),
                        })
                        toast.success(res.output)
                        refreshFiles(wsView)
                      }}
                    >
                      Slide to restore latest
                    </GlassSlideToConfirm>
                  )}
                </div>

                {/* Git & Grep & Web */}
                <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/60 p-3">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="flex items-center gap-1.5">
                      <HugeiconsIcon icon={GitBranchIcon} className="size-4" />
                      Git
                    </span>
                    <GlassButton size="sm" onClick={() => refreshTools(wsView)}>Refresh</GlassButton>
                  </div>
                  <pre className="max-h-28 overflow-auto rounded-lg bg-code p-2 font-mono text-[10px] whitespace-pre-wrap">
                    {gitInfo.status || '(no git status)'}
                  </pre>
                  <div className="flex items-center gap-2">
                    <GlassInput
                      size="sm"
                      placeholder="Commit message..."
                      value={commitMsg}
                      onValueChange={setCommitMsg}
                      className="!w-0 min-w-0 flex-1"
                    />
                    <GlassButton
                      size="sm"
                      onClick={async () => {
                        if (!commitMsg.trim()) return
                        const res = await apiJson<{ output: string }>('/api/tools/git/commit', {
                          method: 'POST',
                          body: JSON.stringify({ ws: wsView, message: commitMsg }),
                        })
                        setCommitMsg('')
                        refreshTools(wsView)
                        toast.info(res.output)
                      }}
                    >
                      Commit
                    </GlassButton>
                  </div>
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/60 p-3">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <HugeiconsIcon icon={Search01Icon} className="size-4" />
                    <span>Grep</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <GlassInput
                      size="sm"
                      placeholder="Regex or text..."
                      value={grepPattern}
                      onValueChange={setGrepPattern}
                      className="!w-0 min-w-0 flex-1"
                    />
                    <GlassButton
                      size="sm"
                      onClick={async () => {
                        if (!grepPattern.trim()) return
                        const res = await apiJson<{ output: string }>('/api/tools/grep', {
                          method: 'POST',
                          body: JSON.stringify({ ws: wsView, pattern: grepPattern }),
                        })
                        setGrepOutput(res.output)
                      }}
                    >
                      Find
                    </GlassButton>
                  </div>
                  {grepOutput && (
                    <pre className="max-h-32 overflow-auto rounded-lg bg-code p-2 font-mono text-[10px] whitespace-pre-wrap">{grepOutput}</pre>
                  )}
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/60 p-3">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <HugeiconsIcon icon={Globe02Icon} className="size-4" />
                    <span>Web Fetch</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <GlassInput
                      size="sm"
                      placeholder="https://..."
                      value={webUrl}
                      onValueChange={setWebUrl}
                      className="!w-0 min-w-0 flex-1"
                    />
                    <GlassButton
                      size="sm"
                      onClick={async () => {
                        if (!webUrl.trim()) return
                        const res = await apiJson<{ output: string }>('/api/tools/web', {
                          method: 'POST',
                          body: JSON.stringify({ url: webUrl }),
                        })
                        setWebOutput(res.output)
                      }}
                    >
                      Fetch
                    </GlassButton>
                  </div>
                  {webOutput && (
                    <pre className="max-h-32 overflow-auto rounded-lg bg-code p-2 font-mono text-[10px] whitespace-pre-wrap">{webOutput}</pre>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* Dialog: Chat History Manager */}
      <GlassDialog open={chatsOpen} onOpenChange={setChatsOpen}>
        <GlassDialogContent className="max-w-lg">
          <GlassDialogTitle>DeepSeek Chats · Agent {chatsAgent}</GlassDialogTitle>
          <GlassDialogDescription>Load, create, rename or delete saved DeepSeek conversations.</GlassDialogDescription>
          <div className="flex items-center justify-between gap-2">
            <GlassTabs
              aria-label="Target agent for chats"
              size="sm"
              value={String(chatsAgent)}
              onValueChange={(v) => openChatsDialog(Number(v) as 1 | 2)}
              options={[
                { value: '1', label: 'Agent 1' },
                { value: '2', label: 'Agent 2' },
              ]}
            />
            <GlassButton size="sm" icon={<HugeiconsIcon icon={Add01Icon} />} onClick={() => handleNewChat(chatsAgent)}>
              New Chat
            </GlassButton>
          </div>

          <div className="min-h-0 max-h-72 overflow-y-auto pr-1">
            {chatsLoading ? (
              <div className="py-8 text-center text-sm opacity-70">Loading sessions...</div>
            ) : chatsError ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 text-center text-sm">
                <div className="text-rose-600 dark:text-rose-300">{chatsError}</div>
                {chatsNeedsToken && (
                  <GlassButton size="sm" icon={<HugeiconsIcon icon={Key01Icon} />} onClick={() => refreshToken(chatsAgent)}>
                    Odśwież Token (Przeglądarka)
                  </GlassButton>
                )}
              </div>
            ) : chatsList.length === 0 ? (
              <div className="py-8 text-center text-sm opacity-70">No sessions found</div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {chatsList.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 rounded-2xl border border-current/10 bg-current/5 px-3 py-2">
                    <button type="button" onClick={() => handleOpenChat(c)} className="min-w-0 flex-1 text-left">
                      <div className="truncate text-sm font-medium">
                        {c.active ? '★ ' : ''}
                        {c.title}
                      </div>
                      <div className="text-[11px] opacity-60">{c.updated_fmt}</div>
                    </button>
                    <button
                      type="button"
                      aria-label="Rename chat"
                      onClick={() => setRenameTarget({ id: c.id, title: c.title })}
                      className="rounded-full p-1.5 opacity-70 hover:bg-current/10 hover:opacity-100"
                    >
                      <HugeiconsIcon icon={Edit02Icon} className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete chat"
                      onClick={() => setDeleteTarget(c)}
                      className="rounded-full p-1.5 text-rose-500 opacity-75 hover:bg-rose-500/10 hover:opacity-100"
                    >
                      <HugeiconsIcon icon={Delete02Icon} className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {renameTarget && (
            <div className="flex items-center gap-2 pt-1">
              <GlassInput
                size="sm"
                value={renameTarget.title}
                onValueChange={(v) => setRenameTarget({ ...renameTarget, title: v })}
                className="!w-0 min-w-0 flex-1"
              />
              <GlassButton size="sm" onClick={handleRenameChat}>Save</GlassButton>
            </div>
          )}

          <GlassDialogFooter>
            <GlassDialogClose>Close</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* Alert Dialog: Confirm Delete Chat */}
      <GlassDialog alert open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <GlassDialogContent>
          <GlassDialogTitle>Delete chat?</GlassDialogTitle>
          <GlassDialogDescription>
            {deleteTarget ? `“${deleteTarget.title}” will be removed permanently.` : ''}
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>Cancel</GlassDialogClose>
            <GlassDialogClose variant="solid" onClick={() => deleteTarget && handleDeleteChat(deleteTarget)}>
              Delete
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* Dialog: System Prompt */}
      <GlassDialog open={sysOpen} onOpenChange={setSysOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>Custom System Prompt</GlassDialogTitle>
          <GlassDialogDescription>Appended to the agent instructions via system.txt.</GlassDialogDescription>
          <textarea
            rows={6}
            value={sysText}
            onChange={(e) => setSysText(e.target.value)}
            placeholder="Additional guidelines for the autonomous engineer..."
            className="w-full rounded-2xl border border-current/15 bg-current/5 p-3 text-sm outline-none focus:border-[#3291FF]"
          />
          <GlassDialogFooter>
            <GlassDialogClose
              variant="destructive"
              onClick={() => {
                setSysText('')
                updateSettings({ custom_sys_prompt: '' })
                toast.info('System prompt cleared')
              }}
            >
              Clear
            </GlassDialogClose>
            <GlassDialogClose>Cancel</GlassDialogClose>
            <GlassDialogClose
              variant="solid"
              onClick={() => {
                updateSettings({ custom_sys_prompt: sysText })
                toast.success('System prompt saved')
              }}
            >
              Save
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* Dialog: Session Stats & Advanced Settings */}
      <GlassDialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>Session Stats & Settings</GlassDialogTitle>
          <GlassDialogDescription>Token savings, read cache metrics and execution limits.</GlassDialogDescription>
          <div className="grid grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-2xl bg-current/8 p-3">
              <div className="text-xs opacity-65">Files Read</div>
              <div className="font-mono text-lg font-semibold">{state.stats.reads}</div>
            </div>
            <div className="rounded-2xl bg-current/8 p-3">
              <div className="text-xs opacity-65">Cache Hits</div>
              <div className="font-mono text-lg font-semibold">
                {state.stats.read_cache_hits} ({state.stats.cache_hit_pct}%)
              </div>
            </div>
            <div className="rounded-2xl bg-current/8 p-3">
              <div className="text-xs opacity-65">RUN Commands</div>
              <div className="font-mono text-lg font-semibold">{state.stats.cmds}</div>
            </div>
            <div className="rounded-2xl bg-current/8 p-3">
              <div className="text-xs opacity-65">Files / Patches</div>
              <div className="font-mono text-lg font-semibold">
                {state.stats.files_written} / {state.stats.patches}
              </div>
            </div>
            <div className="col-span-2 rounded-2xl bg-current/8 p-3">
              <div className="text-xs opacity-65">Chars Sent · Active Timeout</div>
              <div className="font-mono text-base font-semibold">
                {state.stats.chars_sent.toLocaleString()} chars · {state.config.run_timeout_sec}s
              </div>
            </div>
          </div>
          <GlassDialogFooter>
            <GlassDialogClose onClick={clearCache}>Clear Cache</GlassDialogClose>
            <GlassDialogClose variant="solid">Done</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* Dialog: File / Screenshot Preview */}
      <GlassDialog open={!!previewFile} onOpenChange={(o) => !o && setPreviewFile(null)}>
        <GlassDialogContent className="max-w-2xl">
          <GlassDialogTitle>{previewFile?.path || 'Preview'}</GlassDialogTitle>
          <div className="min-h-0 max-h-[65dvh] overflow-auto rounded-2xl bg-black/5 p-3 dark:bg-black/30">
            {previewFile?.isImage ? (
              <img
                src={`/api/workspace/file?path=${encodeURIComponent(previewFile.path)}&ws=${previewFile.ws}&raw=1`}
                alt={previewFile.path}
                className="mx-auto max-h-[58dvh] rounded-xl object-contain"
              />
            ) : (
              <pre className="font-mono text-xs whitespace-pre-wrap">{previewFile?.content}</pre>
            )}
          </div>
          <GlassDialogFooter>
            {previewFile?.isImage && (
              <GlassDialogClose
                onClick={() => {
                  setPendingImages((prev) => [
                    ...prev,
                    { name: previewFile.path.split('/').pop() || previewFile.path, path: previewFile.path, rel: previewFile.path },
                  ])
                  toast.success(`Attached ${previewFile.path} to prompt`)
                }}
              >
                Attach to Prompt
              </GlassDialogClose>
            )}
            <GlassDialogClose variant="solid">Close</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* Dialog: Help */}
      <GlassDialog open={helpOpen} onOpenChange={setHelpOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>NextAgent Commands & Tools</GlassDialogTitle>
          <GlassDialogDescription>All slash commands also work directly inside the prompt bar.</GlassDialogDescription>
          <div className="min-h-0 max-h-72 overflow-y-auto pr-1 font-mono text-xs leading-relaxed">
            <div>/team on|off · /dual task1 || task2 · /a1 task · /a2 task</div>
            <div>/msg text · /stop · /status · /ws shared|split</div>
            <div>/deepseek · /gemini · /hydrogen · /a1_engine · /a2_engine</div>
            <div>/accounts · /a1_account · /a2_account · /token · /token2</div>
            <div>/models · /model · /think · /show · /search</div>
            <div>/chats · /open n · /open2 n · /new · /rename · /del</div>
            <div>/timeout sec · /autovision 0-4 · /stats · /cacheclear · /sys</div>
          </div>
          <GlassDialogFooter>
            <GlassDialogClose variant="solid">Close</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassToaster side="top" align="end" title="NextAgent" />
    </div>
  )
}
