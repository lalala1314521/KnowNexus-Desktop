"""Evidence checks for direct factual questions, using delivered excerpts only."""
from dataclasses import dataclass
import re

from app.services import answer_facts


@dataclass(frozen=True)
class EvidenceCheck:
    body: str = ""
    field: str = ""
    decision: str = ""
    answer: str = ""
    dated_clauses: str = ""

    def review(self, question: str, answer: str) -> str:
        return answer_facts.review(question, answer, self.body, _canonical)

    def verify(self, answer: str) -> str | None:
        """Check literal identifiers and amounts before exposing a streamed reply."""
        if not self.field or self.decision:
            return None
        clean = re.sub(r"(?:片段|来源|v)\s*\d+", "", answer)
        body = _canonical(self.body)
        dates = _canonical(self.dated_clauses)
        for value in _LITERAL.findall(_canonical(clean)):
            # A unit price expressed per item also supports the price of one item.
            if self.field == "费用" and re.fullmatch(rf"1[{_COUNT_UNITS}]", value) and "每" + value[1] in body:
                continue
            scope = dates if dates and re.fullmatch(r"\d{4}年", value) else body
            if not re.search(r"(?<![\w@.])" + re.escape(value) + r"(?![\w@.])", scope, re.I | re.ASCII):
                return _missing(self.field)
        return None


_DIGITS = str.maketrans("零〇一二三四五六七八九两", "001234567892")
_COUNT_UNITS = "把件台艘辆份个册名人座张箱套间只所家本"
_UNIT = rf"(?:[万亿]?元|美元|年|[{_COUNT_UNITS}]|平方米|公里|%|％)"
_CHINESE = re.compile(r"[零〇一二三四五六七八九两十百千]+(?=\s*" + _UNIT + ")")


def _integer(match: re.Match) -> str:
    # Only conventional integers. Preserve ambiguous shorthand (一百二)
    # and keep 万/亿 as part of the unit rather than dropping the scale.
    raw = match.group().translate(_DIGITS)
    if raw.isdigit():
        return raw
    if not re.fullmatch(r"(?:[1-9]千)?(?:0?[1-9]百)?(?:0?[1-9]?十)?(?:0?[1-9])?", raw):
        return match.group()
    if re.search(r"[千百][1-9]$|千[1-9]十", raw):
        return match.group()
    value = 0
    for n, unit in re.findall(r"([1-9]?)([千百十])", raw):
        value += int(n or 1) * {"千": 1000, "百": 100, "十": 10}[unit]
    return str(value + (int(raw[-1]) if raw[-1].isdigit() else 0))


def _canonical(value: str) -> str:
    value = _CHINESE.sub(_integer, value.replace("**", ""))
    value = re.sub(r"(?<=\d)[ \t]+(?=" + _UNIT + ")", "", value)
    return re.sub(r"(?<=\d),(?=\d{3}(?!\d))", "", value)


_LITERAL = re.compile(
    r"[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?<!\d)(?:\+?\d[\d -]{4,}\d(?![\d万亿元])|\d+(?:\.\d+)?"
    + _UNIT + ")", re.I | re.ASCII,
)
_AMOUNT = r"(?:\d+(?:\.\d+)?|[零一二三四五六七八九十百千万亿两]+)"
# Field cues are deliberately narrower than topic keywords. A price, a year
# and a telephone number are not interchangeable merely because all are digits.
_YEAR = r"(?<!\d)(?:1[0-9]{3}|20\d\d|21\d\d|[零〇一二三四五六七八九]{4})(?!\d)|\d{1,4}年(?:起|至|建|发|创)"
_YEAR_EVENTS = (
    r"成立|创立|创办|创设|组建|组团|建于|诞生|设立|创建|创始",
    r"首演|首次(?:公?演|上演|登台)|首场演出",
    r"开业|开幕|开馆|开园|对外开放|启用|投入使用",
    r"发行|出版|发布|面世|推出|问世",
    r"竣工|建成|完工|落成",
    r"开工|动工|奠基|始建",
)
_ROLE = re.compile(r"主编|总编|导演|主讲人|法定代表人|创始人|校长|馆长|董事长|总经理")
_FIELDS = (
    ("电子邮箱", r"电子邮(?:箱|件)|邮箱|邮件地址|e-?mail", r"[\w.+-]+@[\w.-]+\.[a-z]{2,}"),
    ("联系电话", r"电话|手机号|联系电话|phone number", r"(?:电话|手机|联系|客服|咨询|热线|拨打|联络|致电|tel|phone)[^。\n]{0,16}\d[\d ()-]{2,}\d|(?<!\d)(?:1[3-9]\d{9}|0\d{2,3}-\d{7,8})(?!\d)"),
    ("邮政编码", r"邮编|邮政编码|postal code|zip code", r"(?<!\d)\d{6}(?!\d)|(?:邮编|邮政编码|postal code|zip code)\s*[:：为是]?\s*[A-Z\d-]{3,}"),
    ("地址", r"(?<!邮件)(?<!邮箱)(?<!网址)(?<!网络)(?<!IP)地址|street address", r"地址|位于|坐落|路\d+号|街道|大道|园区|巷|区.{1,12}号"),
    ("面积", r"面积|多少平(?:方米|米)|占地", r"面积|占地|平米|平方米|公顷|平方公里|亩|㎡|m²"),
    ("年份", r"哪一年|哪年|何年|年份|what year", _YEAR),
    ("具体时刻", r"几点(?:钟)?|具体时刻|what time", r"(?:\d{1,2}|[零一二三四五六七八九十两]+)\s*(?:点(?!位)|时(?!间)|[:：]\d\d)|中午|正午|午夜|全天|通宵|24\s*小时"),
    ("投资金额", r"投资额|总投资|投资金额|投入资金|建设成本", r"投资|造价|建设费|建设成本|投入资金|建设支出"),
    ("采购费用", r"采购(?:价|金额|费|成本|支出)|购置费", r"采购|购置|购入|购买|报价|成交价|购价|无偿|免费"),
    ("费用", r"多少钱|多少元|价格|票价|收费|费用|租金|押金|预算|造价", r"免费|免收|不收费|无偿|[¥￥$]|元|价格|票价|费用|租金|押金|预算|造价"),
    ("加密算法", r"加密(?:算法|方案|方式|技术)|encryption", r"加密|密码算法|\b(?:aes|rsa|chacha20|sm4)\b"),
    ("压缩算法", r"压缩(?:算法|方案|方式|技术)|compression", r"压缩|zlib|gzip|lzma|zstd|deflate"),
    ("负责人", r"谁负责|负责人是谁|由谁管理|谁来管理", r"负责|管理者|主管|主持|负责人|带队|承办"),
)
_QUESTION = re.compile(r"谁|什么|多少|多久|何时|何年|几|哪|请给出|告知|查询|[?？]|\b(?:who|what|how many|where)\b", re.I)
_CONFLICT = re.compile(r"(?:无法|不能|难以)(?:据此|直接)?(?:确定|判定|判断|确认|断定)|记录相互矛盾|尚无定论")


def _missing(field: str) -> str:
    return f"本轮检索到的材料未提供足以确认{field}的依据，暂时无法回答。"


def evidence_text(source: dict) -> str:
    """Use only the delivered excerpt. Keep labels out of the numeric evidence."""
    raw = str(source.get("context_excerpt") or "").strip()
    return re.sub(r"^\[[^\]\n]+\](?:\([^\n]*?\))?[ \t]*\n?", "", raw).strip()


def assess(question: str, sources: list[dict]) -> EvidenceCheck:
    passages = []
    excerpts = []
    for index, source in enumerate(sources, 1):
        raw = evidence_text(source)
        if raw:
            excerpts.append(raw)
            identity = str(source.get("source_version_id") or source.get("source_id")
                           or source.get("url") or source.get("id") or index)
            title = str(source.get("title") or source.get("source_name") or "").splitlines()
            label = title[0][:64] if title and title[0] else f"资料 {index}"
            passages.append(answer_facts.Passage(identity, label, raw))
    body = "\n".join(excerpts)
    if not body:
        return EvidenceCheck(decision="empty", answer="本轮未检索到可用于回答的原文依据，暂时无法判断。")
    conflict = answer_facts.disagreement(question, passages, _canonical) if _QUESTION.search(question) else ""
    if conflict:
        return EvidenceCheck(decision="conflict", answer=conflict)
    schedule = answer_facts.regular_schedule(question, passages)
    if schedule:
        return EvidenceCheck(decision="schedule", answer=schedule)
    if not _QUESTION.search(question):
        return EvidenceCheck(body=body)
    if (re.search(r"最终|确切|哪(?:条|份|个).{0,6}(?:正确|准确|可信)|到底", question)
            and len(excerpts) == 1 and len(body) <= 500 and _CONFLICT.search(body)):
        quote = body.replace("\n", "\n> ")
        return EvidenceCheck(decision="conflict", answer=f"依据现有记录无法确定。\n\n> {quote}")
    # Multi-part, explanatory and derived questions may have partial support,
    # implicit units or a calculable answer. Leave them to synthesis.
    if re.search(r"为什么|为何|如何|怎么|计算|推算|相差|折扣|合计|分别|比较|区别|是否|[？?].+\S", question):
        return EvidenceCheck(body=body)
    fields = [(name, cue) for name, ask, cue in _FIELDS if re.search(ask, question, re.I)]
    roles = _ROLE.findall(question)
    if len(roles) == 1 and re.search(r"谁|哪位|叫什|姓名|名字", question) and not fields:
        title = roles[0]
        fields.append((title, r"主编|总编" if title in {"主编", "总编"} else title))
    elif not fields and not roles:
        # Unlisted titles in direct questions, e.g. “这份报告的撰稿人是谁”.
        role = re.search(r"的([\u4e00-\u9fff]{1,6}(?:人|员|师|长|官|者))是(?:谁|哪位)[？?]?$", question)
        if role:
            title = role[1]
            fields.append((title, re.escape(title.removesuffix("人"))))
    if len(fields) > 1 and fields[-1][0] == "费用" and fields[0][0] in {"投资金额", "采购费用"}:
        fields.pop()
    count = re.search(rf"(?:多少|几)([{_COUNT_UNITS}])", question)
    if count:
        unit = count[1]
        fields.append(("所问数量", _AMOUNT + r"\s*" + unit + r"|总数|数量|总计"))
    if len(fields) != 1:
        return EvidenceCheck(body=body)
    name, cue = fields[0]
    original = body
    if name == "年份":
        # A year for another event is not evidence for the requested date.
        # Check only the clauses that associate a year with the event, so
        # a wrong year in the answer cannot pass on a different paragraph.
        events = [pattern for pattern in _YEAR_EVENTS if re.search(pattern, question)]
        if len(events) == 1:
            body = re.sub(r"((?:^|[。！？\n])\s*(?:于|在)?(?:\d{4}|[〇零一二三四五六七八九]{4})年)[，,]", r"\1 ", body)
            clauses = re.split(r"[。！？!?；;\n，,]", body)
            body = "\n".join(c for c in clauses if re.search(events[0], c) and re.search(cue, c))
    if name in {"采购费用", "投资金额", "费用"}:
        amounts = _AMOUNT + r"\s*(?:[万亿]?元|美元|英镑|欧元|块钱)|免费|免收|无偿|不收费|[¥￥$]\s*\d"
        supported = any(
            re.search(cue, sentence, re.I) and re.search(amounts, sentence, re.I)
            for sentence in re.split(r"(?<=[。！？!?\n])", body)
        )
    else:
        supported = re.search(cue, body, re.I)
    if not supported:
        return EvidenceCheck(field=name, decision="missing", answer=_missing(name))
    return EvidenceCheck(body=original, field=name, dated_clauses=body if name == "年份" else "")
