// 本地资源与预览服务共用白名单；来源见 team_marks/README.md。
export const LOCAL_MARKS = Object.freeze(`100T AF AHQ ANX ASC BBQ BLG C9 CG CHF CJ CLG DAN DBL DFM DMO DW DWG EDG EEW EPA ESC EVOS FB FLA FNC FPX FPX18 FW G2 GAM GAM17 GEN GMB GRF GRX GT H2K HKA HLE HYG IG IM IMT INF INTZ ISG JAG JDG JT KBM KDM KLG KSV KT KZ LGD LK LNG LYN LZ M3 MAD MEGA MMM MSF MVP NB OMG OMG19 ONE PVB QG RNG ROX RPG RW RYL SAJ SB SDG SKT SN SNG SPY SS SSG SUP T1 TES TL TOP TSM UOL V5 VG VIT WE YG`.split(' '));
const marks = new Map(LOCAL_MARKS.map(tag => [tag, new URL(`./team_marks/${tag}.webp`, import.meta.url).href]));

export function localMark(tag, team, date) {
  if (tag === 'AFS') tag = 'AF';
  // 跨年代查看阵容时，日期限定在档案存续期内，不能把历史 SKT 也换成新 T1。
  const season = team?.season || team?.preset_id?.split('_')[0];
  const year = /^S[6-9]$/.test(season) ? `201${season[1]}` : '';
  const from = team?.active_from || (year && `${year}-01-01`);
  const until = team?.active_to || (team?.preset_id === 'S9_SKT_SPRING' ? '2019-05-31' : year && `${year}-12-31`);
  let at = date || team?.currentDate || from;
  if (until && at > until) at = until;
  if (from && at < from) at = from;
  if (tag === 'SKT' && at >= '2019-10-08') tag = 'T1';
  if (tag === 'OMG' && at >= '2019-09-06') tag = 'OMG19';
  if (tag === 'FPX' && at && at < '2019-01-01') tag = 'FPX18';
  if (tag === 'GAM' && at && at < '2018-01-01') tag = 'GAM17';
  return marks.get(tag) || '';
}
