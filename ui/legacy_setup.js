import { ROLES, ROLE_LABELS_CN } from '../engine/bp_board_state.js';
import { fetchOnlineModels } from '../engine/opponent_ai_client.js';
import { isPresetAvailable } from '../engine/worldbook_presets.js';
import { detachPreset, escapeHtml } from './client_util.js';
const deepClone = (value) => structuredClone(value);
const OTHER_SIDE = { BLUE: 'RED', RED: 'BLUE' };

/**
 * 旧版 SETUP 弹窗的一键换边：保持“我方执子队伍/视角队伍”不随红蓝席位交换而改变。
 * 当前主界面已不显示旧版 SETUP，但 LoLClientBPApp 兼容实例仍可能调用。
 */
export function swapLegacySetupSides(draft) {
  if (!draft || typeof draft !== 'object') return draft;
  [draft.blueTeam, draft.redTeam] = [draft.redTeam, draft.blueTeam];
  if (OTHER_SIDE[draft.userSide]) draft.userSide = OTHER_SIDE[draft.userSide];
  if (draft.controllers && typeof draft.controllers === 'object') {
    [draft.controllers.BLUE, draft.controllers.RED] = [draft.controllers.RED, draft.controllers.BLUE];
  }
  if (draft.povConfig?.enabled && OTHER_SIDE[draft.povConfig.side]) {
    draft.povConfig.side = OTHER_SIDE[draft.povConfig.side];
  }
  return draft;
}

export function renderLegacySetup() {
    // SETUP 摆盘与线上 API 设置弹窗
    const draft = this.setupDraft;
    const stage = this.setupStage(draft.stageId);
    const presetOptions = this.renderPresetOptions(stage, draft.showCrossEraPresets);
    const presetWarnings = this.setupPresetWarnings(stage, draft, draft.showCrossEraPresets);
    const renderTeamEditor = (sideKey, label, warning) => {
      const team = draft[sideKey];
      return `
        <div class="mc-field-box">
          <label for="mc-preset-${sideKey}">${label}</label>
          <select id="mc-preset-${sideKey}" class="mc-select" data-preset-target="${sideKey}">
            ${presetOptions}
          </select>
          <small role="status" style="color:var(--mc-gold-main);" data-preset-warning="${sideKey}" ${warning ? '' : 'hidden'}>${escapeHtml(warning)}</small>
          <div class="mc-grid-2">
            <input class="mc-input" data-team-field="${sideKey}.team_tag" value="${escapeHtml(team.team_tag)}" placeholder="简称 如 RNG" />
            <input class="mc-input" data-team-field="${sideKey}.coach_name" value="${escapeHtml(team.coach_name)}" placeholder="主教练 如 风哥 Firefox" />
          </div>
          <input class="mc-input" data-team-field="${sideKey}.team_name" value="${escapeHtml(team.team_name)}" placeholder="完整队名" />
          ${ROLES.map((r) => {
            const p = team.players[r];
            return `
              <div class="mc-roster-mini-row">
                <span>${ROLE_LABELS_CN[r]}</span>
                <input class="mc-input" data-player-field="${sideKey}.${r}.ign" value="${escapeHtml(p.ign)}" placeholder="选手ID" />
                <input class="mc-input" type="number" min="60" max="99" data-player-field="${sideKey}.${r}.ovr" value="${Number(p.ovr)}" title="综合评分 OVR" />
                <input class="mc-input" data-player-field="${sideKey}.${r}.signatures" value="${escapeHtml((p.signatures || []).join(','))}" placeholder="招牌英文ID逗号分隔 如 Galio,Ryze" />
              </div>
            `;
          }).join('')}
          <label>世界书词条（教练 BP 执教风格 & 选手英雄池特征 —— AI 对手直接阅读）</label>
          <textarea class="mc-textarea" data-team-field="${sideKey}.worldbook_entry">${escapeHtml(team.worldbook_entry)}</textarea>
        </div>
      `;
    };

    return `
      <div class="mc-submodal">
        <div class="mc-submodal-card" role="dialog" aria-modal="true" aria-labelledby="mc-modal-setup-title">
          <div class="mc-submodal-head">
            <span id="mc-modal-setup-title">⚙️ 赛前摆盘：时间轴阶段 · 双方战队词条 · 线上大模型对手 API</span>
            <button class="mc-tool-btn" data-close-modal="1">✕ 取消</button>
          </div>
          <div class="mc-submodal-body">
            <!-- 1. 时间线与执子阵营 -->
            <div class="mc-grid-2">
              <div class="mc-field-box">
                <label for="mc-cfg-stage">1. 选择时间线赛事阶段（决定 6Ban/10Ban、出场英雄锁与版本 T 表）</label>
                <select id="mc-cfg-stage" class="mc-select">
                  ${this.timelineStages
                    .map(
                      (s) =>
                        `<option value="${s.id}" ${stage.id === s.id ? 'selected' : ''}>
                          [${s.season} · Patch ${s.patch} · ${s.draft_rule === '6ban' ? '6Ban' : '10Ban'}] ${escapeHtml(s.stage_name)}
                        </option>`
                    )
                    .join('')}
                </select>
              </div>

              <div class="mc-field-box">
                <label>2. 我方执子阵营 & 酒馆卡主角所在位置</label>
                <div class="mc-grid-2">
                  <select id="mc-cfg-side" class="mc-select">
                    <option value="BLUE" ${draft.userSide === 'BLUE' ? 'selected' : ''}>我执蓝色方（先Ban先抢）</option>
                    <option value="RED" ${draft.userSide === 'RED' ? 'selected' : ''}>我执红色方（留R5 Counter）</option>
                  </select>
                  <select id="mc-cfg-pov" class="mc-select">
                    ${ROLES.map(
                      (r) => `<option value="${r}" ${draft.povRole === r ? 'selected' : ''}>主角位置：${ROLE_LABELS_CN[r]}</option>`
                    ).join('')}
                  </select>
                </div>
                <button class="mc-tool-btn" id="mc-swap-sides-btn" style="align-self:flex-start;">⇄ 一键互换红蓝双方战队</button>
              </div>
            </div>

            <!-- 2. 线上大模型对手 API 设置 -->
            <div class="mc-field-box">
              <label>3. 对手棋手 AI 驱动模式（专职扮演敌方主教练下棋）</label>
              <div class="mc-grid-2">
                <select id="mc-api-mode" class="mc-select">
                  <option value="openai_compat" ${draft.api.mode === 'openai_compat' ? 'selected' : ''}>🌐 独立线上大模型 API（推荐：OpenAI / DeepSeek / Gemini 等兼容接口）</option>
                  <option value="sillytavern" ${draft.api.mode === 'sillytavern' ? 'selected' : ''}>🍺 复用酒馆当前已连接的线上 API (SillyTavern generateRaw)</option>
                  <option value="local_smart" ${draft.api.mode === 'local_smart' ? 'selected' : ''}>⚡ 本地高策略模拟棋手（免填 Key 快速离线试玩）</option>
                  ${this.sessionOpponentAvailable ? `<option value="session_bridge" ${draft.api.mode === 'session_bridge' ? 'selected' : ''}>🐉 大肥龙对手（本机回合桥，无需 API Key）</option>` : ''}
                </select>
                <div style="display:flex;gap:6px;">
                  <input id="mc-api-url" class="mc-input" placeholder="API Base URL 如 https://api.deepseek.com/v1" value="${escapeHtml(draft.api.baseUrl)}" />
                </div>
              </div>
              <div class="mc-grid-2">
                <input id="mc-api-key" class="mc-input" type="password" placeholder="填写线上 API Key（仅本次页面有效，刷新后清除）" value="${escapeHtml(draft.api.apiKey)}" />
                <div style="display:flex;gap:6px;">
                  <input id="mc-api-model" class="mc-input" list="mc-model-datalist" placeholder="模型名称 如 deepseek-chat / gemini-2.5-flash" value="${escapeHtml(draft.api.model)}" />
                  <datalist id="mc-model-datalist">
                    ${this.fetchedModels.map((m) => `<option value="${escapeHtml(m)}"></option>`).join('')}
                  </datalist>
                  <button class="mc-tool-btn" id="mc-fetch-models-btn" style="white-space:nowrap;" ${draft.api.mode !== 'openai_compat' || this.modelRequest ? 'disabled' : ''}>拉取模型</button>
                </div>
              </div>
            </div>

            <!-- 3. 蓝红双方战队与世界书词条编辑 -->
            <div class="mc-field-box">
              <label>
                <input type="checkbox" id="mc-cfg-cross-era" ${draft.showCrossEraPresets ? 'checked' : ''} />
                显示全部跨时代战队
              </label>
              <small>默认按当前赛季与赛段筛选、按赛区分组。预设是代表阵容，不等同于正式参赛名单。</small>
            </div>
            <div class="mc-grid-2">
              ${renderTeamEditor('blueTeam', '🟦 蓝色方战队 & 教练选手词条', presetWarnings[0])}
              ${renderTeamEditor('redTeam', '🟥 红色方战队 & 教练选手词条', presetWarnings[1])}
            </div>
          </div>

          <div class="mc-submodal-foot">
            <button class="mc-tool-btn" data-close-modal="1">取消</button>
            <button class="mc-lock-btn is-gold-cta" id="mc-save-and-start" ${!draft.showCrossEraPresets && presetWarnings.some(Boolean) ? 'disabled' : ''}>💾 保存配置并开启新 BP 棋局</button>
          </div>
        </div>
      </div>
    `;
}

export function bindLegacySetup(root) {
    // SETUP 弹窗事件：编辑草稿，只有保存才影响正在进行的棋局。
    if (this.activeModal === 'SETUP') {
      const draft = this.setupDraft;
      const stageInput = root.querySelector('#mc-cfg-stage');
      const crossEraInput = root.querySelector('#mc-cfg-cross-era');
      const saveButton = root.querySelector('#mc-save-and-start');
      const syncFormDraft = () => {
        draft.stageId = stageInput.value;
        draft.showCrossEraPresets = crossEraInput.checked;
        draft.userSide = root.querySelector('#mc-cfg-side').value;
        draft.povRole = root.querySelector('#mc-cfg-pov').value;
        draft.api.mode = root.querySelector('#mc-api-mode').value;
        draft.api.baseUrl = root.querySelector('#mc-api-url').value.trim();
        draft.api.apiKey = root.querySelector('#mc-api-key').value.trim();
        draft.api.model = root.querySelector('#mc-api-model').value.trim();

        root.querySelectorAll('[data-team-field]').forEach((el) => {
          const [sideKey, field] = el.dataset.teamField.split('.');
          draft[sideKey][field] = el.value;
        });
        root.querySelectorAll('[data-player-field]').forEach((el) => {
          const [sideKey, role, field] = el.dataset.playerField.split('.');
          if (field === 'ovr') {
            draft[sideKey].players[role].ovr = Number(el.value) || 85;
          } else if (field === 'signatures') {
            draft[sideKey].players[role].signatures = el.value.split(/[,，/\s]+/).filter(Boolean);
          } else {
            draft[sideKey].players[role][field] = el.value;
          }
        });
      };

      const refreshWarnings = () => {
        const warnings = this.setupPresetWarnings(this.setupStage(draft.stageId), draft, draft.showCrossEraPresets);
        root.querySelectorAll('[data-preset-warning]').forEach((el, index) => {
          el.textContent = warnings[index];
          el.hidden = !warnings[index];
        });
        saveButton.disabled = !draft.showCrossEraPresets && warnings.some(Boolean);
      };
      const refreshPresetFilters = () => {
        syncFormDraft();
        const options = this.renderPresetOptions(this.setupStage(draft.stageId), draft.showCrossEraPresets);
        root.querySelectorAll('[data-preset-target]').forEach((select) => { select.innerHTML = options; });
        refreshWarnings();
      };
      root.querySelector('.mc-submodal-body').addEventListener('input', (event) => {
        syncFormDraft();
        const field = event.target.dataset.teamField || event.target.dataset.playerField;
        if (field) { detachPreset(draft[field.split('.')[0]]); refreshWarnings(); }
      });
      stageInput.addEventListener('change', refreshPresetFilters);
      crossEraInput.addEventListener('change', refreshPresetFilters);

      root.querySelectorAll('[data-preset-target]').forEach((sel) => {
        sel.addEventListener('change', () => {
          syncFormDraft();
          const chosen = this.worldbookPresets.find((p) => p.preset_id === sel.value);
          if (chosen && (draft.showCrossEraPresets || isPresetAvailable(chosen, this.setupStage(draft.stageId)))) {
            draft[sel.dataset.presetTarget] = deepClone(chosen);
            this.render();
          }
        });
      });

      root.querySelector('#mc-swap-sides-btn')?.addEventListener('click', () => {
        syncFormDraft();
        swapLegacySetupSides(draft);
        this.render();
      });

      const modelButton = root.querySelector('#mc-fetch-models-btn');
      root.querySelector('#mc-api-mode')?.addEventListener('change', (e) => {
        this.abortModelRequest();
        if (modelButton) {
          modelButton.disabled = e.target.value !== 'openai_compat';
          modelButton.textContent = '拉取模型';
        }
      });
      modelButton?.addEventListener('click', async (e) => {
        syncFormDraft();
        if (draft.api.mode !== 'openai_compat') return;
        this.abortModelRequest();
        const request = new AbortController();
        this.modelRequest = request;
        const btn = e.currentTarget;
        const api = { ...draft.api };
        btn.disabled = true;
        btn.textContent = '拉取中...';
        try {
          const models = await fetchOnlineModels(api, { signal: request.signal });
          if (request.signal.aborted || this.setupDraft !== draft || !['mode', 'baseUrl', 'apiKey'].every((key) => draft.api[key] === api[key])) return;
          this.fetchedModels = models;
          if (models.length > 0 && !draft.api.model) {
            draft.api.model = models[0];
            root.querySelector('#mc-api-model').value = models[0];
          }
          root.querySelector('#mc-model-datalist').innerHTML = models.map((m) => `<option value="${escapeHtml(m)}"></option>`).join('');
          btn.textContent = '拉取模型';
        } catch (err) {
          if (this.setupDraft === draft && !request.signal.aborted) alert(err.message);
        } finally {
          if (this.modelRequest === request) {
            this.modelRequest = null;
            const currentButton = root.querySelector('#mc-fetch-models-btn');
            if (currentButton) {
              currentButton.textContent = '拉取模型';
              currentButton.disabled = draft.api.mode !== 'openai_compat';
            }
          }
        }
      });

      saveButton.addEventListener('click', () => {
        syncFormDraft();
        if (!draft.showCrossEraPresets && this.setupPresetWarnings(this.setupStage(draft.stageId), draft, false).some(Boolean)) return;
        this.abortModelRequest();
        this.config = draft;
        this.saveConfig();
        this.setupDraft = null;
        this.activeModal = null;
        this._lastDialogTrigger = null;
        this._pendingFocusRestore = null;
        this._renderedModalName = null;
        this.initNewGame(true);
      });
    }
}
