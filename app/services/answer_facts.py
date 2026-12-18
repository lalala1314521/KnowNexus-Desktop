"""Conservative fact checks for the delivered text of knowledge answers."""

from collections.abc import Callable
from dataclasses import dataclass
import re


_Normalize = Callable[[str], str]


@dataclass(frozen=True)
class Passage:
    identity: str
    label: str
    text: str


# Keep subjects, dates, units and conditions in the comparison key. An
# unrelated price in a neighbouring sentence cannot resolve this conflict.
_NUMBER = re.compile(
    r"(?<![\d.])([+-]?\d+(?:\.\d+)?|[零〇一二三四五六七八九十百千万两]+)"
    r"(万元|亿元|元|美元|人|件|台|艘|辆|把|份|个|册|名|座|张|箱|套|间|本|次|天|小时|分钟|公里|点|%|％)"
)
_PERMISSION = re.compile(r"不允许|不可以|禁止|严禁|不得|允许|可以|不支持|支持|不接受|接受")
_CLAUSE = re.compile(r"[。！？!?\n；;]+|(?<=\D)[，,]|[，,](?!\d)")
_TIME = re.compile(r"周[一二三四五六日末]|工作日|节假日|去年|今年|本次|上次|上周|本周|\d{4}年|\d+月")
_GROUP = re.compile(r"成人|儿童|学生|老人|团体|个人|会员|非会员|普通票|优惠票")
_CONTACT = re.compile(r"[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:1[3-9]\d{9}|0\d{2,3}-\d{7,8})\b", re.I | re.ASCII)
_PERIOD = re.compile(r"凌晨|清晨|上午|中午|下午|傍晚|晚上|夜间")
_DERIVED = re.compile(r"计算|推算|相差|增幅|折扣|合计|总共|换算|增长率|平均")
_CAUSAL = re.compile(r"(?:(?:证明|说明|表明|证实).{0,24}(?:效果|有效|成效|使得|作用|带来|影响)|导致|造成|引起|归因于|得益于|因此.{0,8}有效)")
_UNCERTAIN = re.compile(r"而非|并非|不[足能可一]|无法|未能|没有|尚未|不代表|不说明|可能|难以|还需|不能排除")


def _clean(text: str) -> str:
    return re.sub(r"[ \t*_\x60·]", "", text).replace("星期", "周").replace("礼拜", "周").replace("周天", "周日")


def _terms(text: str) -> set[str]:
    return set(re.findall(r"(?=([\u4e00-\u9fff]{2}|[a-zA-Z]{4,24}))", text))


def _predicate(text: str) -> str:
    """Normalise a small set of synonyms, retaining audience, date and place."""
    text = re.sub(r"(?:门票价格|门票价|票价)", "票价", text)
    text = re.sub(r"库存(?:数量|量)", "库存", text)
    text = re.sub(r"(?:最多(?:可以|可)?|至多(?:可以|可)?|上限为)", "最多", text)
    text = text.replace("借阅", "借").replace("借取", "借")
    text = re.sub(r"的(?=票价|库存|入场费|开放时间|费用|上限)", "", text)
    return text.replace("入内", "进入")


def _facts(clause: str):
    """Yield a narrowly comparable assertion slot and its observed value."""
    clause = _predicate(_clean(clause))
    if re.search(r"可能|预计|假如|如果|尚未|待定|无法|有望|未确认|约为|[?？]", clause):
        return
    amounts = list(_NUMBER.finditer(clause))
    if len(amounts) == 1:
        match = amounts[0]
        head = re.sub(r"(?:为|是|[:：])$", "", clause[:match.start()])
        if head and not re.search(r"[\d零一二三四五六七八九十][至到~～—-]$", head):
            value = match[1]
            if "." in value:
                value = value.rstrip("0").rstrip(".")
            yield (head, match[2].replace("％", "%"), clause[match.end():]), value
    modes = list(_PERMISSION.finditer(clause))
    if len(modes) == 1:
        match = modes[0]
        action = {"不支持": "支持", "支持": "支持", "接受": "接受", "不接受": "接受"}.get(match[0], "许可")
        yield (clause[:match.start()], action, clause[match.end():]), match[0] in {"允许", "可以", "支持", "接受"}


def regular_schedule(question: str, passages: list[Passage]) -> str:
    """Answer only a single explicit weekend query with an exclusive weekday rule."""
    if len(passages) != 1:
        return ""
    query = _clean(question)
    days = re.findall(r"周[六日]", query)
    if len(days) != 1 or not re.search(r"吗|能否|是否|可否", query):
        return ""
    body = passages[0].text
    if re.search(r"[本上下这今明]周|节假|调休", query):
        return ""
    if re.search(r"除外|例外|另行|加场|特殊|另外|调休|补班|节假|临时|暂停|可能|预计", body):
        return ""
    for sentence in re.finditer(r"([^。！？!?\n；;]+)[。；;]?", body):
        raw = sentence[1]
        rule = re.fullmatch(
            r"([\u4e00-\u9fff]{2,18}?)(?:仅|只)在工作日(?:上午|下午|晚上)?"
            r"(?:提供|供应|办理|开放)([\u4e00-\u9fff]{2,10})", _clean(raw)
        )
        if not rule:
            continue
        subject, service = rule.groups()
        if body.count(service) != 1 or not re.fullmatch(
            re.escape(subject) + r"(?:什么时候|何时|哪天)?(?:提供|供应|办理|开放)?"
            + re.escape(service) + r"[，,]?周[六日](?:能否|是否|可否|能|可以|还有|有|能不能)"
            r"(?:吃到|参加|提供|办理|使用|供应|去|用)?(?:吗|呢)?[？?]?", query
        ):
            continue
        return (f"按资料所列的常规安排，{days[0]}不在{service}的服务时段内。"
                "若当天调为工作日，需另行确认。\n\n> " + sentence[0].strip())
    return ""


def _statements(text: str, query: str):
    """Resolve only explicit adjacent venue references in the same passage."""
    previous = ""
    end = previous_start = -1
    for sentence in re.finditer(r"[^。！？!?；;\n]+", text):
        raw = sentence[0].strip()
        ref = re.match(r"该([馆站校店院园])", raw)
        if ref and previous and sentence.start() == end and not _TIME.search(previous) and not _PERIOD.search(previous):
            entity = re.fullmatch(r"([\u4e00-\u9fff]{1,15}?" + ref[1] + r")(?:位于|坐落于|设在)[^，,]{1,30}", previous)
            if entity and entity[1] in query and not re.search(r"以及|与|和|及|、", entity[1]):
                yield entity[1] + raw[2:], text[previous_start:sentence.end()].strip()
                previous = ""
                continue
        previous_start, end = sentence.start(), sentence.end() + 1
        previous = raw if text[sentence.end():end] == "。" else ""
        yield raw, raw


def disagreement(question: str, passages: list[Passage], normalize: _Normalize) -> str:
    """Report incompatible claims, without choosing a winner by retrieval rank."""
    if len({p.identity for p in passages}) < 2 or re.search(r"分别|比较|相差|对比|区别", question):
        return ""
    query = _predicate(_clean(question))
    terms = _terms(query)
    seen = {}
    for p in passages:
        # Keep comma-separated time qualifiers with their statements.
        for statement, raw in _statements(p.text, query):
            if not 4 <= len(raw) <= 220:
                continue
            for key, value in _facts(normalize(statement)):
                head, _, tail = key
                subject = head + tail
                if len(subject) < 4 or len(_terms(subject) & terms) < 2:
                    continue
                if any(t not in subject for t in _TIME.findall(query)):
                    continue
                if _GROUP.search(query) and _GROUP.findall(query) != _GROUP.findall(subject):
                    continue
                if any(t not in subject for t in _PERIOD.findall(query)):
                    continue
                # Do not turn agreement on one attribute into a conflict
                # about another attribute of the same entity.
                if not any(t in query for t in (head[-2:], tail[:2]) if len(t) == 2):
                    continue
                previous = seen.setdefault(key, (value, p, raw))
                old, other, quote = previous
                if old == value or other.identity == p.identity:
                    continue
                lines = [f"> {doc.label}　{excerpt}" for doc, excerpt in ((other, quote), (p, raw))]
                return "两份资料对同一问题的记载不一致，现有依据无法确定哪一项正确。\n\n" + "\n\n".join(lines)
    return ""


def _contradiction(claim: str, original: str) -> bool:
    """Look for lost qualifiers or polarities in closely matching claims."""
    if claim == original or re.search(r"无法确定|未提及|未说明|无法判断", claim):
        return False
    for day in _TIME.findall(original):
        if day in claim and _PERIOD.search(original) and not _PERIOD.search(claim):
            if any(word in claim and word in original for word in ("暂停", "开放", "关闭", "营业", "停运", "闭馆")):
                return True
    if _PERIOD.search(original) and _TIME.search(original) and _TIME.search(claim):
        if (_TIME.findall(claim) == _TIME.findall(original) and _PERIOD.search(claim)
                and _PERIOD.findall(claim) != _PERIOD.findall(original)
                and any(s in claim and s in original for s in ("暂停", "营业", "服务", "开放", "停运", "预约"))):
            return True
    if "互不" in original and "互相" in claim and "不" not in claim:
        action = original.partition("互不")[2][:2]
        if len(action) == 2 and action in claim:
            return True
    for polarity in re.finditer(r"不(?:会|能|可以|可|得|予|允许|支持|接受|保证|覆盖|适用)|禁止|严禁|无法|互不", original):
        verb = original[polarity.end():].lstrip("相")
        if polarity[0] in {"不接受", "不保证", "不支持", "不允许", "不覆盖"}:
            verb = polarity[0][1:] + verb
        if len(verb) >= 2 and verb[:min(4, len(verb))] in claim:
            if not re.search(r"禁止|未|不|无|严禁|否", claim):
                return True
    return False


_EXCLUSIVE = re.compile(r"只能|只可|只允许|只接受|仅可|仅限|仅能|唯一|必须通过|仅通过")
_CHANNEL = re.compile(r"线上|网上|网络|线下|现场|窗口|电话|邮件|邮寄|短信|微信|小程序")
_DENIAL = re.compile(r"(?:不支持|不提供|不包含|不具备|没有提供|没有包含)(.{2,})")
_SCOPE = re.compile(r"全局|跨[\u4e00-\u9fff]{1,4}?(?=搜索|检索|查询|同步|复制|导出|导入)|批量|离线|在线|远程|自动")
_OPERATION = re.compile(r"搜索|检索|查询|同步|复制|导出|导入")
_OUTCOME = re.compile(r"(?:一定|必然|保证|肯定|确保)(?:会|能|可以|被)?(录取|通过|获批|成功|入选|中签)")


def _overstates(claim: str, indexed: list[tuple[str, str, set[str]]]) -> bool:
    """Mention of a channel is not support for its exclusivity or guaranteed success."""
    if re.search(r"并非|不是|不代表|不意味|不保证|未必|无法|不能|不一定|不确定|是否|不等于|不表示|尚未|没有说|未说明|不必|不限", claim):
        return False
    # A positive description of one mode does not rule out other modes.
    denial = _DENIAL.search(claim)
    if denial and _OPERATION.search(denial[1]):
        for part in re.split(r"或|以及|、", denial[1]):
            scope, operation = _SCOPE.search(part), _OPERATION.search(part)
            if not scope or not operation:
                continue
            if not any(
                (negative := _DENIAL.search(segment)) and scope[0] in negative[1]
                and operation[0] in negative[1]
                for _, text, _ in indexed for segment in _CLAUSE.split(text)
                if not re.search(r"并非|不是|无法确定|未说明|不代表|是否", segment)
            ):
                return True
    outcome = _OUTCOME.search(claim)
    if outcome and any(
        outcome[1] in text and re.search(r"不保证|不代表|不一定|不能保证|不等于|不意味", text)
        for _, text, _ in indexed
    ):
        return True
    channels = set(_CHANNEL.findall(claim))
    if not channels or not _EXCLUSIVE.search(claim):
        return False
    action = re.search(r"报名|登记|支付|申请|领取|预约|提交|办理|购票|缴费|注册", claim)
    return not any(
        _EXCLUSIVE.search(text) and set(_CHANNEL.findall(text)) == channels
        and (action[0] in text if action else bool(_terms(claim) & _terms(text) - channels))
        and not re.search(r"并非|不是|不只|不限|不仅|不必|未必|无法", text)
        for _, text, _ in indexed
    )


def review(question: str, answer: str, body: str, normalize: _Normalize) -> str:
    """Check every answer clause. On risk, show only bounded, verbatim support."""
    if not body or not answer:
        return ""
    query = _terms(_clean(question))
    rows = [(s.strip(), _clean(s)) for s in re.split(r"[。\n！？!?；;]", body) if s.strip()]
    if not rows:
        return ""
    indexed = [(raw, text, _terms(text)) for raw, text in rows]
    canonical = normalize(body)
    contacts = set(_CONTACT.findall(body.lower()))
    values = {m.group() for m in _NUMBER.finditer(canonical)}
    known = {}
    for part in _CLAUSE.split(canonical):
        for key, value in _facts(part):
            known.setdefault(key, set()).add(value)
    derived = _DERIVED.search(question)
    normalized_body = _clean(body)
    for clause in _CLAUSE.split(answer):
        claim = _clean(clause)
        if len(claim) < 2:
            continue
        terms = _terms(claim)
        score, original = max(((len(terms & words), text) for _, text, words in indexed), key=lambda r: r[0])
        if any(claim == text for _, text, _ in indexed):
            continue
        # Time, size and money are checked also outside direct field questions.
        # Leave explicit calculations to synthesis, not literal equality.
        unsupported = any(v not in contacts for v in _CONTACT.findall(clause.lower()))
        name = re.search(r"(?:负责人|主编|导演|校长|馆长|主讲人|创始人)(?:是|为|叫|[:：])([\u4e00-\u9fff]{2,4})$", claim)
        if (name and name[1] not in normalized_body
                and not re.search(r"未知|不详|不明|未定|未|没有|无法|不确定|哪位|谁|什么|待定", claim)):
            unsupported = True
        if not derived:
            for amount in _NUMBER.finditer(normalize(claim)):
                if (amount.group() in values or (amount[1] in {"一", "1"} and amount[2] in {"个", "项", "次", "点"})
                        or re.search(r"增加了|相差|提高了|多了|少了|上升了|下降了", claim)):
                    continue
                if amount[2] in {"元", "万元", "亿元", "美元", "人", "台", "份", "册", "箱", "本",
                                 "辆", "公里", "分钟", "小时", "点", "%", "％"}:
                    unsupported = True
                    break
        swapped = False
        if not derived and score >= 2:
            swapped = any(key in known and value not in known[key] for key, value in _facts(normalize(claim)))
        causal = (_CAUSAL.search(claim) and not _UNCERTAIN.search(claim)
                  and re.search(r"没有(?:设置)?对照|未设(?:置)?对照|不能归因|无法归因|不能证明|仅有相关", body))
        polarity = score >= 1 and _contradiction(claim, original)
        if not polarity and "互相" in claim:
            polarity = any("互不" in t and _contradiction(claim, t) for _, t, _ in indexed)
        if (not causal and not _UNCERTAIN.search(claim)
                and re.search(r"导致|造成|引起|归因于|得益于|是因为", claim)
                and re.search(r"此后|随后|之后|此前|后来|同期|与此同时", body)
                and not any(re.search(r"导致|造成|引起|归因于|得益于|因为", text)
                            and not _UNCERTAIN.search(text) and len(words & terms) >= 2
                            for _, text, words in indexed)):
            causal = True
        if not (unsupported or swapped or causal or polarity or _overstates(claim, indexed)):
            continue
        # Return a coherent evidence-only answer rather than leaking an
        # unchecked prefix or deleting just the negation from a sentence.
        reason = ("现有记录不足以确认因果关系。" if causal else
                  "有部分说法无法从资料核实，以下仅列出本轮检索到的原文。")
        ranked = sorted(enumerate(indexed), key=lambda item: -len((query | terms) & item[1][2]))
        choices = []
        for i, (quote, text, words) in ranked:
            relevant = words & (query | terms) or (causal and "对照" in quote)
            if len(quote) <= 280 and relevant and quote not in [q for _, q in choices]:
                choices.append((i, quote))
                if len(choices) == 3:
                    break
        if not choices and not causal:
            return "回答中的部分说法无法从本轮检索到的资料核实，暂时无法确认。"
        return reason + "".join("\n\n> " + quote for _, quote in sorted(choices))
    return ""
