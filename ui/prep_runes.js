import { escapeHtml as esc } from './client_util.js';
import { prepIcon } from './prep_icons.js';

// 不截取引擎里的数值说明：同一基石在不同比赛服版本可能有不同机制。
const briefs = {
  warlords_bloodlust: '通过普攻恢复生命，增强对线续航。',
  fervor_of_battle: '持续攻击，在交锋中逐渐增强输出。',
  deathfire_touch: '技能伤害附带灼烧，强化消耗。',
  stormraiders_surge: '打出爆发后加速，便于追击或撤离。',
  thunderlords_decree: '连续命中引落雷霆，造成范围伤害。',
  windspeakers_blessing: '增强治疗与护盾，保护队友。',
  grasp_of_the_undying: '战斗中强化普攻，汲取敌方生命。',
  strength_of_the_ages: '通过野怪和大型小兵积累生命。',
  bond_of_stone: '分担附近队友受到的伤害。',
  courage_of_the_colossus: '定身敌方英雄时获得护盾。',
  stoneborn_pact: '限制敌人移动，让队友攻击时回复生命。',
  press_the_attack: '连续普攻同一目标，使其更易受到伤害。',
  lethal_tempo: '伤害敌方英雄后，短暂提升攻击速度。',
  fleet_footwork: '积攒能量，攻击时获得治疗与移速。',
  conqueror: '持续作战，逐步强化自身。',
  electrocute: '快速衔接攻击和技能，打出额外爆发。',
  predator: '为鞋子附魔，加速接近敌人。',
  dark_harvest: '收集灵魂，增强后续爆发。',
  hail_of_blades: '开战时快速打出连续普攻。',
  summon_aery: '派出艾黎，伤害敌人或保护队友。',
  arcane_comet: '技能命中后，向目标位置召唤彗星。',
  phase_rush: '连续命中后加速，便于追击与拉扯。',
  aftershock: '定身敌人后提升抗性，随后造成范围伤害。',
  guardian: '守护附近队友，在遇袭时提供护盾。',
  glacial_augment: '普攻减速敌人，装备主动减速还能生成冰冻区域。',
  kleptomancy: '施法后用普攻击中英雄，获取额外收益。',
  unsealed_spellbook: '随战局变化切换召唤师技能。',
  omnistone: '轮换获得不同基石，灵活调整打法。',
};
const shardNames = {
  adaptive_off: '适应之力', adaptive_flex: '适应之力', attack_speed: '攻击速度',
  scaling_cdr: '成长冷却缩减', armor_flex: '护甲', armor_def: '护甲',
  mr_flex: '魔法抗性', mr_def: '魔法抗性', scaling_hp: '成长生命值',
};
const shardName = (item) => shardNames[item.id] || '属性碎片';

export function prepSummary(labels) {
  return [labels.spellD.nameCn + ' + ' + labels.spellF.nameCn, labels.keystone?.nameCn,
    ...labels.primaryMinors.map(r => r.nameCn), ...labels.secondaryMinors.map(r => r.nameCn),
    labels.runePage?.nameCn, ...labels.statShards.map(shardName)].filter(Boolean).join(' · ');
}

export function renderPrepRunes(labels, readOnly) {
  const { schema, primaryTree, secondaryTree, keystone, runePage } = labels;
  const modern = schema.systemType === 'runes_s8' || schema.systemType === 'runes_s9';
  const disabled = readOnly ? 'disabled' : '';
  const pathBtn = (tree, side, chosen) => `
    <button type="button" class="mc-prep-tree-btn ${chosen ? 'is-active' : ''}" data-prep-${side}-tree="${esc(tree.id)}"
            aria-pressed="${chosen}" style="--tree:${esc(tree.color)}" ${disabled}>
      ${prepIcon(tree.id)}<span>${esc(tree.nameCn)}</span>
    </button>`;
  const heading = (tree, text) => `<div class="mc-prep-column-head">
    ${prepIcon(tree.id)}<b>${esc(tree.nameCn)}</b><small>${text}</small></div>`;
  const minors = (tree, side, selected) => `<div class="mc-prep-minors-box" data-prep-${side}-minors>
    ${tree.minorRows.map((row, idx) => `<div class="mc-prep-minor-row" data-prep-${side}-row="${idx}">
      ${row.map(rune => {
        const active = selected.some(item => item.row === idx && item.id === rune.id);
        return `<button type="button" class="mc-prep-minor-chip ${active ? 'is-active' : ''}"
          data-prep-${side}-minor="${esc(rune.id)}" data-row="${idx}" data-rune-id="${esc(rune.id)}"
          aria-pressed="${active}" ${disabled}>
            <span class="mc-prep-minor-orb">${prepIcon(rune.id)}</span><span>${esc(rune.nameCn)}</span>
          </button>`;
      }).join('')}
    </div>`).join('')}
  </div>`;
  const classicPage = () => `<div class="mc-prep-runepage-box">
    <label for="mc-prep-rune-page-select" class="mc-prep-runepage-label">${runePage?.id ? prepIcon(runePage.id) : ''}<span>${esc(schema.season)} 经典符文页</span></label>
    <select id="mc-prep-rune-page-select" class="mc-select" data-prep-rune-page="1" ${disabled}>
      ${schema.runePages.map(p => `<option value="${esc(p.id)}" ${p.id === runePage?.id ? 'selected' : ''}>${esc(p.nameCn)}（${esc(p.shortTag)}）</option>`).join('')}
    </select>
    <div class="mc-prep-runepage-detail">${esc(runePage?.summary || '')}</div>
  </div>`;
  const bonuses = () => {
    if (!schema.hasStatShards) return `<div class="mc-prep-path-bonus" data-prep-path-bonus>
      <b>S8 树系属性加成（无独立碎片）</b><span>${esc(primaryTree.nameCn)} · ${esc(secondaryTree.nameCn)}</span></div>`;
    return `<div class="mc-prep-shards" data-prep-stat-shards>
      <div class="mc-prep-sub-label">属性碎片</div>
      ${schema.statShardRows.map((row, idx) => `<div class="mc-prep-shards-row" data-prep-shard-row="${idx}" role="group" aria-label="${esc(row.labelCn)}">
        <div class="mc-prep-shards-opts">${row.options.map(opt => {
          const active = labels.statShards[idx].id === opt.id;
          return `<button type="button" class="mc-prep-shard-btn ${active ? 'is-selected' : ''}" data-prep-stat-shard="1"
                  data-shard-row="${idx}" data-shard-id="${esc(opt.id)}" aria-pressed="${active}" ${disabled}>
            <span class="mc-prep-shard-gem">${prepIcon(opt.id)}</span><span>${shardName(opt)}</span></button>`;
        }).join('')}</div><span class="mc-prep-shards-label">${esc(row.labelCn)}</span>
      </div>`).join('')}
    </div>`;
  };
  const choices = modern ? [...labels.primaryMinors, ...labels.secondaryMinors] : [runePage];
  return `<div class="mc-prep-rune-shell ${modern ? 'is-modern' : 'is-classic'}" data-prep-runes
            style="--primary:${esc(primaryTree.color)};--secondary:${esc(secondaryTree.color)}">
    <div class="mc-prep-rune-canvas">
      <div class="mc-prep-tree-switch" role="group" aria-label="主系选择">
        ${schema.trees.map(t => pathBtn(t, 'primary', t.id === primaryTree.id)).join('')}
      </div>
      <div class="mc-prep-rune-columns">
        <section class="mc-prep-primary-column">
          ${heading(primaryTree, modern ? '主系 · 每行选一枚' : '主系 · 基石天赋')}
          <div class="mc-prep-keystone-grid">${primaryTree.keystones.map(ks => {
            const active = ks.id === keystone.id;
            return `<button type="button" class="mc-prep-keystone-card ${active ? 'is-active' : ''}"
                data-prep-keystone="${esc(ks.id)}" aria-pressed="${active}" title="${esc(briefs[ks.id] || ks.nameCn)}" ${disabled}>
              <span class="mc-prep-ks-orb">${prepIcon(ks.id, { systemType: schema.systemType })}</span><span class="mc-prep-ks-title">${esc(ks.nameCn)}</span>
            </button>`;
          }).join('')}</div>
          ${modern ? minors(primaryTree, 'primary', labels.primaryMinors) : ''}
        </section>
        <section class="mc-prep-secondary-column" data-prep-secondary-box>
          ${heading(secondaryTree, modern ? '副系 · 任选两行' : '副系 · 选择派系')}
          <div class="mc-prep-secondary-btns" role="group" aria-label="副系选择">
            ${schema.trees.filter(t => t.id !== primaryTree.id).map(t => pathBtn(t, 'secondary', t.id === secondaryTree.id)).join('')}
          </div>
          ${modern ? minors(secondaryTree, 'secondary', labels.secondaryMinors) : ''}
        </section>
      </div>
      ${modern ? bonuses() : classicPage()}
    </div>
    <aside class="mc-prep-rune-focus" data-prep-keystone-note>
      <div class="mc-prep-focus-art" aria-hidden="true"></div>
      <div class="mc-prep-focus-content">
        <span class="mc-prep-focus-eyebrow">${esc(primaryTree.nameCn)} · ${modern ? '基石符文' : '基石天赋'}</span>
        <h4>${esc(keystone.nameCn)}</h4><p>${esc(briefs[keystone.id] || '')}</p>
        <div class="mc-prep-focus-tags" aria-label="已选配置">${choices.filter(Boolean).map(r => `<span>${esc(r.nameCn)}</span>`).join('')}</div>
      </div>
    </aside>
  </div>`;
}

// 预览只改说明文字，选中状态始终来自引擎。鼠标移出或键盘失焦后恢复。
export function bindKeystonePreview(root) {
  const panel = root.querySelector?.('[data-prep-keystone-note]');
  if (!panel) return;
  const name = panel.querySelector('h4');
  const note = panel.querySelector('p');
  const current = root.querySelector('[data-prep-keystone][aria-pressed="true"]');
  let hovered, focused;
  const refresh = () => {
    const target = hovered || focused || current;
    if (!target) return;
    name.textContent = target.querySelector('.mc-prep-ks-title').textContent;
    note.textContent = target.title;
  };
  root.querySelectorAll('[data-prep-keystone]').forEach(btn => {
    btn.addEventListener('mouseenter', () => { hovered = btn; refresh(); });
    btn.addEventListener('mouseleave', () => { hovered = null; refresh(); });
    btn.addEventListener('focus', () => { focused = btn; refresh(); });
    btn.addEventListener('blur', () => { focused = null; refresh(); });
  });
}
