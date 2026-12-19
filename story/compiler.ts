/**
 * 类 Ren'Py 的轻量剧本 DSL 编译器
 * 输入: 若干 .story 文本 + game.config.json
 * 输出: { config, code, labels }
 *
 * 语法详见 docs/STORY_FORMAT.md
 */
import type {
  ChoiceOption,
  CompiledStory,
  GameConfig,
  Instruction,
  SpritePos,
  VarValue,
} from '../shared/types';
import { collectIdentifiers, parseExpression } from '../shared/expr';

export class StoryCompileError extends Error {}

export interface StorySource {
  name: string;
  content: string;
}

interface SrcLine {
  file: string;
  no: number;
  text: string;
}

interface IfFrame {
  endLabel: string;
  nextLabel: string | null;
  hasElse: boolean;
  opened: SrcLine;
}

const RESERVED = new Set(['phase', 'phaseIndex', 'phaseName', 'phaseId', 'player']);
const LABEL_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function compileStory(files: StorySource[], config: GameConfig): CompiledStory {
  if (!config || !config.meta || !config.meta.title) {
    throw new StoryCompileError('game.config.json 缺少 meta.title');
  }
  if (!config.characters || Object.keys(config.characters).length === 0) {
    throw new StoryCompileError('game.config.json 至少需要一个 characters 角色');
  }
  if (!config.startLabel) throw new StoryCompileError('game.config.json 缺少 startLabel');
  if (!config.player || !config.player.defaultName) {
    config.player = { defaultName: '同学' };
  }

  config.endings = config.endings ?? [];
  config.achievements = config.achievements ?? [];
  config.cgs = config.cgs ?? {};
  config.bgm = config.bgm ?? {};
  config.sfx = config.sfx ?? {};
  config.backgrounds = config.backgrounds ?? {};
  config.vars = config.vars ?? {};
  config.phonePosts = config.phonePosts ?? {};
  config.evidence = config.evidence ?? [];

  if (config.lead && !config.characters[config.lead]) {
    throw new StoryCompileError(`lead「${config.lead}」没有在 characters 里定义`);
  }

  // ---------- 配置自检 ----------
  const seenVar = new Set<string>();
  for (const [name, def] of Object.entries(config.vars)) {
    if (!IDENT_RE.test(name)) throw new StoryCompileError(`变量名不合法：${name}`);
    if (seenVar.has(name)) throw new StoryCompileError(`变量重复：${name}`);
    if (!['number', 'string', 'boolean'].includes(typeof def.initial)) {
      throw new StoryCompileError(`变量「${name}」的 initial 必须是 number/string/boolean`);
    }
    if (typeof def.initial === 'number') {
      if (def.min !== undefined && def.min > def.initial) throw new StoryCompileError(`变量「${name}」的 initial 小于 min`);
      if (def.max !== undefined && def.max < def.initial) throw new StoryCompileError(`变量「${name}」的 initial 大于 max`);
    }
  }
  const seenEnding = new Set<string>();
  for (const e of config.endings) {
    if (seenEnding.has(e.id)) throw new StoryCompileError(`结局 id 重复：${e.id}`);
    seenEnding.add(e.id);
  }
  const seenAch = new Set<string>();
  for (const a of config.achievements) {
    if (seenAch.has(a.id)) throw new StoryCompileError(`隐藏任务/成就 id 重复：${a.id}`);
    seenAch.add(a.id);
  }
  if (config.phases) {
    const { stat, list } = config.phases;
    const def = config.vars[stat];
    if (!def) throw new StoryCompileError(`phases.stat「${stat}」没有在 vars 里声明`);
    if (typeof def.initial !== 'number') throw new StoryCompileError(`phases.stat「${stat}」必须是数字变量`);
    if (!Array.isArray(list) || list.length === 0) throw new StoryCompileError('phases.list 不能为空');
    for (const p of list) {
      if (p.expr && config.lead) {
        const leadDef = config.characters[config.lead]!;
        if (!leadDef.expressions[p.expr]) {
          throw new StoryCompileError(`阶段「${p.id}」的表情「${p.expr}」在 lead 角色 ${config.lead} 上不存在`);
        }
      }
    }
  }

  // 手机事件里的 effects 变量检查
  for (const [pid, post] of Object.entries(config.phonePosts)) {
    for (const act of post.actions ?? []) {
      for (const eff of act.effects ?? []) {
        if (!Object.prototype.hasOwnProperty.call(config.vars, eff.var)) {
          throw new StoryCompileError(`phonePosts.${pid}「${act.label}」的 effect 使用了未声明变量「${eff.var}」`);
        }
      }
    }
  }
  for (const e of config.evidence) {
    if (!Object.prototype.hasOwnProperty.call(config.vars, e.flag)) {
      throw new StoryCompileError(`evidence「${e.title}」引用了未声明变量「${e.flag}」`);
    }
  }

  // ---------- 读取文本行 ----------
  const lines: SrcLine[] = [];
  for (const f of files) {
    f.content.split(/\r?\n/).forEach((raw, idx) => {
      const text = raw.trim();
      if (!text || text.startsWith('#') || text.startsWith('//')) return;
      lines.push({ file: f.name, no: idx + 1, text });
    });
  }
  if (lines.length === 0) throw new StoryCompileError('没有可编译的剧本内容（story/ 下缺少 .story 文件）');

  const code: Instruction[] = [];
  const labels: Record<string, number> = Object.create(null);
  const ifStack: IfFrame[] = [];
  const pendingRefs: { label: string; line: SrcLine; what: string }[] = [];
  let syntheticSeq = 0;

  // 手机事件 action.jump 的标签引用也纳入校验
  for (const [pid, post] of Object.entries(config.phonePosts)) {
    for (const act of post.actions ?? []) {
      if (act.jump) {
        pendingRefs.push({
          label: act.jump,
          line: { file: 'game.config.json', no: 0, text: `phonePosts.${pid}「${act.label}」` },
          what: '手机选项 jump',
        });
      }
    }
  }

  const fail = (ln: SrcLine, msg: string): never => {
    throw new StoryCompileError(`${ln.file}:${ln.no}  ${msg}`);
  };
  const has = (obj: object, key: string) => Object.prototype.hasOwnProperty.call(obj, key);
  const emit = (ins: Instruction) => {
    code.push(ins);
  };
  const defineLabel = (name: string, ln: SrcLine) => {
    if (!LABEL_RE.test(name)) {
      fail(ln, `标签名「${name}」不合法（只允许字母、数字、下划线、连字符）`);
    }
    if (has(labels, name)) fail(ln, `标签重复定义：「${name}」`);
    labels[name] = code.length;
  };
  const markSynthetic = (name: string) => {
    if (has(labels, name)) throw new StoryCompileError(`内部错误：合成标签冲突 ${name}`);
    labels[name] = code.length;
  };
  const mkSynthetic = (kind: string) => `__s_${kind}_${++syntheticSeq}`;

  const checkCondition = (expr: string, ln: SrcLine) => {
    let node;
    try {
      node = parseExpression(expr);
    } catch (e) {
      return fail(ln, `条件表达式有问题：${(e as Error).message}`);
    }
    const ids = collectIdentifiers(node);
    for (const id of ids) {
      if (!has(config.vars, id) && !RESERVED.has(id)) {
        fail(ln, `条件里用了未声明的变量「${id}」（请先在 game.config.json → vars 里声明）`);
      }
    }
  };

  const parseSetValue = (raw: string, ln: SrcLine): VarValue => {
    if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    if (
      (raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2) ||
      (raw.startsWith("'") && raw.endsWith("'") && raw.length >= 2)
    ) {
      return raw.slice(1, -1).replace(/\\(["'\\])/g, '$1');
    }
    return fail(ln, `set 的值只能是数字、true/false 或引号字符串，收到「${raw}」`);
  };

  // ---------- 主循环 ----------
  let i = 0;
  while (i < lines.length) {
    const ln = lines[i]!;
    const t = ln.text;

    // 标签定义：=== name === 或 label name
    let m = /^===\s*(\S+)\s*===$/.exec(t);
    if (m) {
      defineLabel(m[1]!, ln);
      i++;
      continue;
    }
    m = /^label\s+(\S+)$/.exec(t);
    if (m) {
      defineLabel(m[1]!, ln);
      i++;
      continue;
    }

    // 选项块
    if (t === 'choice') {
      const options: ChoiceOption[] = [];
      i++;
      while (i < lines.length && lines[i]!.text.startsWith('-')) {
        const ol = lines[i]!;
        const om = /^-\s+"((?:[^"\\]|\\.)*)"(?:\s+if\s+(.+?))?\s*->\s*(\S+)$/.exec(ol.text);
        if (!om) {
          fail(ol, '选项格式不对。正确写法：- "选项文字" -> 标签   或   - "选项文字" if 条件 -> 标签');
        }
        const text = om![1]!.replace(/\\(["\\])/g, '$1');
        if (!text.trim()) fail(ol, '选项文字不能为空');
        const opt: ChoiceOption = { text, label: om![3]! };
        if (!LABEL_RE.test(opt.label)) fail(ol, `选项标签名不合法：「${opt.label}」`);
        if (om![2]) {
          const cond = om![2]!.trim();
          checkCondition(cond, ol);
          opt.cond = cond;
        }
        pendingRefs.push({ label: opt.label, line: ol, what: '选项' });
        options.push(opt);
        i++;
      }
      if (options.length === 0) fail(ln, 'choice 后面至少要有一行选项（以 - "..." 开头）');
      emit({ op: 'choice', options });
      continue;
    }

    const sp = t.search(/\s/);
    const cmd = sp === -1 ? t : t.slice(0, sp);
    const rest = sp === -1 ? '' : t.slice(sp + 1).trim();

    switch (cmd) {
      case 'bg': {
        const parts = rest.split(/\s+/).filter(Boolean);
        if (!parts.length) fail(ln, 'bg 需要背景 id，例如：bg campus_gate');
        const id = parts[0]!;
        if (!has(config.backgrounds, id)) {
          fail(ln, `背景「${id}」没有在 game.config.json → backgrounds 里定义`);
        }
        const tr = parts[1];
        if (tr !== undefined && tr !== 'fade' && tr !== 'cut') {
          fail(ln, `bg 的转场只能是 fade 或 cut，收到「${tr}」`);
        }
        if (parts.length > 2) fail(ln, 'bg 指令参数过多');
        emit({ op: 'bg', id, transition: (tr as 'fade' | 'cut' | undefined) ?? 'fade' });
        i++;
        continue;
      }
      case 'show': {
        const parts = rest.split(/\s+/).filter(Boolean);
        if (!parts.length) fail(ln, 'show 需要角色 id，例如：show niu smile at center');
        const cid = parts[0]!;
        const ch = config.characters[cid];
        if (!ch) fail(ln, `角色「${cid}」没有在 game.config.json → characters 里定义`);
        let expr: string | undefined;
        let at: SpritePos | undefined;
        for (let k = 1; k < parts.length; k++) {
          const p = parts[k]!;
          if (p === 'at') {
            const pos = parts[++k];
            if (pos !== 'left' && pos !== 'center' && pos !== 'right') {
              fail(ln, 'show 的 at 只能是 left / center / right');
            }
            if (at) fail(ln, 'show 里写了两次 at');
            at = pos as SpritePos;
            continue;
          }
          if (expr !== undefined) {
            fail(ln, `show 指令多余的内容「${p}」。写法：show 角色 [表情] [at left|center|right]`);
          }
          if (!has(ch!.expressions, p)) {
            fail(ln, `角色「${cid}」没有表情「${p}」。可用表情：${Object.keys(ch!.expressions).join(' / ')}`);
          }
          expr = p;
        }
        emit({ op: 'show', character: cid, expr, at });
        i++;
        continue;
      }
      case 'hide': {
        if (!rest) fail(ln, 'hide 需要角色 id 或 all，例如：hide niu');
        if (rest !== 'all' && !has(config.characters, rest)) {
          fail(ln, `hide：角色「${rest}」没有定义`);
        }
        emit({ op: 'hide', character: rest });
        i++;
        continue;
      }
      case 'bgm': {
        if (!rest) fail(ln, 'bgm 需要曲目 id，或 bgm stop');
        if (rest === 'stop') emit({ op: 'bgm', id: null });
        else {
          if (!has(config.bgm, rest)) fail(ln, `BGM「${rest}」没有在 game.config.json → bgm 里定义`);
          emit({ op: 'bgm', id: rest });
        }
        i++;
        continue;
      }
      case 'sfx': {
        if (!rest) fail(ln, 'sfx 需要音效 id');
        if (!has(config.sfx, rest)) fail(ln, `音效「${rest}」没有在 game.config.json → sfx 里定义`);
        emit({ op: 'sfx', id: rest });
        i++;
        continue;
      }
      case 'set': {
        const sm = /^([A-Za-z_][A-Za-z0-9_]*)\s*(\+=|-=|=)\s*(.+)$/.exec(rest);
        if (!sm) fail(ln, 'set 格式不对，例如：set affection += 2');
        const name = sm![1]!;
        const mode = sm![2] as '=' | '+=' | '-=';
        const def = config.vars[name];
        if (!def) fail(ln, `变量「${name}」没有在 game.config.json → vars 里声明`);
        const value = parseSetValue(sm![3]!.trim(), ln);
        if ((mode === '+=' || mode === '-=') && (typeof def!.initial !== 'number' || typeof value !== 'number')) {
          fail(ln, `只有数字变量能用 ${mode}：${name}`);
        }
        if (mode === '=' && typeof value !== typeof def!.initial) {
          fail(ln, `变量「${name}」的初始值是 ${typeof def!.initial}，不能赋值 ${typeof value}`);
        }
        emit({ op: 'set', name, mode, value });
        i++;
        continue;
      }
      case 'if': {
        if (!rest) fail(ln, 'if 后面需要条件，例如：if affection >= 10');
        checkCondition(rest, ln);
        const endLabel = mkSynthetic('end');
        const nextLabel = mkSynthetic('next');
        ifStack.push({ endLabel, nextLabel, hasElse: false, opened: ln });
        emit({ op: 'jumpIfNot', cond: rest, label: nextLabel });
        i++;
        continue;
      }
      case 'elif': {
        const frame = ifStack[ifStack.length - 1];
        if (!frame) fail(ln, 'elif 前面没有对应的 if');
        if (frame!.hasElse) fail(ln, 'elif 不能写在 else 后面');
        if (!rest) fail(ln, 'elif 后面需要条件');
        checkCondition(rest, ln);
        emit({ op: 'jump', label: frame!.endLabel });
        const oldNext = frame!.nextLabel;
        if (!oldNext) fail(ln, '内部错误：nextLabel 为空');
        markSynthetic(oldNext!);
        frame!.nextLabel = mkSynthetic('next');
        emit({ op: 'jumpIfNot', cond: rest, label: frame!.nextLabel });
        i++;
        continue;
      }
      case 'else': {
        const frame = ifStack[ifStack.length - 1];
        if (!frame) fail(ln, 'else 前面没有对应的 if');
        if (rest) fail(ln, 'else 后面不写东西');
        if (frame!.hasElse) fail(ln, '一个 if 只能有一个 else');
        emit({ op: 'jump', label: frame!.endLabel });
        const oldNext = frame!.nextLabel;
        if (!oldNext) fail(ln, '内部错误：nextLabel 为空');
        markSynthetic(oldNext!);
        frame!.hasElse = true;
        frame!.nextLabel = null;
        i++;
        continue;
      }
      case 'endif': {
        if (rest) fail(ln, 'endif 后面不写东西');
        const frame = ifStack.pop();
        if (!frame) fail(ln, 'endif 前面没有对应的 if');
        if (!frame!.hasElse && frame!.nextLabel) markSynthetic(frame!.nextLabel);
        markSynthetic(frame!.endLabel);
        i++;
        continue;
      }
      case 'jump': {
        if (!rest) fail(ln, 'jump 需要标签名');
        if (!LABEL_RE.test(rest)) fail(ln, `标签名不合法：${rest}`);
        pendingRefs.push({ label: rest, line: ln, what: 'jump' });
        emit({ op: 'jump', label: rest });
        i++;
        continue;
      }
      case 'ending': {
        if (!config.endings.some((e) => e.id === rest)) {
          fail(ln, `结局「${rest}」没有在 game.config.json → endings 里定义`);
        }
        emit({ op: 'ending', id: rest });
        i++;
        continue;
      }
      case 'achievement': {
        if (!config.achievements.some((a) => a.id === rest)) {
          fail(ln, `隐藏任务「${rest}」没有在 game.config.json → achievements 里定义`);
        }
        emit({ op: 'achievement', id: rest });
        i++;
        continue;
      }
      case 'cg': {
        if (!rest) fail(ln, 'cg 需要 CG id，或 cg off');
        if (rest === 'off') emit({ op: 'cg', id: null });
        else {
          if (!has(config.cgs, rest)) fail(ln, `CG「${rest}」没有在 game.config.json → cgs 里定义`);
          emit({ op: 'cg', id: rest });
        }
        i++;
        continue;
      }
      case 'fx': {
        if (rest !== 'shake' && rest !== 'flash') fail(ln, 'fx 只支持 shake 或 flash');
        emit({ op: 'fx', kind: rest as 'shake' | 'flash' });
        i++;
        continue;
      }
      case 'chapter': {
        if (!rest) fail(ln, 'chapter 后面需要章节标题');
        emit({ op: 'chapter', text: rest });
        i++;
        continue;
      }
      case 'phone': {
        if (!rest) fail(ln, 'phone 需要手机事件 id，例如：phone p_prologue');
        if (!has(config.phonePosts ?? {}, rest)) {
          fail(ln, `手机事件「${rest}」没有在 game.config.json → phonePosts 里定义`);
        }
        emit({ op: 'phone', id: rest });
        i++;
        continue;
      }
      default: {
        // 旁白：以「旁白:」「narrator:」「narr:」开头的行只显示正文
        const nm = /^(?:旁白|narrator|narr)\s*[:：]\s*(.+)$/.exec(t);
        if (nm) {
          emit({ op: 'say', text: nm[1]! });
          i++;
          continue;
        }
        // 说话人 id: 文本（支持半角/全角冒号）
        const dm = /^([A-Za-z_][A-Za-z0-9_-]*)\s*[:：]\s*(.+)$/.exec(t);
        if (dm) {
          const speaker = dm[1]!;
          if (!has(config.characters, speaker)) {
            fail(ln, `未知说话人「${speaker}」。请先在 characters 里定义角色；旁白直接写正文即可。`);
          }
          emit({ op: 'say', speaker, text: dm[2]! });
          i++;
          continue;
        }
        if (t.startsWith('-')) fail(ln, '「-」开头的选项行必须紧跟在 choice 后面');
        if (/^[A-Za-z][A-Za-z0-9_-]*\s+\S/.test(t)) {
          fail(ln, `不认识的指令「${cmd}」。可用指令见 docs/STORY_FORMAT.md；旁白请直接写中文正文。`);
        }
        emit({ op: 'say', text: t });
        i++;
        continue;
      }
    }
  }

  // ---------- 收尾检查 ----------
  if (ifStack.length) {
    const frame = ifStack[ifStack.length - 1]!;
    fail(frame.opened, 'if 没有对应的 endif');
  }
  if (!has(labels, config.startLabel)) {
    throw new StoryCompileError(`起始标签「${config.startLabel}」不存在`);
  }
  for (const ref of pendingRefs) {
    if (!has(labels, ref.label)) {
      fail(ref.line, `${ref.what} 指向不存在的标签「${ref.label}」`);
    }
  }

  return { config, code, labels };
}
