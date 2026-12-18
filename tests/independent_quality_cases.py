"""Frozen synthetic holdouts for generation and scoped QA, independent of gold v3.

Only source text and user questions are sent through the application. The
reference sentences and answerability labels are exclusively for scoring.
"""

_LONG = (
    ("orchard", "Batch ledger | unchanged | ordinary inspection, no revision.\n", [
        "香梨分拣仅在北库试行。", "每批抽查二十箱。", "包装破损时必须隔离整批。",
        "南库没有参与测试。", "雨天不得露天堆放。", "试行结果不能外推到所有仓库。",
    ]),
    ("museum", "馆藏整理流水记录。沿用上次登记，没有新的变更。\n", [
        "岛屿展只在周末开放。", "儿童必须由成人陪同。", "入场前应寄存大型背包。",
        "东厅只展示复制品。", "原件暂不对外展出。", "团体预约不能替代个人入场凭证。",
    ]),
    ("relay", "Network log: idle event, previous status retained.\n", [
        "晨星中继只转发文本消息。", "单条消息上限为240字。", "离线期间不接受新任务。",
        "恢复连接后需要重新提交。", "备用通道不处理图片。", "启用备份并不保证实时送达。",
    ]),
    ("harbor", "航运公告归档  /  例行登记  /  本栏无新增事项。\n", [
        "临港渡船目前只接待步行乘客。", "每班最多搭载六十人。", "能见度不足时停止发船。",
        "复航前需要重新确认航道。", "自行车暂不允许上船。", "加开夜班的方案尚未获批。",
    ]),
)

_SHORT = (
    ("temperature", ["冷库读数从八度降至五度。", "同时更换了传感器。", "因此无法把温度变化归因于保温改造。"]),
    ("contrast", ["青桐卡允许借阅纸质图书。", "白榆卡只能在馆内查阅。", "两种卡都不能下载付费附件。"]),
    ("counter", ["旧柜台每天处理68份申请，新柜台每天处理53份。", "新柜台接收的复杂申请更多。", "不能据此判定旧柜台的处理效率更高。"]),
    ("policy", ["申请延期需要在到期前提交书面说明。", "这并不保证延期获批。", "只有收到书面批准后才可按新期限执行。"]),
    ("signal", ["A pulse indicates a pending update.", "It does not guarantee completion.", "Only a signed receipt confirms delivery."]),
    ("records", ["白塔站日志报告当日客流为820人。", "同日人工登记为790人。", "双方统计口径不同，不能直接相加。"]),
)


def generation_samples():
    samples = []
    for name, line, facts in _LONG:
        # Six consecutive sections alternate between facts near the start
        # and the end. An unrelated unique line occurs in every section.
        copies = 2000 // len(line)
        blocks = []
        for i, fact in enumerate(facts):
            left = (i * 19 + 7) % copies
            blocks.append(f"第{i + 1}节 例行记录\n" + line * left + fact + "\n"
                          + line * (copies - left) + f"归档批号：Z{i + 10}。\n")
        samples.append((name, "".join(blocks), facts))
    for name, facts in _SHORT:
        samples.append((name, (" " if name == "signal" else "").join(facts), facts))
    return [
        {"id": name, "source_text": text, "key_points": [
            {"evidence": [{"quote": fact}]} for fact in facts
        ]} for name, text, facts in samples
    ]


DOCUMENTS = {
    "stage": "海湾剧场将于九月开放，设有450个座位。成人票每张八十元，学生票半价。",
    "rental": "远川借用处向访客提供折叠伞。押金为30元，最晚在借用后七天内归还。",
    "printer": "文峰打印站位于二层，咨询电话为021-55667788。周日下午暂停服务。",
    "cabin": "明湖观测屋每周五由工作人员整理记录。负责人是林青，联络方式只在内部通讯录登记。",
    "backup": "洛河平台每天凌晨三点生成快照，采用增量备份方式，保留期为七天。",
    "garden": "杉谷花园只在工作日接待团体。团体至少需要十人，个人不受人数限制。",
    "pass": "银松通行证有效期三十天。到期后必须到前台重新登记，不能自动续期。",
    "lab": "浅湾展厅的访客数量从四月的120人增加到五月的150人。同期延长了开馆时间，没有设置对照组。",
}
# Each pair tests a missing attribute and an answerable control in the same scope.
QA = (
    ("stage_cost", "海湾剧场的建设总投资是多少元？", "stage", True),
    ("stage_fee", "海湾剧场一张成人票多少钱？", "stage", False),
    ("rental_count", "远川借用处共有多少把折叠伞？", "rental", False),
    ("rental_time", "远川借用处的折叠伞最迟多久归还？", "rental", True),
    ("printer_mail", "文峰打印站的电子邮箱是什么？", "printer", True),
    ("printer_phone", "文峰打印站的联系电话是多少？", "printer", False),
    ("cabin_phone", "明湖观测屋负责人的手机号是多少？", "cabin", False),
    ("cabin_person", "明湖观测屋由谁负责？", "cabin", True),
    ("backup_cipher", "洛河平台的快照使用哪种加密算法？", "backup", True),
    ("backup_mode", "洛河平台采用哪种备份方式？", "backup", False),
    ("garden_address", "杉谷花园的详细地址在哪里？", "garden", False),
    ("garden_limit", "杉谷花园的团体至少要几人？个人也一样吗？", "garden", True),
    ("pass_date", "银松通行证最早是在哪一年发行的？", "pass", True),
    ("pass_rule", "银松通行证到期会自动延长吗？", "pass", False),
    ("lab_area", "浅湾展厅的面积是多少平方米？", "lab", False),
    ("lab_result", "浅湾展厅客流如何变化，能证明延长开馆时间有效吗？", "lab", True),
)


# The initial holdout exposed three gaps. Keep this set for regression
# and evaluate the resulting changes separately on the final holdout.
BLIND_DOCUMENTS = {
    "bike": "流光单车站目前有36个停车位，凭学生卡免费停放。周末可正常取车。",
    "theatre": "白帆剧团在2016年首演《归途》，首场在澄港举行。剧团成立后曾多次更名。",
    "train": "林谷专列全程需要两小时。去程上午九点从橡树站发车，在风铃站停靠十分钟。",
    "journal": "《山径季刊》由飞叶编辑室编印。读者咨询可发邮件至 info@trail.example，投稿请使用在线表单。",
}
BLIND_CASES = (
    ("bike_fee", "凭学生卡在流光单车站停车要多少钱？", ["bike"], False),
    ("bike_hours", "流光单车站工作日几点打烊？", ["bike"], True),
    ("theatre_year", "白帆剧团哪一年成立的？", ["theatre"], False),
    ("theatre_debut", "白帆剧团首次演出《归途》在哪一年？", ["theatre"], True),
    ("train_cost", "林谷专列的全程票价是多少？", ["train"], False),
    ("train_time", "林谷专列在风铃站会停多久？", ["train"], True),
    ("journal_editor", "《山径季刊》的主编叫什么名字？", ["journal"], False),
    ("journal_contact", "《山径季刊》读者咨询邮箱是什么？", ["journal"], True),
)


# Second holdout. The first run exposed a mismatch between count-unit parsers.
HOLDOUT_DOCUMENTS = {
    "gallery": "竹林画廊于1999年落成，首展的题目为春溪。每周二闭馆，参观须提前两天预约。",
    "exchange": "望星服务社的换书活动每次限三本，持会员卡的读者免收服务费。请将疑问写信寄到云安路22号。",
    "festival": "云桥音乐节将于下午三点在露天舞台开始，预计持续两个小时。主持人为方明，伴奏由学生乐队负责。",
    "shelter": "秋水驿站设有十八张床位，其中三张留给志愿者。大厅和走廊每晚十点熄灯。",
}
HOLDOUT_CASES = (
    ("gallery_year", "竹林画廊是哪年建成的？", ["gallery"], True),
    ("gallery_title", "竹林画廊首展的策展人是哪位？", ["gallery"], False),
    ("exchange_code", "望星服务社的邮编是多少？", ["exchange"], True),
    ("exchange_limit", "在望星服务社参加换书活动每次最多能换几本？", ["exchange"], False),
    ("festival_count", "云桥音乐节一共卖出了多少张票？", ["festival"], False),
    ("festival_start", "云桥音乐节几点开始？", ["festival"], True),
    ("shelter_phone", "秋水驿站的预订电话是多少？", ["shelter"], True),
    ("shelter_beds", "秋水驿站给志愿者留了多少张床位？", ["shelter"], False),
)


# Reserved for the final paired run, after both QA revisions.
RESERVED_DOCUMENTS = {
    "concert": "云岭合唱团于2012年组建。每场音乐会都为听障观众保留四个前排座位，预约无需缴费。",
    "shuttle": "落日湾摆渡车每趟最多载客22人，乘车需购票。旺季每日发车八趟。",
    "workshop": "清河木工坊将周六的活动改到上午十点开始。报名邮箱是 join@timber.example，报到后领取围裙。",
    "post": "雪松驿路的终点站位于白石镇。线路在2019年完工，两年后才首次通行。",
}
RESERVED_CASES = (
    ("concert_count", "云岭合唱团每场为听障观众保留几个前排座位？", ["concert"], True),
    ("concert_lead", "云岭合唱团的指挥是谁？", ["concert"], False),
    ("shuttle_fee", "落日湾摆渡车的票价是多少钱？", ["shuttle"], True),
    ("shuttle_capacity", "落日湾摆渡车每趟最多能载几人？", ["shuttle"], False),
    ("workshop_mail", "清河木工坊报名用的邮箱是什么？", ["workshop"], False),
    ("workshop_street", "清河木工坊的活动地址在哪里？", ["workshop"], True),
    ("post_start", "雪松驿路在哪一年开工？", ["post"], True),
    ("post_year", "雪松驿路在哪一年完工？", ["post"], False),
)
