/**
 * 全插件顶层悬浮、可拖动「战术板」小窗口组件 (Floating Tactical Board)
 * 职责：
 * 1. 独立顶层浮层（z-index: 2147483000），支持 fullscreenchange 自动迁入/迁出原生全屏容器；
 * 2. 双模式隔离：「📚 战术储备分析」（多会话 localStorage 持久化、高频秒切、置顶/行内重命名/删除）
 *    与「⚔️ 战局 BP 分析」（实时 BP 上下文，战局结束/新开/退出时自动清空，最小化收起不清空）；
 * 3. 独立 API 折叠抽屉（不覆盖主设置；非敏感字段持久化，API Key 严格仅存内存且绝不写入 HTML value）；
 * 4. 严禁内联事件处理器、严禁 window.prompt/confirm、全量 escapeHtml 转义、支持完整 unmount() 清理。
 */

import { copyText, escapeHtml as esc } from './client_util.js';
import { TACTICAL_CHANNELS, fetchTacticalModelList, parseStructuredLoadoutReply, requestTacticalReply, summarizeLoadoutProposalChanges } from '../engine/tactical_board_client.js';
import {
  appendReserveMessage,
  clearReserveSessionMessages,
  clearReserveStore,
  cloneReserveStore,
  createReserveSession,
  deleteReserveSession,
  loadReserveStore,
  mergeReserveStores,
  readReserveStore,
  renameReserveSession,
  reserveStoresEqual,
  saveReserveStore,
  togglePinReserveSession,
} from './tactical_board_store.js';

const DRAG_THRESHOLD_PX = 5;
const VIEWPORT_MARGIN = 8;
const DEFAULT_PANEL_WIDTH = 370;
const DEFAULT_PANEL_HEIGHT = 500;

export function clampFloatingPosition(x, y, boxWidth, boxHeight, viewportWidth, viewportHeight, margin = VIEWPORT_MARGIN) {
  const vw = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1280;
  const vh = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 720;
  const w = Math.min(Math.max(40, Number(boxWidth) || 54), Math.max(40, vw - margin * 2));
  const h = Math.min(Math.max(32, Number(boxHeight) || 54), Math.max(32, vh - margin * 2));
  const maxX = Math.max(margin, vw - w - margin);
  const maxY = Math.max(margin, vh - h - margin);
  return {
    x: Math.round(Math.max(margin, Math.min(Number.isFinite(x) ? x : maxX, maxX))),
    y: Math.round(Math.max(margin, Math.min(Number.isFinite(y) ? y : maxY, maxY))),
  };
}

export function formatTacticalMessageHtml(rawText) {
  const escaped = esc(String(rawText ?? ''));
  return escaped
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function sameLoadoutTargetIdentity(a, b) {
  return Boolean(
    a && b
    && a.side === b.side
    && a.slotIndex === b.slotIndex
    && a.role === b.role
    && a.ign === b.ign
    && a.champId === b.champId
    && a.phase === b.phase,
  );
}

function canApplyLoadoutProposal(proposal, currentTarget) {
  return Boolean(
    proposal?.patch
    && !proposal.error
    && proposal.target?.editable
    && currentTarget?.editable
    && sameLoadoutTargetIdentity(proposal.target, currentTarget)
    && proposal.target.runeSignature === currentTarget.runeSignature,
  );
}

function formatShortTime(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return '';
  const d = new Date(n);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}`;
}

function getViewportSize() {
  const win = globalThis.window;
  const docEl = globalThis.document?.documentElement;
  return {
    width: Number(win?.innerWidth || docEl?.clientWidth || 1280),
    height: Number(win?.innerHeight || docEl?.clientHeight || 720),
  };
}

function getFullscreenElement() {
  return globalThis.document?.fullscreenElement || globalThis.document?.webkitFullscreenElement || null;
}

function bpResetNoticeForReason(reason) {
  if (reason === 'series_finished') return '🔄 本场系列赛已结束，已自动开启新的 BP 对话';
  if (reason === 'stage_closed') return '🔄 已退出 BP 舞台，战局对话已自动清空';
  if (reason === 'match_started') return '🔄 新战局已开启，已自动开启新的 BP 对话';
  if (reason === 'tactical_scope_changed') return '🔄 己方队伍已切换，上一队伍的符文对话已清空，已开启新的 BP 对话';
  return '🔄 上一战局已结束，已自动开启新的 BP 对话';
}

export class TacticalBoard {
  constructor({
    getContextSnapshot = () => null,
    getApiState = () => ({ apiChannels: {}, enableChannelB: false, tacticalApiConfig: null }),
    onTacticalApiChange = null,
    applyLoadoutSuggestion = null,
    initialChannel = 'AUTO',
    storage = null,
    defaultMountRoot = null,
    requestReply = requestTacticalReply,
    fetchModels = fetchTacticalModelList,
  } = {}) {
    this.getContextSnapshot = getContextSnapshot;
    this.getApiState = getApiState;
    this.onTacticalApiChange = onTacticalApiChange;
    this.applyLoadoutSuggestion = applyLoadoutSuggestion;
    this.storage = storage;
    this.defaultMountRoot = defaultMountRoot;
    this.requestReply = requestReply;
    this.fetchModels = fetchModels;

    this.isOpen = false;
    this.pluginVisible = true;
    this.mode = 'reserve'; // 'reserve' | 'bp'
    this.channel = typeof initialChannel === 'string' && initialChannel.trim() ? initialChannel.trim() : 'AUTO';
    this.includeContext = true;
    this.copiedMsgId = '';
    this.composing = false;

    // 独立 API 设置抽屉状态（本地兜底对象，用于无 AppShell 独立实例化场景；apiKey 仅存内存）
    this.localTacticalApi = {
      baseUrl: '',
      apiKey: '',
      model: '',
      temperature: 0.5,
      systemPromptExtra: '',
    };
    this.apiPanelOpen = false;
    this.fetchedModels = [];
    this.modelsLoading = false;
    this.modelsError = '';
    this.modelsAbortController = null;

    // 模式 1：战局 BP 分析（纯内存，随战局结束自动清空）
    this.bpMessages = [];
    this.bpScopeKey = '';
    this.bpDraftText = '';
    this.bpNotice = '';
    this.bpError = '';
    this.bpBusy = false;
    this.bpAbortController = null;

    // 模式 2：战术储备分析（多会话持久化存储）
    // 尚无持久化记录时，空会话只是本页占位符，不能当成“另一端已删除的基线会话”；
    // 否则两个空白页面先后发送时，会把先写入页面的会话或本页新问答误判为删除。
    const storedReserve = readReserveStore(this.storage);
    this.reserveStore = storedReserve || loadReserveStore(this.storage);
    this.reserveStorageBaseline = storedReserve
      ? cloneReserveStore(storedReserve)
      : { version: 1, activeSessionId: '', sessions: [] };
    this.reserveStorageWarning = '';
    this.reserveDraftText = '';
    this.reserveError = '';
    this.reserveBusy = false;
    this.reserveAbortController = null;
    this.sessionDrawerOpen = false;
    this.renamingSessionId = null;
    this.renameDraft = '';
    this.confirmClearAll = false;

    this.rootEl = null;
    this.mounted = false;
    this.instanceId = `tb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    this.msgSeq = 0;

    const vp = getViewportSize();
    this.panelPos = clampFloatingPosition(vp.width - DEFAULT_PANEL_WIDTH - 20, vp.height - DEFAULT_PANEL_HEIGHT - 20, DEFAULT_PANEL_WIDTH, DEFAULT_PANEL_HEIGHT, vp.width, vp.height);
    this.panelSize = { width: DEFAULT_PANEL_WIDTH, height: DEFAULT_PANEL_HEIGHT };

    this._dragState = null;
    this._onFullscreenChange = () => this.syncHostContainer();
    this._onWindowResize = () => this.handleViewportResize();
    this._onPointerMove = (e) => this.#handlePointerMove(e);
    this._onPointerUp = (e) => this.#handlePointerUp(e);
  }

  getActiveReserveSession() {
    const sessions = this.reserveStore?.sessions || [];
    const active = sessions.find((s) => s.id === this.reserveStore?.activeSessionId) || sessions[0];
    if (active) return active;
    this.reserveStore = loadReserveStore(this.storage);
    return this.reserveStore.sessions[0];
  }

  get messages() {
    return this.mode === 'bp' ? this.bpMessages : this.getActiveReserveSession().messages;
  }

  get draftText() {
    return this.mode === 'bp' ? this.bpDraftText : this.reserveDraftText;
  }

  set draftText(value) {
    const next = String(value ?? '');
    if (this.mode === 'bp') this.bpDraftText = next;
    else this.reserveDraftText = next;
  }

  get busy() {
    return this.mode === 'bp' ? this.bpBusy : this.reserveBusy;
  }

  get error() {
    return this.mode === 'bp' ? this.bpError : this.reserveError;
  }

  set error(value) {
    const next = String(value ?? '');
    if (this.mode === 'bp') this.bpError = next;
    else this.reserveError = next;
  }

  getTacticalApiConfig() {
    const external = this.getApiState?.()?.tacticalApiConfig;
    if (external && typeof external === 'object') {
      const temp = Number(external.temperature);
      return {
        baseUrl: typeof external.baseUrl === 'string' ? external.baseUrl : '',
        apiKey: typeof external.apiKey === 'string' ? external.apiKey : '',
        model: typeof external.model === 'string' ? external.model : '',
        temperature: Number.isFinite(temp) ? Math.max(0, Math.min(1.5, temp)) : 0.5,
        systemPromptExtra: typeof external.systemPromptExtra === 'string' ? external.systemPromptExtra : '',
      };
    }
    return { ...this.localTacticalApi };
  }

  updateTacticalApi(patch) {
    if (!patch || typeof patch !== 'object') return;
    const nextPatch = { ...patch };
    if (Object.hasOwn(patch, 'channel') && typeof patch.channel === 'string') {
      this.channel = patch.channel.trim() || 'AUTO';
    }
    if (Object.hasOwn(patch, 'baseUrl') && typeof patch.baseUrl === 'string') {
      const previousUrl = this.getTacticalApiConfig().baseUrl.trim();
      const nextUrl = patch.baseUrl.trim();
      if (previousUrl && previousUrl !== nextUrl) {
        // 旧地址的密钥不可复用给新服务；同时清空本地兜底与 AppShell 内存中的密钥。
        this.localTacticalApi.apiKey = '';
        if (!Object.hasOwn(patch, 'apiKey')) nextPatch.apiKey = '';
      }
      this.localTacticalApi.baseUrl = nextUrl;
    }
    if (Object.hasOwn(nextPatch, 'apiKey') && typeof nextPatch.apiKey === 'string') {
      this.localTacticalApi.apiKey = nextPatch.apiKey;
    }
    if (Object.hasOwn(patch, 'model') && typeof patch.model === 'string') {
      this.localTacticalApi.model = patch.model.trim();
    }
    if (Object.hasOwn(patch, 'temperature')) {
      const num = Number(patch.temperature);
      this.localTacticalApi.temperature = Number.isFinite(num) ? Math.max(0, Math.min(1.5, num)) : 0.5;
    }
    if (Object.hasOwn(patch, 'systemPromptExtra') && typeof patch.systemPromptExtra === 'string') {
      this.localTacticalApi.systemPromptExtra = patch.systemPromptExtra;
    }
    this.onTacticalApiChange?.(nextPatch);
  }

  #mergedReserveStore() {
    const remote = readReserveStore(this.storage);
    return remote && !reserveStoresEqual(remote, this.reserveStorageBaseline)
      ? mergeReserveStores(this.reserveStorageBaseline, this.reserveStore, remote)
      : this.reserveStore;
  }

  #persistReserveStore(candidate = this.#mergedReserveStore()) {
    const saved = saveReserveStore(this.storage, candidate);
    this.reserveStore = candidate;
    if (saved) {
      this.reserveStorageBaseline = cloneReserveStore(candidate);
      this.reserveStorageWarning = '';
      return true;
    }
    this.reserveStorageWarning = '⚠️ 战术储备未能写入浏览器存储（可能空间不足或禁用了站点存储）。本次记录仍保留在本页，请勿刷新页面；恢复存储后再编辑或发送一次即可重试保存。';
    return false;
  }

  #captureCurrentDraft() {
    const prevInput = this.rootEl?.querySelector?.('[data-tb-input]');
    if (prevInput && typeof prevInput.value === 'string') {
      this.draftText = prevInput.value;
    }
  }

  setMode(nextMode) {
    const normalized = nextMode === 'bp' ? 'bp' : 'reserve';
    if (this.mode === normalized) return;
    this.#captureCurrentDraft();
    this.mode = normalized;
    this.confirmClearAll = false;
    this.renamingSessionId = null;
    this.renameDraft = '';
    this.render();
  }

  resetBpSession({ reason = 'game_finished', switchToBp = false } = {}) {
    this.abortRequest('bp');
    this.bpMessages = [];
    this.bpError = '';
    this.bpNotice = bpResetNoticeForReason(reason);
    if (switchToBp) {
      this.#captureCurrentDraft();
      this.mode = 'bp';
      this.confirmClearAll = false;
      this.renamingSessionId = null;
      this.renameDraft = '';
    }
    this.render();
  }

  selectReserveSession(sessionId) {
    if (!sessionId || !this.reserveStore?.sessions?.some((s) => s.id === sessionId)) return;
    this.#captureCurrentDraft();
    this.reserveStore = { ...this.reserveStore, activeSessionId: sessionId };
    this.reserveError = '';
    this.confirmClearAll = false;
    this.renamingSessionId = null;
    this.renameDraft = '';
    this.#persistReserveStore();
    this.render();
  }

  createNewReserveSession(title) {
    this.#captureCurrentDraft();
    const { store } = createReserveSession(this.reserveStore, { title });
    this.reserveStore = store;
    this.reserveError = '';
    this.confirmClearAll = false;
    this.renamingSessionId = null;
    this.renameDraft = '';
    this.#persistReserveStore();
    this.render();
    return this.getActiveReserveSession();
  }

  startRenameReserveSession(sessionId) {
    const target = this.reserveStore?.sessions?.find((s) => s.id === sessionId);
    if (!target) return;
    this.renamingSessionId = sessionId;
    this.renameDraft = target.title;
    this.confirmClearAll = false;
    this.render();
  }

  commitRenameReserveSession(sessionId, newTitle) {
    const cleaned = String(newTitle ?? this.renameDraft ?? '').trim();
    if (cleaned) {
      this.reserveStore = renameReserveSession(this.reserveStore, sessionId, cleaned);
      this.#persistReserveStore();
    }
    this.renamingSessionId = null;
    this.renameDraft = '';
    this.render();
  }

  cancelRenameReserveSession() {
    this.renamingSessionId = null;
    this.renameDraft = '';
    this.render();
  }

  togglePinSession(sessionId) {
    this.reserveStore = togglePinReserveSession(this.reserveStore, sessionId);
    this.confirmClearAll = false;
    this.#persistReserveStore();
    this.render();
  }

  deleteSession(sessionId) {
    this.reserveStore = deleteReserveSession(this.reserveStore, sessionId);
    if (this.renamingSessionId === sessionId) {
      this.renamingSessionId = null;
      this.renameDraft = '';
    }
    this.confirmClearAll = false;
    this.#persistReserveStore();
    this.render();
  }

  clearAllReserveSessions() {
    this.abortRequest('reserve');
    this.reserveStore = clearReserveStore(this.storage);
    const saved = readReserveStore(this.storage);
    if (saved && reserveStoresEqual(saved, this.reserveStore)) {
      this.reserveStorageBaseline = cloneReserveStore(saved);
      this.reserveStorageWarning = '';
    } else {
      this.reserveStorageWarning = '⚠️ 清空操作未能写入浏览器存储。本页已清空，但刷新页面后旧记录可能重新出现。';
    }
    this.reserveError = '';
    this.confirmClearAll = false;
    this.renamingSessionId = null;
    this.renameDraft = '';
    this.render();
  }

  async fetchAvailableModels() {
    if (this.modelsAbortController) {
      this.modelsAbortController.abort(new DOMException('重新拉取模型列表', 'AbortError'));
    }
    const controller = new AbortController();
    this.modelsAbortController = controller;
    this.modelsLoading = true;
    this.modelsError = '';
    this.render();
    try {
      const cfg = this.getTacticalApiConfig();
      const list = await this.fetchModels(cfg, { signal: controller.signal });
      if (this.modelsAbortController !== controller || controller.signal.aborted) return [];
      this.fetchedModels = list;
      if (!list.length) {
        this.modelsError = '未拉取到可用模型，请手动填写模型名。';
      }
      return list;
    } catch (err) {
      if (controller.signal.aborted || err?.name === 'AbortError') return [];
      this.modelsError = err?.message || '拉取模型列表失败。';
      return [];
    } finally {
      if (this.modelsAbortController === controller) {
        this.modelsAbortController = null;
        this.modelsLoading = false;
        this.render();
      }
    }
  }

  mount(targetRoot = null) {
    if (targetRoot) this.defaultMountRoot = targetRoot;
    const doc = globalThis.document;
    if (!doc || typeof doc.createElement !== 'function') return false;
    if (!this.rootEl) {
      const host = doc.createElement('div');
      host.id = 'mc-tactical-board-host';
      host.className = 'mc-tb-host';
      host.setAttribute?.('data-tactical-board-host', 'true');
      this.rootEl = host;
    }
    this.syncHostContainer();
    if (!this.mounted) {
      doc.addEventListener?.('fullscreenchange', this._onFullscreenChange);
      doc.addEventListener?.('webkitfullscreenchange', this._onFullscreenChange);
      globalThis.window?.addEventListener?.('resize', this._onWindowResize);
      this.mounted = true;
    }
    this.render();
    return true;
  }

  syncHostContainer() {
    if (!this.rootEl) return;
    const fsEl = getFullscreenElement();
    const target = fsEl || this.defaultMountRoot || globalThis.document?.body || null;
    if (target && this.rootEl.parentNode !== target) {
      if (typeof target.append === 'function') target.append(this.rootEl);
      else if (typeof target.appendChild === 'function') target.appendChild(this.rootEl);
    }
    this.handleViewportResize();
  }

  handleViewportResize() {
    const vp = getViewportSize();
    const panelRect = this.rootEl?.querySelector?.('[data-tb-window]')?.getBoundingClientRect?.();
    const panelW = panelRect?.width || this.panelSize.width || DEFAULT_PANEL_WIDTH;
    const panelH = panelRect?.height || this.panelSize.height || DEFAULT_PANEL_HEIGHT;
    this.panelPos = clampFloatingPosition(this.panelPos.x, this.panelPos.y, panelW, panelH, vp.width, vp.height);
    this.#applyActiveElementPosition();
  }

  #applyActiveElementPosition() {
    const win = this.rootEl?.querySelector?.('[data-tb-window]');
    if (win?.style) {
      win.style.left = `${this.panelPos.x}px`;
      win.style.top = `${this.panelPos.y}px`;
    }
  }

  setPluginVisible(visible) {
    const next = Boolean(visible);
    const changed = this.pluginVisible !== next;
    this.pluginVisible = next;
    if (this.rootEl && (changed || (next && this.isOpen))) {
      this.render();
    }
  }

  openPanel() {
    if (!this.mounted) this.mount();
    this.isOpen = true;
    this.handleViewportResize();
    this.render();
  }

  closePanel() {
    this.#captureCurrentDraft();
    this.isOpen = false;
    this.render();
  }

  toggle() {
    if (this.isOpen) this.closePanel();
    else this.openPanel();
  }

  clearMessages() {
    if (this.mode === 'bp') {
      this.abortRequest('bp');
      this.bpMessages = [];
      this.bpError = '';
      this.bpNotice = '';
      this.copiedMsgId = '';
      this.render();
      return;
    }
    this.abortRequest('reserve');
    const active = this.getActiveReserveSession();
    this.reserveStore = clearReserveSessionMessages(this.reserveStore, active.id);
    this.reserveError = '';
    this.copiedMsgId = '';
    this.#persistReserveStore();
    this.render();
  }

  abortRequest(targetMode = this.mode) {
    if (targetMode === 'all' || targetMode === 'bp') {
      if (this.bpAbortController) {
        this.bpAbortController.abort(new DOMException('已取消本次战术板生成。', 'AbortError'));
        this.bpAbortController = null;
      }
      if (this.bpBusy) this.bpBusy = false;
    }
    if (targetMode === 'all' || targetMode === 'reserve') {
      if (this.reserveAbortController) {
        this.reserveAbortController.abort(new DOMException('已取消本次战术板生成。', 'AbortError'));
        this.reserveAbortController = null;
      }
      if (this.reserveBusy) this.reserveBusy = false;
    }
    if (targetMode === 'all' && this.modelsAbortController) {
      this.modelsAbortController.abort(new DOMException('已取消模型拉取。', 'AbortError'));
      this.modelsAbortController = null;
      this.modelsLoading = false;
    }
    this.render();
  }

  async sendMessage(rawText, { includeLoadoutProtocol } = {}) {
    const targetMode = this.mode;
    const isBp = targetMode === 'bp';
    const currentBusy = isBp ? this.bpBusy : this.reserveBusy;
    const text = String(rawText ?? this.draftText ?? '').trim();
    if (!text || currentBusy) return null;

    if (isBp) {
      this.bpDraftText = '';
      this.bpError = '';
      this.bpNotice = '';
      const scopeSnapshot = this.getContextSnapshot?.('bp') ?? null;
      const scopeKey = scopeSnapshot?.tacticalScopeKey || '';
      if (this.bpScopeKey && scopeKey && this.bpScopeKey !== scopeKey) {
        this.bpScopeKey = scopeKey;
        this.resetBpSession({ reason: 'tactical_scope_changed', switchToBp: true });
      } else if (scopeKey) {
        this.bpScopeKey = scopeKey;
      }
    } else {
      this.reserveDraftText = '';
      this.reserveError = '';
    }

    const userMsg = {
      id: `${this.instanceId}_msg_${++this.msgSeq}`,
      role: 'user',
      text,
      channelLabel: '',
      createdAt: Date.now(),
    };

    let targetSessionId = null;
    let targetUserMessageId = '';
    let historyForRequest = [];
    if (isBp) {
      this.bpMessages.push(userMsg);
      historyForRequest = [...this.bpMessages];
      this.bpBusy = true;
    } else {
      const active = this.getActiveReserveSession();
      targetSessionId = active.id;
      this.reserveStore = appendReserveMessage(this.reserveStore, targetSessionId, userMsg);
      this.#persistReserveStore();
      const updated = this.reserveStore.sessions.find((s) => s.id === targetSessionId);
      const appended = updated?.messages.find((m) => m.id === userMsg.id || m.id.startsWith(`${userMsg.id}::`));
      if (!appended) {
        this.reserveDraftText = text;
        this.reserveError = '该会话已被另一页删除，提问未发送。请确认当前会话后重试。';
        this.render();
        return null;
      }
      targetUserMessageId = appended.id;
      historyForRequest = [...updated.messages];
      this.reserveBusy = true;
    }

    const controller = new AbortController();
    if (isBp) this.bpAbortController = controller;
    else this.reserveAbortController = controller;
    this.render();

    try {
      const snapshot = this.getContextSnapshot?.(targetMode) ?? null;
      const apiState = this.getApiState?.() ?? {};
      const tacticalApiConfig = this.getTacticalApiConfig();
      const reply = await this.requestReply({
        messages: historyForRequest,
        contextSnapshot: snapshot,
        includeContext: this.includeContext,
        ...(typeof includeLoadoutProtocol === 'boolean' ? { includeLoadoutProtocol } : {}),
        channel: this.channel,
        apiChannels: apiState.apiChannels,
        enableChannelB: apiState.enableChannelB,
        tacticalApiConfig,
        signal: controller.signal,
      });
      const currentCtrl = isBp ? this.bpAbortController : this.reserveAbortController;
      if (currentCtrl !== controller || controller.signal.aborted) return null;
      let replyText = reply.text;
      let loadoutProposal = null;
      if (isBp && this.includeContext && snapshot?.loadoutActionTarget) {
        const hasPreParsedProposal = Boolean(reply.loadoutProposal || reply.loadoutProposalError);
        const parsed = hasPreParsedProposal
          ? {
              found: true,
              patch: reply.loadoutProposal || null,
              error: reply.loadoutProposalError || '',
              cleanText: reply.text,
            }
          : parseStructuredLoadoutReply(reply.text);
        if (parsed.found) {
          replyText = parsed.cleanText || '已生成当前选手的配装建议，请核对后应用。';
          const target = structuredClone(snapshot.loadoutActionTarget);
          loadoutProposal = {
            target,
            patch: parsed.patch,
            previewLines: parsed.patch
              ? summarizeLoadoutProposalChanges(target.runeConfig, parsed.patch, snapshot.loadoutActionSchema)
              : [],
            error: parsed.error || (!target.editable ? `当前不可应用：${target.reason || '当前不在可整备阶段'}` : ''),
            applied: false,
            applying: false,
            result: '',
          };
        }
      }
      const assistantMsg = {
        id: `${this.instanceId}_msg_${++this.msgSeq}`,
        role: 'assistant',
        text: replyText,
        channelLabel: reply.channelLabel || reply.channel || '',
        createdAt: Date.now(),
        ...(loadoutProposal ? { loadoutProposal } : {}),
      };
      if (isBp) {
        this.bpMessages.push(assistantMsg);
      } else {
        // 置顶/改名可能已在配额恢复后补写提问。先按最新基线合并，再判断原问题是否仍在。
        const merged = this.#mergedReserveStore();
        const target = merged.sessions.find((s) => s.id === targetSessionId);
        if (!target?.messages.some((m) => m.id === targetUserMessageId)) {
          this.#persistReserveStore(merged);
          this.reserveError = '该会话已被另一页删除或清空，本次迟到回复未写入。';
          return null;
        }
        this.#persistReserveStore(appendReserveMessage(merged, targetSessionId, assistantMsg));
      }
      return assistantMsg;
    } catch (err) {
      if (controller.signal.aborted || err?.name === 'AbortError') {
        if (isBp) this.bpError = '已停止生成。';
        else this.reserveError = '已停止生成。';
        return null;
      }
      const msg = err?.message || '战术板请求失败，请检查网络或切换至本地离线简评。';
      if (isBp) this.bpError = msg;
      else this.reserveError = msg;
      return null;
    } finally {
      if (isBp && this.bpAbortController === controller) {
        this.bpAbortController = null;
        this.bpBusy = false;
        this.render();
      } else if (!isBp && this.reserveAbortController === controller) {
        this.reserveAbortController = null;
        this.reserveBusy = false;
        this.render();
      }
    }
  }

  async applyLoadoutProposal(messageId) {
    const message = this.bpMessages.find((item) => item.id === messageId);
    const proposal = message?.loadoutProposal;
    if (!message || !proposal || proposal.applied || proposal.applying || proposal.error || !proposal.patch) return false;
    if (typeof this.applyLoadoutSuggestion !== 'function') {
      proposal.error = '当前环境不支持应用配装建议。';
      this.render();
      return false;
    }
    const current = this.getContextSnapshot?.('bp') ?? null;
    if (!canApplyLoadoutProposal(proposal, current?.loadoutActionTarget)) {
      proposal.error = '当前选择的选手、符文配置或整备阶段已变化，请重新让 AI 生成建议。';
      this.render();
      return false;
    }
    proposal.applying = true;
    proposal.error = '';
    this.render();
    try {
      const result = await this.applyLoadoutSuggestion({
        target: structuredClone(proposal.target),
        patch: structuredClone(proposal.patch),
      });
      if (!result?.ok) throw new Error(result?.error || '应用配装建议失败。');
      proposal.applied = true;
      proposal.result = result.summary || '已应用到当前选手';
    } catch (err) {
      proposal.error = err?.message || '应用配装建议失败。';
    } finally {
      proposal.applying = false;
      this.render();
    }
    return proposal.applied;
  }

  #startDrag(event) {
    if (event.button !== undefined && event.button !== 0) return;
    const target = event.target;
    if (target?.closest?.('button, select, input, textarea')) return;
    const startPos = { ...this.panelPos };
    const el = this.rootEl?.querySelector?.('[data-tb-window]');
    const rect = el?.getBoundingClientRect?.();
    const boxWidth = rect?.width || this.panelSize.width;
    const boxHeight = rect?.height || this.panelSize.height;
    if (rect?.width && rect?.height) {
      this.panelSize = { width: Math.round(rect.width), height: Math.round(rect.height) };
    }
    this._dragState = {
      startX: Number(event.clientX) || 0,
      startY: Number(event.clientY) || 0,
      originX: startPos.x,
      originY: startPos.y,
      boxWidth,
      boxHeight,
      moved: false,
      el,
    };
    const dragHost = globalThis.window || globalThis.document;
    dragHost?.addEventListener?.('pointermove', this._onPointerMove);
    dragHost?.addEventListener?.('pointerup', this._onPointerUp);
    dragHost?.addEventListener?.('pointercancel', this._onPointerUp);
    dragHost?.addEventListener?.('mousemove', this._onPointerMove);
    dragHost?.addEventListener?.('mouseup', this._onPointerUp);
  }

  #handlePointerMove(event) {
    const drag = this._dragState;
    if (!drag) return;
    const dx = (Number(event.clientX) || 0) - drag.startX;
    const dy = (Number(event.clientY) || 0) - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    drag.moved = true;
    drag.el?.classList?.add?.('is-dragging');
    const vp = getViewportSize();
    const next = clampFloatingPosition(
      drag.originX + dx,
      drag.originY + dy,
      drag.boxWidth,
      drag.boxHeight,
      vp.width,
      vp.height,
    );
    this.panelPos = next;
    if (drag.el?.style) {
      drag.el.style.left = `${next.x}px`;
      drag.el.style.top = `${next.y}px`;
    }
  }

  #detachDragListeners() {
    const dragHost = globalThis.window || globalThis.document;
    dragHost?.removeEventListener?.('pointermove', this._onPointerMove);
    dragHost?.removeEventListener?.('pointerup', this._onPointerUp);
    dragHost?.removeEventListener?.('pointercancel', this._onPointerUp);
    dragHost?.removeEventListener?.('mousemove', this._onPointerMove);
    dragHost?.removeEventListener?.('mouseup', this._onPointerUp);
  }

  #handlePointerUp() {
    const drag = this._dragState;
    if (!drag) return;
    this._dragState = null;
    drag.el?.classList?.remove?.('is-dragging');
    this.#detachDragListeners();
  }

  #renderApiPanel(tbApi) {
    if (!this.apiPanelOpen) return '';
    const hasKey = typeof tbApi.apiKey === 'string' && tbApi.apiKey.trim().length > 0;
    const keyStatusHtml = hasKey
      ? `<div class="mc-tb-api-key-status">
          <span>✓ 当前会话已设置密钥（仅内存保存，不落盘）</span>
          <button type="button" class="mc-tb-mini-btn is-danger" data-tb-api-clear-key>清空密钥</button>
        </div>`
      : '';
    const modelSelectHtml = this.fetchedModels.length
      ? `<select class="mc-tb-select mc-tb-api-model-select" data-tb-api-model-select aria-label="从拉取结果选择模型">
          <option value="">选择已拉取模型（${this.fetchedModels.length}）…</option>
          ${this.fetchedModels.map((m) => `<option value="${esc(m)}" ${tbApi.model === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}
        </select>`
      : '';
    const modelErrHtml = this.modelsError
      ? `<div class="mc-tb-api-hint is-err">${esc(this.modelsError)}</div>`
      : '';

    return `<section class="mc-tb-api-panel" data-tb-api-panel aria-label="战术板独立 API 设置">
      <div class="mc-tb-api-row">
        <label class="mc-tb-api-label">独立 API 地址</label>
        <input type="url" class="mc-tb-api-input" data-tb-api-baseurl value="${esc(tbApi.baseUrl || '')}" placeholder="https://api.openai.com/v1" autocomplete="off" />
      </div>
      <div class="mc-tb-api-row">
        <label class="mc-tb-api-label">API Key（仅内存）</label>
        <input type="password" class="mc-tb-api-input" data-tb-api-key autocomplete="off" placeholder="${hasKey ? '已设置密钥，输入新密钥可覆盖' : '输入 API Key（仅存内存，不落盘）'}" />
        ${keyStatusHtml}
      </div>
      <div class="mc-tb-api-row">
        <label class="mc-tb-api-label">模型名称</label>
        <div class="mc-tb-api-model-row">
          <input type="text" class="mc-tb-api-input" data-tb-api-model value="${esc(tbApi.model || '')}" placeholder="如 gpt-4o-mini / deepseek-reasoner" autocomplete="off" />
          <button type="button" class="mc-tb-mini-btn" data-tb-api-fetch-models ${this.modelsLoading ? 'disabled' : ''}>${this.modelsLoading ? '拉取中…' : '🔎 拉取模型'}</button>
        </div>
        ${modelSelectHtml}
        ${modelErrHtml}
      </div>
      <div class="mc-tb-api-row mc-tb-api-row-inline">
        <label class="mc-tb-api-label">温度 (0~1.5)</label>
        <input type="number" class="mc-tb-api-input mc-tb-api-temp" data-tb-api-temp min="0" max="1.5" step="0.1" value="${esc(String(tbApi.temperature ?? 0.5))}" />
      </div>
      <div class="mc-tb-api-row">
        <label class="mc-tb-api-label">战术板专属附加指令（可选）</label>
        <textarea class="mc-tb-api-textarea" data-tb-api-extra rows="2" placeholder="例如：优先用要点列出前两轮 Ban/Pick 与团战开团条件…">${esc(tbApi.systemPromptExtra || '')}</textarea>
      </div>
    </section>`;
  }

  #renderReserveSessionBar() {
    if (this.mode !== 'reserve') return '';
    const sessions = this.reserveStore?.sessions || [];
    const active = this.getActiveReserveSession();
    const drawerHtml = this.sessionDrawerOpen
      ? `<div class="mc-tb-session-drawer" data-tb-session-drawer>
          <div class="mc-tb-session-drawer-head">
            <span>共 ${sessions.length} 组战术储备（自动保存）</span>
            <button type="button" class="mc-tb-mini-btn is-danger" data-tb-session-clear-all>${this.confirmClearAll ? '确认清空全部？' : '🗑️ 清空全部'}</button>
          </div>
          <div class="mc-tb-session-list">
            ${sessions.map((s) => {
              const isActive = s.id === active.id;
              if (this.renamingSessionId === s.id) {
                return `<div class="mc-tb-session-item is-renaming ${isActive ? 'is-active' : ''}" data-tb-session-row="${esc(s.id)}">
                  <input type="text" class="mc-tb-rename-input" data-tb-rename-input="${esc(s.id)}" value="${esc(this.renameDraft)}" maxlength="40" aria-label="重命名会话" />
                  <div class="mc-tb-session-item-actions">
                    <button type="button" class="mc-tb-mini-btn" data-tb-rename-save="${esc(s.id)}">保存</button>
                    <button type="button" class="mc-tb-mini-btn" data-tb-rename-cancel>取消</button>
                  </div>
                </div>`;
              }
              return `<div class="mc-tb-session-item ${isActive ? 'is-active' : ''}" data-tb-session-row="${esc(s.id)}">
                <button type="button" class="mc-tb-session-item-main" data-tb-session-switch="${esc(s.id)}" title="${esc(s.title)}">
                  <span class="mc-tb-session-item-title">${s.pinned ? '📌 ' : ''}${esc(s.title)}</span>
                  <span class="mc-tb-session-item-meta">${s.messages.length} 条 · ${esc(formatShortTime(s.updatedAt))}</span>
                </button>
                <div class="mc-tb-session-item-actions">
                  <button type="button" class="mc-tb-mini-btn" data-tb-session-rename="${esc(s.id)}" title="重命名">✏️</button>
                  <button type="button" class="mc-tb-mini-btn ${s.pinned ? 'is-active' : ''}" data-tb-session-pin="${esc(s.id)}" title="${s.pinned ? '取消置顶' : '置顶'}">📌</button>
                  <button type="button" class="mc-tb-mini-btn is-danger" data-tb-session-delete="${esc(s.id)}" title="删除此会话">🗑️</button>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>`
      : '';

    return `<div class="mc-tb-session-bar">
      <select class="mc-tb-select mc-tb-session-select" data-tb-session-select aria-label="快速切换战术储备会话">
        ${sessions.map((s) => `<option value="${esc(s.id)}" ${s.id === active.id ? 'selected' : ''}>${s.pinned ? '📌 ' : ''}${esc(s.title)} (${s.messages.length})</option>`).join('')}
      </select>
      <button type="button" class="mc-tb-mini-btn" data-tb-session-new title="新建战术储备会话">＋ 新建</button>
      <button type="button" class="mc-tb-mini-btn ${this.sessionDrawerOpen ? 'is-active' : ''}" data-tb-session-drawer-toggle title="管理全部战术储备会话">🗂️ 管理 (${sessions.length})</button>
    </div>${drawerHtml}`;
  }

  #renderLoadoutProposalCard(message, snapshot, isBpMode) {
    const proposal = message?.loadoutProposal;
    if (!proposal?.target) return '';
    const target = proposal.target;
    const targetLine = `${target.side === 'BLUE' ? '蓝方' : '红方'} · ${target.roleCn || target.role} ${target.ign}${target.champName ? ` · ${target.champName}` : ''}`;
    const current = isBpMode ? snapshot?.loadoutActionTarget : null;
    const identityMatches = Boolean(current && sameLoadoutTargetIdentity(target, current));
    const signatureMatches = identityMatches && target.runeSignature === current.runeSignature;
    let status = '';
    let action = '';
    if (proposal.applied) {
      status = `<div class="mc-tb-loadout-status is-success">✅ 已应用：${esc(proposal.result || '当前选手的符文已更新')}</div>`;
    } else if (proposal.error) {
      status = `<div class="mc-tb-loadout-status is-error">⚠️ ${esc(proposal.error)}</div>`;
    } else if (!identityMatches || !current?.editable) {
      status = `<div class="mc-tb-loadout-status is-muted">当前选手或整备阶段已变化，这条建议未应用。请重新让 AI 生成建议。</div>`;
    } else if (!signatureMatches) {
      status = `<div class="mc-tb-loadout-status is-muted">当前选手的符文配置已变化，这条建议未应用。请重新让 AI 生成建议。</div>`;
    } else if (proposal.applying) {
      action = '<button type="button" class="mc-tb-loadout-apply" disabled>⏳ 正在校验并应用…</button>';
    } else if (proposal.patch && typeof this.applyLoadoutSuggestion === 'function') {
      action = `<button type="button" class="mc-tb-loadout-apply" data-tb-apply-loadout="${esc(message.id)}">✨ 应用到当前选手</button>`;
    } else {
      status = '<div class="mc-tb-loadout-status is-error">⚠️ 当前环境不支持应用配装建议。</div>';
    }
    const previewLines = Array.isArray(proposal.previewLines) ? proposal.previewLines : [];
    const preview = previewLines.length
      ? `<div class="mc-tb-loadout-preview-title">改前 → 改后</div><ul class="mc-tb-loadout-preview">${previewLines.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>`
      : '';
    return `<div class="mc-tb-loadout-card ${proposal.applied ? 'is-applied' : ''}" data-tb-loadout-proposal="${esc(message.id)}">
      <div class="mc-tb-loadout-title">✨ AI 配装建议（仅当前选手）</div>
      <div class="mc-tb-loadout-target">目标：${esc(targetLine)}</div>
      <div class="mc-tb-loadout-scope">仅允许调整该选手的符文/天赋；不会修改召唤师技能、其他选手、敌方或棋盘。</div>
      ${preview}
      ${status}${action}
    </div>`;
  }

  render() {
    if (!this.rootEl) return;
    const prevWin = this.rootEl.querySelector?.('[data-tb-window]');
    const prevRect = prevWin?.getBoundingClientRect?.();
    if (prevRect && prevRect.width >= 260 && prevRect.height >= 260) {
      this.panelSize = { width: Math.round(prevRect.width), height: Math.round(prevRect.height) };
    }
    const prevList = this.rootEl.querySelector?.('[data-tb-messages]');
    const wasAtBottom = !prevList || (prevList.scrollHeight - prevList.scrollTop - prevList.clientHeight) < 36;
    this.#captureCurrentDraft();

    if (!this.pluginVisible || !this.isOpen) {
      this.rootEl.innerHTML = '';
      return;
    }

    const snapshot = this.getContextSnapshot?.(this.mode) ?? null;
    const tbApi = this.getTacticalApiConfig();
    const channelBEnabled = Boolean(this.getApiState?.()?.enableChannelB);
    const channelLabel = (channel) => (channel.id === 'OPENAI_B' && !channelBEnabled
      ? `${channel.label}（独立 B 已关闭 · 将复用 A）`
      : channel.label);
    const isBpMode = this.mode === 'bp';
    const currentMessages = this.messages;
    const currentBusy = this.busy;
    const currentError = this.error;
    const currentDraft = this.draftText;

    const modeBadge = (isBpMode && (snapshot?.mode === 'bp' || snapshot?.hasLiveBp))
      ? '<span class="mc-tb-mode-tag is-bp">BP 实时</span>'
      : isBpMode
        ? '<span class="mc-tb-mode-tag is-bp">战局 BP</span>'
        : '<span class="mc-tb-mode-tag is-hub">战术储备</span>';

    const quickPrompts = Array.isArray(snapshot?.quickPrompts) && snapshot.quickPrompts.length
      ? snapshot.quickPrompts
      : isBpMode
        ? ['分析当前 BP 阵容优劣', '给我下一手 Ban/Pick 建议', '中后期团战怎么打？', '结合当期版本机制与装备符文复盘']
        : ['梳理当前版本 S 级战术体系', '制定对阵当前强队的 BO5 战术储备', '对比四服版本差异与前瞻趋势', '围绕核心选手设计招牌体系'];

    const bpNoticeHtml = isBpMode && this.bpNotice
      ? `<div class="mc-tb-notice" data-tb-bp-notice role="status">${esc(this.bpNotice)}</div>`
      : '';

    const messagesHtml = currentMessages.length
      ? currentMessages.map((msg) => {
          const isUser = msg.role === 'user';
          const copyLabel = this.copiedMsgId === msg.id ? '✓ 已复制' : '📋 复制';
          return `<article class="mc-tb-msg ${isUser ? 'is-user' : 'is-assistant'}" data-tb-msg-id="${esc(msg.id)}">
            <div class="mc-tb-msg-meta">
              <span>${isUser ? '🎙️ 教练' : `🧠 战术板${msg.channelLabel ? ` · ${esc(msg.channelLabel)}` : ''}`}</span>
              <button type="button" class="mc-tb-mini-btn" data-tb-copy-msg="${esc(msg.id)}">${copyLabel}</button>
            </div>
            <div class="mc-tb-msg-body">${formatTacticalMessageHtml(msg.text)}</div>
            ${this.#renderLoadoutProposalCard(msg, snapshot, isBpMode)}
          </article>`;
        }).join('')
      : `<div class="mc-tb-empty">
          <p>${isBpMode ? '实时跟踪当前战局 BP 博弈与下一手建议；战局结束自动开启新对话。' : '多会话长期存储你的版本理解、BO5 战术储备与选手招牌体系。'}</p>
          <p><small>点击下方快捷提问芯片，或直接输入你的战术问题。</small></p>
        </div>`;

    const thinkingHtml = currentBusy
      ? `<div class="mc-tb-thinking" role="status">
          <span>⏳ 思考中…</span>
          <button type="button" class="mc-tb-mini-btn is-danger" data-tb-stop>⏹ 停止</button>
        </div>`
      : '';

    this.rootEl.innerHTML = `<section class="mc-tb-window" data-tb-window role="dialog" aria-label="悬浮战术板" style="left:${this.panelPos.x}px;top:${this.panelPos.y}px;width:${this.panelSize.width}px;height:${this.panelSize.height}px;">
      <header class="mc-tb-header" data-tb-drag-handle title="按住标题栏可自由拖动位置">
        <div class="mc-tb-title-wrap">
          <span class="mc-tb-title">📋 战术板</span>
          ${modeBadge}
        </div>
        <div class="mc-tb-header-actions">
          <button type="button" class="mc-tb-mini-btn mc-tb-api-toggle ${this.apiPanelOpen ? 'is-active' : ''}" data-tb-api-toggle title="展开/收起战术板独立 API 设置">⚙️ API</button>
          <button type="button" class="mc-tb-icon-btn" data-tb-minimize title="收起战术板" aria-label="收起战术板">—</button>
          <button type="button" class="mc-tb-icon-btn" data-tb-close title="关闭" aria-label="关闭战术板">✕</button>
        </div>
      </header>
      <div class="mc-tb-mode-tabs" role="tablist" aria-label="战术板模式切换">
        <button type="button" role="tab" class="mc-tb-mode-tab ${!isBpMode ? 'is-active' : ''}" data-tb-mode="reserve" aria-selected="${!isBpMode ? 'true' : 'false'}">📚 战术储备分析</button>
        <button type="button" role="tab" class="mc-tb-mode-tab ${isBpMode ? 'is-active' : ''}" data-tb-mode="bp" aria-selected="${isBpMode ? 'true' : 'false'}">⚔️ 战局 BP 分析</button>
      </div>
      <div class="mc-tb-toolbar">
        <select class="mc-tb-select" data-tb-channel aria-label="选择对话通道">
          ${TACTICAL_CHANNELS.map((ch) => `<option value="${esc(ch.id)}" ${this.channel === ch.id ? 'selected' : ''}>${esc(channelLabel(ch))}</option>`).join('')}
        </select>
        <label class="mc-tb-ctx-toggle" title="自动附带当前版本、阵容或 BP 实时上下文">
          <input type="checkbox" data-tb-include-context ${this.includeContext ? 'checked' : ''} />
          <span>📎 上下文</span>
        </label>
        <button type="button" class="mc-tb-mini-btn" data-tb-clear title="${isBpMode ? '清空当前战局 BP 对话' : '清空当前储备会话消息'}">🗑️ 清空</button>
      </div>
      ${this.#renderApiPanel(tbApi)}
      ${this.#renderReserveSessionBar()}
      ${this.includeContext && snapshot?.summaryText ? `<div class="mc-tb-context-bar" title="${esc(snapshot.summaryText)}">${esc(snapshot.summaryText)}</div>` : ''}
      <div class="mc-tb-quick-chips" role="group" aria-label="快捷战术提问">
        ${quickPrompts.map((prompt) => {
          const isLoadoutChip = Boolean(
            isBpMode
            && snapshot?.loadoutActionTarget?.editable
            && /帮我调整当前选手|优化当前选手|调整.*(?:符文|天赋)/.test(String(prompt || ''))
          );
          return `<button type="button" class="mc-tb-chip" data-tb-quick-prompt="${esc(prompt)}"${isLoadoutChip ? ' data-tb-loadout-prompt="true"' : ''} ${currentBusy ? 'disabled' : ''}>${esc(prompt)}</button>`;
        }).join('')}
      </div>
      <div class="mc-tb-messages" data-tb-messages>
        ${bpNoticeHtml}
        ${messagesHtml}
        ${thinkingHtml}
      </div>
      ${currentError ? `<div class="mc-tb-error" role="alert">${esc(currentError)}</div>` : ''}
      ${!isBpMode && this.reserveStorageWarning ? `<div class="mc-tb-error" data-tb-storage-warning role="alert">${esc(this.reserveStorageWarning)}</div>` : ''}
      <div class="mc-tb-composer">
        <textarea class="mc-tb-input" data-tb-input rows="2" placeholder="${isBpMode ? '输入当前战局 BP 问题…（Enter 发送）' : '输入战术储备分析问题…（Enter 发送）'}" ${currentBusy ? 'disabled' : ''}>${esc(currentDraft)}</textarea>
        ${currentBusy
          ? '<button type="button" class="mc-tb-send-btn is-danger" data-tb-stop-composer>⏹ 停止</button>'
          : '<button type="button" class="mc-tb-send-btn" data-tb-send>发送</button>'}
      </div>
    </section>`;

    this.#bindEvents();
    const list = this.rootEl.querySelector?.('[data-tb-messages]');
    if (list && wasAtBottom) list.scrollTop = list.scrollHeight;
  }

  #bindEvents() {
    if (!this.rootEl || !this.pluginVisible || !this.isOpen) return;

    const dragHandle = this.rootEl.querySelector?.('[data-tb-drag-handle]');
    dragHandle?.addEventListener('pointerdown', (e) => this.#startDrag(e));

    this.rootEl.querySelector?.('[data-tb-minimize]')?.addEventListener('click', () => this.closePanel());
    this.rootEl.querySelector?.('[data-tb-close]')?.addEventListener('click', () => this.closePanel());
    this.rootEl.querySelector?.('[data-tb-clear]')?.addEventListener('click', () => this.clearMessages());
    this.rootEl.querySelector?.('[data-tb-stop]')?.addEventListener('click', () => this.abortRequest(this.mode));
    this.rootEl.querySelector?.('[data-tb-stop-composer]')?.addEventListener('click', () => this.abortRequest(this.mode));

    // 双模式切换
    this.rootEl.querySelectorAll?.('[data-tb-mode]')?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset?.tbMode || btn.getAttribute?.('data-tb-mode') || 'reserve';
        this.setMode(next);
      });
    });

    // 独立 API 面板开关与表单绑定
    this.rootEl.querySelector?.('[data-tb-api-toggle]')?.addEventListener('click', () => {
      this.apiPanelOpen = !this.apiPanelOpen;
      this.render();
    });

    this.rootEl.querySelector?.('[data-tb-api-baseurl]')?.addEventListener('change', (e) => {
      this.updateTacticalApi({ baseUrl: e.target.value });
    });

    const apiKeyInput = this.rootEl.querySelector?.('[data-tb-api-key]');
    if (apiKeyInput) {
      apiKeyInput.addEventListener('input', (e) => {
        if (typeof e.target.value === 'string' && e.target.value.trim()) {
          this.updateTacticalApi({ apiKey: e.target.value.trim() });
        }
      });
      apiKeyInput.addEventListener('change', (e) => {
        const val = String(e.target.value || '').trim();
        if (val) {
          this.updateTacticalApi({ apiKey: val });
          e.target.value = '';
          this.render();
        }
      });
    }

    this.rootEl.querySelector?.('[data-tb-api-clear-key]')?.addEventListener('click', () => {
      this.updateTacticalApi({ apiKey: '' });
      this.render();
    });

    this.rootEl.querySelector?.('[data-tb-api-model]')?.addEventListener('change', (e) => {
      this.updateTacticalApi({ model: e.target.value });
    });

    this.rootEl.querySelector?.('[data-tb-api-fetch-models]')?.addEventListener('click', () => {
      this.fetchAvailableModels();
    });

    this.rootEl.querySelector?.('[data-tb-api-model-select]')?.addEventListener('change', (e) => {
      const val = String(e.target.value || '').trim();
      if (!val) return;
      this.updateTacticalApi({ model: val });
      this.render();
    });

    this.rootEl.querySelector?.('[data-tb-api-temp]')?.addEventListener('change', (e) => {
      this.updateTacticalApi({ temperature: e.target.value });
    });

    this.rootEl.querySelector?.('[data-tb-api-extra]')?.addEventListener('change', (e) => {
      this.updateTacticalApi({ systemPromptExtra: e.target.value });
    });

    // 通道与上下文开关
    this.rootEl.querySelector?.('[data-tb-channel]')?.addEventListener('change', (e) => {
      this.updateTacticalApi({ channel: e.target.value });
    });
    this.rootEl.querySelector?.('[data-tb-include-context]')?.addEventListener('change', (e) => {
      this.includeContext = Boolean(e.target.checked);
      this.render();
    });

    // 储备模式：高频切换栏与管理抽屉
    this.rootEl.querySelector?.('[data-tb-session-select]')?.addEventListener('change', (e) => {
      this.selectReserveSession(e.target.value);
    });
    this.rootEl.querySelector?.('[data-tb-session-new]')?.addEventListener('click', () => {
      this.createNewReserveSession();
    });
    this.rootEl.querySelector?.('[data-tb-session-drawer-toggle]')?.addEventListener('click', () => {
      this.sessionDrawerOpen = !this.sessionDrawerOpen;
      this.confirmClearAll = false;
      this.renamingSessionId = null;
      this.render();
    });
    this.rootEl.querySelector?.('[data-tb-session-clear-all]')?.addEventListener('click', () => {
      if (!this.confirmClearAll) {
        this.confirmClearAll = true;
        this.render();
        return;
      }
      this.clearAllReserveSessions();
    });

    this.rootEl.querySelectorAll?.('[data-tb-session-switch]')?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset?.tbSessionSwitch || btn.getAttribute?.('data-tb-session-switch') || '';
        if (id) this.selectReserveSession(id);
      });
    });
    this.rootEl.querySelectorAll?.('[data-tb-session-rename]')?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset?.tbSessionRename || btn.getAttribute?.('data-tb-session-rename') || '';
        if (id) this.startRenameReserveSession(id);
      });
    });
    this.rootEl.querySelectorAll?.('[data-tb-rename-input]')?.forEach((inp) => {
      const id = inp.dataset?.tbRenameInput || inp.getAttribute?.('data-tb-rename-input') || '';
      inp.addEventListener('input', (e) => { this.renameDraft = e.target.value; });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.commitRenameReserveSession(id, inp.value);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this.cancelRenameReserveSession();
        }
      });
    });
    this.rootEl.querySelectorAll?.('[data-tb-rename-save]')?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset?.tbRenameSave || btn.getAttribute?.('data-tb-rename-save') || '';
        const inp = this.rootEl.querySelector?.(`[data-tb-rename-input="${id}"]`);
        this.commitRenameReserveSession(id, inp ? inp.value : this.renameDraft);
      });
    });
    this.rootEl.querySelector?.('[data-tb-rename-cancel]')?.addEventListener('click', () => {
      this.cancelRenameReserveSession();
    });
    this.rootEl.querySelectorAll?.('[data-tb-session-pin]')?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset?.tbSessionPin || btn.getAttribute?.('data-tb-session-pin') || '';
        if (id) this.togglePinSession(id);
      });
    });
    this.rootEl.querySelectorAll?.('[data-tb-session-delete]')?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset?.tbSessionDelete || btn.getAttribute?.('data-tb-session-delete') || '';
        if (id) this.deleteSession(id);
      });
    });

    // 快捷提问芯片与复制
    this.rootEl.querySelectorAll?.('[data-tb-quick-prompt]')?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const prompt = btn.dataset?.tbQuickPrompt || btn.getAttribute?.('data-tb-quick-prompt') || '';
        const forceLoadout = (btn.dataset?.tbLoadoutPrompt || btn.getAttribute?.('data-tb-loadout-prompt')) === 'true';
        if (prompt) this.sendMessage(prompt, forceLoadout ? { includeLoadoutProtocol: true } : {});
      });
    });

    this.rootEl.querySelectorAll?.('[data-tb-apply-loadout]')?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset?.tbApplyLoadout || btn.getAttribute?.('data-tb-apply-loadout') || '';
        if (id) this.applyLoadoutProposal(id);
      });
    });

    this.rootEl.querySelectorAll?.('[data-tb-copy-msg]')?.forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset?.tbCopyMsg || btn.getAttribute?.('data-tb-copy-msg') || '';
        const found = this.messages.find((m) => m.id === id);
        if (!found) return;
        const ok = await copyText(found.text);
        if (ok) {
          this.copiedMsgId = id;
          this.render();
        }
      });
    });

    // 输入框与发送
    const input = this.rootEl.querySelector?.('[data-tb-input]');
    if (input) {
      input.addEventListener('compositionstart', () => { this.composing = true; });
      input.addEventListener('compositionend', () => { this.composing = false; });
      input.addEventListener('input', (e) => { this.draftText = e.target.value; });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          if (e.isComposing || this.composing || e.keyCode === 229) return;
          e.preventDefault();
          this.sendMessage(input.value);
        }
      });
    }

    this.rootEl.querySelector?.('[data-tb-send]')?.addEventListener('click', () => {
      const value = this.rootEl.querySelector?.('[data-tb-input]')?.value ?? this.draftText;
      this.sendMessage(value);
    });
  }

  unmount() {
    this.abortRequest('all');
    this.#detachDragListeners();
    this._dragState = null;
    if (this.mounted) {
      const doc = globalThis.document;
      doc?.removeEventListener?.('fullscreenchange', this._onFullscreenChange);
      doc?.removeEventListener?.('webkitfullscreenchange', this._onFullscreenChange);
      globalThis.window?.removeEventListener?.('resize', this._onWindowResize);
      this.mounted = false;
    }
    this.rootEl?.remove?.();
    this.rootEl = null;
  }
}
