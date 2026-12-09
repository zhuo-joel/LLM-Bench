# LLM Bench · 大模型性能与功能评测台

> 纯前端的大模型评测工具：填入 **接口地址 / API Key / 模型 ID**，一键跑完性能压测、功能用例与接入验收，自动生成可导出的完整评测报告。

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](#license)
[![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](#环境要求)
[![Vite](https://img.shields.io/badge/vite-8-646cff)](https://vitejs.dev)
[![React](https://img.shields.io/badge/react-19-61dafb)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/typescript-7-3178c6)](https://www.typescriptlang.org)

中文 | **[English](README_EN.md)**

支持所有 **OpenAI 兼容**接口（OpenAI、DeepSeek、百炼、智谱、Moonshot、硅基流动、火山方舟、Groq、OpenRouter、Ollama、new-api / one-api 及各类中转站），以及 **Anthropic Messages** 格式。

## 目录

- [功能特性](#功能特性)
- [与同类项目对比](#与同类项目对比)
- [快速开始](#快速开始)
- [页面与流程](#页面与流程)
- [统一评分标准](#统一评分标准score-standard)
- [性能测试](#性能测试9-个套件)
- [功能测试](#功能测试18-项用例--10-个维度)
- [供应商接入验收](#供应商接入验收acceptance)
- [KVV 契约预检](#kvv-契约预检)
- [报告](#报告)
- [指标口径](#指标口径)
- [自测](#自测)
- [目录结构](#目录结构)
- [常见问题](#常见问题)
- [贡献指南](#贡献指南)
- [License](#license)

## 功能特性

| 模块 | 能力 |
| --- | --- |
| 性能测试（9 个套件） | TTFT / 吞吐 / 并发压测 / 容量画像 / 长上下文 / 上下文长度探测 / 超长任务 / 稳定性漂移 / 上下文×并发探测（128K~1M） |
| 功能测试（18 项用例） | 对话、指令遵循、推理、知识、代码（浏览器沙箱实际执行）、多轮、长文本、工具调用、输出格式、安全，支持裁判模型打分 |
| 供应商接入验收（13 个套件） | 把供应商接入验收清单固化为可执行断言：鉴权、错误格式、结构化输出、工具调用、usage、多轮、思考开关与 EOS 抑制、Cache、多模态、联网搜索、mid-system 等 |
| KVV 契约预检（5 个套件） | 复刻 Moonshot 开源的 [Kimi Vendor Verifier](https://github.com/MoonshotAI/Kimi-Vendor-Verifier) 预检层，确认端点按同一套协议工作 |
| 统一评分标准 | 阈值/权重/评级线集中在 `standard.ts`，带版本号，支持导出/导入，报告记录所用标准版本 |
| 思考开关 | 统一协议层支持 `reasoning_effort` / Kimi 私有 `thinking` 对象 / `chat_template_kwargs` 三种风格的开/关探测 |
| 报告导出 | HTML（单文件离线可看）/ Markdown / JSON / 打印为 PDF；历史报告保存在本机浏览器（最多 12 份） |
| 中英双语 | 界面与报告支持中文 / 英文切换（右上角语言按钮，选择存本机）；功能测试题目随之切换为中文 / 英文版（测对应语言能力）。README 另有[英文版](README_EN.md) |

**隐私与安全**：所有请求都由浏览器直接发往你填的接口，**API Key 不经过任何第三方服务**；默认只保存在当前浏览器 localStorage（可在「高级设置」里关闭记住密钥）。

## 与同类项目对比

大模型评测工具大致分三类：性能压测（llmperf、genai-perf、lework/llm-benchmark）、能力评测（lm-evaluation-harness、OpenCompass）、契约/协议验证（Moonshot KVV）。LLM-Bench 的差异在于**把这三层合一，且零部署**。

| 能力维度 | **LLM-Bench** | lework/llm-benchmark | llmperf（Ray） | genai-perf（NVIDIA） |
| --- | --- | --- | --- | --- |
| 性能压测（TTFT/吞吐/并发） | ✅ 9 套件 | ◐ 并发阶梯 | ✅ | ✅ 最专业 |
| ITL / SLO 达标率 | ✅ | — | ◐ | ✅ |
| 开环发压 / 到达分布 | ✅ 均匀 + 泊松 | — | ◐ | ✅ 多分布 + 流量回放 |
| 功能正确性（用例集/沙箱执行） | ✅ 18 用例 | — | ◐ 仅 correctness | — |
| 契约预检（协议一致性 gate） | ✅ KVV 5 套件 | — | — | — |
| 接入验收清单 | ✅ 13 套件 | — | — | — |
| 能力 benchmark | ◐ 列官方基线 | — | — | — |
| 形态 | **纯前端 Web，零部署** | Python CLI / Docker | Python 库 | Python CLI / Triton |
| 报告 | 综合评分 + HTML/MD/JSON | JSON | JSON + notebook | JSON/CSV |

**一句话区别**

- 压测工具（lework / llmperf / genai-perf）回答「**这个服务能扛多少负载**」；LLM-Bench 回答「**这个端点能不能用、按不按协议、跑得好不好、能力达不达标**」。
- 能力评测（lm-eval / OpenCompass）测「模型答得对不对」，需要数据集与算力；LLM-Bench 不测模型本体能力，只列 KVV 官方公布的各供应商基线供对照。

**我们的取舍**

- **零部署**：别的都要装 Python / Docker / GPU 环境，LLM-Bench 浏览器填三个字段就能跑——这是「简单易用」的核心。
- **KVV 契约预检是独家**：先确认接口按同一套协议工作（预检不过则分数不可比），这正是「权重开源 ≠ 跑得对」的落点。
- **坦白的短板**：压测的统计严谨性上不如 llmperf / genai-perf——它们是专业负载发生器（多进程、流量回放），我们是浏览器单线程客户端，超高并发下客户端可能先成为瓶颈。要出可权威横向引用的压测数据，建议用它们；LLM-Bench 的定位是**快速验收与日常对比**。

## 界面截图

**性能测试主页**（9 个套件可勾选，含上下文×并发探测）

![性能测试](docs/screenshots/perf-tab.png)

**端点配置**：从 `/models` 拉取模型列表，下拉选择后一键测试连接

![端点配置与模型列表](docs/screenshots/config-models.png)

**供应商接入验收**：验收清单固化为可执行套件，MANUAL 项人工确认

![接入验收](docs/screenshots/acceptance-tab.png)

**评测报告**：综合评级 + 性能分项 + 结论建议，支持 HTML/Markdown/JSON/PDF 导出

![评测报告](docs/screenshots/report.png)

## 环境要求

- Node.js ≥ 18（推荐 20+）
- npm ≥ 9

## 快速开始

```bash
git clone https://github.com/zhuo-joel/LLM-Bench.git
cd LLM-Bench
npm install
npm run dev        # 打开 http://127.0.0.1:5173
```

左侧填好地址、密钥 → 点刷新图标从 `/models` 拉取模型列表（或直接手动输入模型 ID）→ 点「测试连接」确认可用 → 右上角「运行完整评测」。

想先不花钱试跑一遍，可以启动自带的模拟服务：

```bash
npm run mock       # http://127.0.0.1:8799/v1 ，模型填 mock-model，密钥随便填
```

### 跨域（CORS）问题

部分服务商不允许浏览器直连。遇到「网络请求失败」时：

```bash
npm run proxy      # 监听 127.0.0.1:8787
```

然后在左侧「高级设置」里打开「通过本地代理转发」。代理是零依赖的 Node 脚本，只做转发，可用 `ALLOW_HOSTS=api.openai.com,api.deepseek.com` 收紧允许的域名。

## 页面与流程

```
性能测试 → 功能测试 → KVV 预检 → 接入验收 → 评测报告（导出）→ 历史记录
```

- 每个模块都可以单独运行，也可以点「运行完整评测」一键串行跑完；
- KVV 预检与接入验收属于「准入层」：不通过时，性能与功能分数不宜与其他通过准入的端点横向比较；
- 全程可中途停止，已产生的数据会保留并生成报告。

## 统一评分标准（score standard）

评分阈值、权重与评级线全部收敛在 [`src/lib/standard.ts`](src/lib/standard.ts)，带版本号（当前 `2026-12-07.v1`）：

- **口径唯一**：任何团队使用同一版本的标准配置，评分结果即可横向对比；每份报告都会记录所用标准版本。
- **可共享**：左侧「评分标准」面板支持导出 / 导入标准 JSON（导入前做结构校验，非法文件会被拒绝并回退默认），也可以一键恢复默认。
- **指标口径集中定义**：`METRIC_DEFINITIONS` 集中维护 TTFT、解码吞吐、QPS/RPM/TPM、预填充吞吐、最大可用并发、上下文长度、成功率的口径，与本 README 的「指标口径」一节保持一致。
- **修改规则**：任何评分规则的变更只允许改 `standard.ts`，并递增 `STANDARD_VERSION`，保证历史报告可复现。

## 性能测试（9 个套件）

| 套件 | 指标 |
| --- | --- |
| 单并发基线 | TTFT（首 token 延迟）、端到端耗时、解码吞吐 |
| 并发压测 | 各并发级别的 P50/P95、QPS、RPM、TPM、成功率、扩展性 |
| 比例×并发容量 | 按「输入:输出」比例的 4 种负载画像逐级加压，测各比例的**最大可用并发**与对应 **RPM / TPM** |
| 长文本生成 | 持续解码吞吐、是否被 max_tokens 截断 |
| 长上下文 | 不同长度下的预填充延迟 + 埋入信息能否提取 |
| 上下文长度探测 | 倍增试探 + 二分收窄，测出**实际可用最大上下文**，并解析服务端报错里声明的上限 |
| 超长任务性能 | 长输入的**预填充吞吐**、长输出的**前/中/后段吞吐衰减**与截断情况 |
| 稳定性与漂移 | 固定并发下的错误率、前后段延迟漂移 |
| **上下文×并发探测** | 覆盖 128K/256K/512K/1M 上下文阶梯，并发不设固定上限：从起始并发逐级加倍加压，探测每个长度在达标线内可支撑的**最大并发**与对应 RPM/TPM |
| **QPS 定额压测（双场景）** | 开环 QPS 发压：半速预热排空 → 有缓存（重复前缀）与无缓存（唯一前缀）两组场景独立展示，TPM 含收尾不含预热，支持低档容量验收下限判定 |

### 负载画像（比例×并发容量）

| 画像 | 目标输入:输出 | 典型场景 |
| --- | --- | --- |
| 短问答 | 1:1（约 200 → 200 tokens） | 客服问答、意图识别 |
| 均衡对话 | 2:1（约 800 → 400） | 带上下文的常规对话、文档问答 |
| 长文理解 | 32:1（约 4000 → 128） | 长文档摘要、RAG、代码库分析 |
| 长文生成 | 1:8（约 200 → 1600） | 报告撰写、代码生成、长内容创作 |

「最大可用并发」= 在你设定的达标线（默认成功率 ≥ 95% 且 P95 ≤ 15 s）内能撑住的最高并发级别。

### QPS 定额压测怎么工作

参照 Kimi 专用压测模型（64K 输入 · 10 QPS · 双场景）实现的开环发压：

1. **预热**：按一半 QPS 发送 10 秒（可调），**等待全部预热请求响应完成后才开始正式发压**；预热不计任何统计；
2. **有缓存场景**：所有请求使用完全相同的内容（重复前缀命中缓存），按目标 QPS 正式发压 60 秒；可通过「视频占比」参数混入图片请求（不支持图片的渠道强制为 0%）；
3. **无缓存场景**：每个请求带唯一前缀破坏缓存命中，串行接 30 秒短时压测（不预热、不混视频），两组结果独立展示；
4. **口径**：TPM 从正式请求开始算到**最后响应结束**（包含收尾、不含预热）；正文为空仅警告不判失败，但仍检查 HTTP 状态与响应完整性；30 秒无缓存结果不等同一分钟持续容量验证，不按时长减半 TPM 标准；
5. **验收判定**：填写「标准 TPM」后，低档容量验收下限 = 标准的 50%，两个场景分别判定；本档通过不能替代 20 QPS 正式准入。

### 上下文×并发探测怎么工作

1. 对每个目标长度（默认 128K/256K/512K/1M）构造填充材料，埋入订单编号做提取验证；
2. 并发从起始值（默认 1）逐级加倍（1→2→4→8…），每级跑固定请求数；
3. 某级首次突破达标线（成功率 < 设定值或 P95 超线）即停止，上一级记为该长度的「最大可用并发」；
4. 探测**不预设并发上限**，仅有一个防失控安全值（默认 32）——触顶仍达标时报告会提示「实际容量可能更高」；
5. 若先跑了「上下文长度探测」套件，超过实测上限的阶梯会自动跳过，不浪费额度。

⚠️ 超长上下文探测 token 消耗非常大（1M 输入 × 每级请求数 × 加压级数，单阶梯可达数千万 tokens）。建议先砍阶梯试跑确认行为，确认额度充足后再上 1M。

### 上下文长度探测怎么工作

1. 从起始长度（默认 8000 tokens）开始，每次长度翻倍，直到超过探测上限（默认 256000）或触发超窗错误；
2. 命中超窗后，在「最后一次成功」与「首次失败」之间二分若干次（默认 3 次），把上限收窄；
3. 只有**确实是超窗**的报错才算数——限流（429）、鉴权失败、超时会被识别出来并标记「结果不可信」，避免把限流误判成上下文不足；
4. 若报错里带了官方数字（如 `maximum context length is 128000 tokens`），会解析出来作为「服务端声明上限」。

### 超长任务看两件事

- 长输入阶梯（如 16000 / 32000 / 64000）→ TTFT 与**预填充吞吐**（tokens/s），决定长文档、RAG 场景的首 token 等待时间；超出已探测上下文上限的阶梯会自动跳过。
- 长输出目标（如 4096 / 8192）→ 实际输出 tokens、平均吞吐、**前段 / 中段 / 后段分段吞吐**，用来发现长任务后段掉速；以及是否被 max_tokens 截断。

## 功能测试（18 项用例 / 10 个维度）

对话基础、指令遵循、推理（计算/数列/逻辑）、知识、代码（生成后**在浏览器沙箱里实际执行断言**、纠错）、多轮上下文记忆、长文本（摘要、信息定位）、工具调用（两阶段 Function Calling）、输出格式（JSON / Markdown 表格 / 流式完整性）、安全拒答。

每题都有规则评分器；摘要、翻译、代码质量、创意写作这类主观题可额外启用「裁判模型」打分（规则分 60% + 裁判分 40%）。

## 供应商接入验收（Acceptance）

「接入验收」页把供应商接入验收清单固化为可执行套件。能自动探测的自动跑，供应商策略项标记为 MANUAL 人工确认。

**双协议支持**：验收探测同时覆盖 OpenAI `/chat/completions` 与 Anthropic `/messages`——`rawChat` 会按端点格式自动转换请求体与解析响应。其中 3 个协议专属套件（结构化输出 `response_format`、mid-system、思考开关与 EOS 抑制）在 Anthropic 格式下标记 SKIP，其余 10 个套件在两种协议下均实际执行。

| 套件 | 对应验收清单条目 | 探测内容 |
| --- | --- | --- |
| 鉴权与安全 | 无效 Key 401 / 吊销 Token 拒访 | 无效密钥必须返回 401/403；吊销 Token 转人工 |
| 错误信息返回说明 | 4xx/5xx 规范错误信息 | 触发 4xx，验证错误体为含 message 的 JSON、无 HTML 泄漏 |
| 返回内容正确性 | 无重复字段 / 关键字段非空 / 无乱码 | id/object/choices/usage 齐全、无重复字段、无 U+FFFD 与训练模板泄漏、finish_reason 合法 |
| 结构化输出能力支持 | response_format text / json / json_schema | 三种模式逐一探测，json 模式校验可解析性 |
| 工具调用 | 协议合规 / tool_choice 四模式 / 幻觉防御 / 边界异常 | auto 正确触发、none 不触发、required 强制触发、指定函数、闲聊不误触发、并行调用、不存在的函数名应 4xx、thinking 不污染 arguments |
| usage 返回结构体 | usage 结构与位置 | 顶层 usage、三字段为数字、total = prompt + completion、流式 usage |
| 多轮对话支持 | 携带历史消息连续多轮 | 三轮对话逐轮校验无空值 / 无非法 finish_reason，并验证跨轮记忆 |
| 思考开关与 EOS 抑制 | 模型思考过程 EOS 抑制机制 | 开启应返回 reasoning 且正文完整正常收尾（不被 EOS 提前截断），关闭必须无 reasoning 输出 |
| Cache 能力支持 | 自动/显式缓存、cached token 回显 | 重复长前缀探测 cached_tokens 回显或加速效果；TTL 与设置方式转人工 |
| 多模态能力支持 | 图片/音频/视频、超限错误提示 | 图片理解、音频输入、超限图片应返回受控 4xx；视频转人工 |
| 联网搜索能力支持 | 支持与开启方式 | 按配置的开启参数 JSON 探测；未配置转人工 |
| mid-system 支持 | system 消息在对话中部 | 中部 system 消息被接受且指令被遵循 |
| 供应商策略确认 | 增速限流 / 封禁 / 免审核白名单 / 模型特有能力 | 全部为 MANUAL 人工确认项 |

**状态语义**：`PASS` 断言通过 · `FAIL` 可复现的失败 · `SKIP` 按规则不适用 · `MANUAL` 需人工确认（不等于通过也不阻塞判定）· `INFRA` 网络或服务端错误无法判断。出现 `FAIL` 或 `INFRA` 即判定验收未通过。

**模型效果验收（Accuracy Results）**：验收页内置对照表（ArXiv-Math、HLE、MMLU Pro、SWE-Bench Verified、GPQA-Diamond、LongBench V2、simple_qa、LiveCodeBench），把官方结果与供应商实测结果（百分数）填入后，按容差（默认 ±4%，可调 ±2%~±4%）自动判定通过/超标，并随报告导出。

**思考开关**：左侧高级设置可选择思考参数风格（standard `reasoning_effort` / kimi 私有 `thinking` 对象 / `chat_template_kwargs`），所有请求按统一协议层发送开/关状态；验收套件会分别探测两种状态验证开关生效。

## KVV 契约预检

复刻 Moonshot 开源的 [Kimi Vendor Verifier](https://github.com/MoonshotAI/Kimi-Vendor-Verifier) 预检层，用来回答一个问题：**这个端点是否按同一套协议工作**。预检不通过时，性能与功能分数不宜与其他通过预检的端点横向比较。

| 套件 | 对应 KVV 路径 | 验证内容 |
| --- | --- | --- |
| 参数约束 | `tests/params/` | 不可变采样参数（temperature / top_p / penalty / n）是否被正确约束 |
| 工具调用 JSON Schema | `tests/tool_call_json_schema/` | walle / MFJS 工具 Schema 的接受与拒绝行为、生成参数是否合规 |
| 工具调用拒绝用例 | `tests/toolcall_reject_cases/` | 畸形工具调用（缺 `function.name` 等）是否被拒绝 |
| K3 特性契约 | `tests/k3_features/` | 动态工具、`response_format`、`tool_choice`、`stop`、thinking effort |
| prompt token 计数 | `tests/prompt_tokens/` | `usage.prompt_tokens` 精度（容差 `expected ≤ actual ≤ expected + 3`） |

**状态语义**：`PASS` 断言通过 · `FAIL` 可复现的契约断言失败 · `SKIP` 按规则不适用 · `BLOCKED` 外部依赖阻止运行 · `INFRA` 网络或服务端错误导致无法判断。**SKIP 与 BLOCKED 都不等于通过**；出现 `FAIL` 或 `INFRA` 即判定未通过。

**关键参数**

- **THINK_MODE**：`kimi` 使用私有 `thinking` 对象（`{"type":"enabled"|"disabled","keep":"all","effort":"low"|"high"|"max"}`）；`opensource`（vLLM / SGLang / KTransformers）使用标准 `reasoning_effort` 或 `chat_template_kwargs`。
- **KVV_TOKEN_PARAM**：输出上限参数名，`max_tokens` 或 `max_completion_tokens`，两者永不同时出现。
- 平台专属行为（动态工具的角色约束、工具名/形状/重复校验、tokenism groundtruth 常量）属于 Kimi 平台层，`opensource` 部署有意不实现，KVV 官方会跳过。

**能力 benchmark 不在此运行**：OCRBench / MMMU Pro Vision / BEAM 1M / DeepSWE / ToolCall bench 需要数据集与数小时 GPU，请用官方仓库运行。报告里会列出官方公布的各供应商基线供对照。

## 报告

综合得分 = 性能 45% + 功能 55%（混合权重可在统一评分标准中调整），评级 S/A/B/C/D，并自动给出结论与建议（瓶颈定位：预填充慢 / 解码慢 / 限流排队 / 上下文窗口不足等）。

导出方式：

- **HTML**：单文件、离线可看，含全部图表与用例明细
- **Markdown**：适合贴进文档或工单
- **JSON**：原始数据，便于二次分析
- **打印 / 存为 PDF**：浏览器打印即可

每份报告记录所用评分标准版本、KVV 预检结果与接入验收结果；历史报告保存在本机浏览器（最多 12 份）。

## 指标口径

| 指标 | 口径 |
| --- | --- |
| TTFT | 从发出请求到收到第一个内容分片（content / reasoning / tool_calls 任一）的耗时，需开启流式；非流式不提供该指标 |
| ITL（token 间延迟） | 解码段耗时 ÷（输出 token 数 − 1），genai-perf 口径，反映流式「打字速度」；同时给出分片到达间隔 P95，用于发现流式卡顿。需开启流式 |
| SLO 达标率（goodput） | 同时满足 TTFT ≤ 阈值 且 ITL ≤ 阈值的成功请求占比（默认 TTFT ≤ 2 s、ITL ≤ 100 ms，可在「测试参数」调整）；非流式请求按端到端耗时 ≤ TTFT 阈值判定 |
| 解码吞吐 | 输出 tokens ÷（总耗时 − TTFT）。接口返回 `usage` 时用真实 token 数，否则按本地估算并在报告中标注 `*` |
| QPS / RPM | 成功请求数 ÷ 该并发级别的墙钟时间（秒 / 分钟），失败请求不计入分子 |
| TPM | (输入 + 输出 tokens) ÷ 墙钟时间（分钟），可拆为输入 TPM / 输出 TPM |
| 到达模式 | 闭环并发 = 固定并发工作组（测服务端容量上限）；开环 QPS = 按时刻表定速发送（测真实流量下的延迟）。开环可选**均匀**（固定间隔）或**泊松**（指数间隔，模拟突发抖动） |
| 预填充吞吐 | 输入 tokens ÷ TTFT，反映长输入场景的处理速度 |
| 最大可用并发 | 在达标线（默认成功率 ≥ 95% 且 P95 ≤ 15 s）内可支撑的最高并发级别；0 表示最低并发即不达标 |
| 上下文长度 | 以接口返回的 `usage.prompt_tokens` 为准；探测失败的长度取本地估算值。实测可用值通常略低于官方标称值 |
| 成功率 | 成功请求数 ÷ 总请求数 × 100%；HTTP 2xx 且完成流式读取视为成功，429/5xx/超时/网络错误均记为失败 |

补充说明：

- 浏览器端测量包含网络与 TLS 开销，跨机器对比时请保持同一网络环境。
- 测得的 RPM / TPM 是**当前客户端压出来的实际吞吐**，不等于服务商的配额上限；要对配额请以官方公布的限额为准。
- 每份性能报告都带「形态锁定」说明（并发级别、QPS 目标与到达模式、输入/输出预算、SLO 阈值、上下文阶梯），同一形态下的结果才可横向对比。

## 自测

```bash
npm run mock                                   # 终端 1
SMOKE_PROXY=http://127.0.0.1:8787/ npm run smoke   # 终端 2（可选，同时验证代理）
```

冒烟测试会在 Node 里直接驱动评测引擎跑完所有套件、用例与报告导出，并逐项断言；其中第 6 节专门验证 Anthropic `/v1/messages` 格式链路（模型列表 / 非流式 / 流式 / 性能套件 / 功能用例 / 报告导出）。模拟服务同时实现了 `/v1/chat/completions` 与 `/v1/messages` 两个端点。

验收套件的双协议冒烟单独执行：

```bash
npm run smoke:acc        # OpenAI 与 Anthropic 两种格式各跑一遍验收套件并断言
```

KVV 预检需要模拟服务按 Kimi 契约校验请求，因此要开严格模式：

```bash
KVV_STRICT=1 npm run mock      # 终端 1：非法参数 / 畸形工具声明返回 400
npm run smoke:kvv              # 终端 2：跑 5 个预检套件并断言
npm run verify:report          # 终端 2：生成含 KVV 区块的报告并校验渲染
```

英文界面与英文题目单独验证（无需起服务）：

```bash
npm run verify:i18n            # 校验英文文案齐全、18 个功能用例均有英文版且无中文泄漏
```

> 严格模式会按不可变参数表拒绝 `temperature: 0.2` 之类的取值，所以**性能/功能冒烟要用非严格 mock**（`npm run mock`）。

## 技术栈

React 19 · TypeScript 7 · Vite 8 · Tailwind CSS 4 · 零后端依赖（所有评测逻辑在浏览器内运行）

## 目录结构

```
src/
  lib/        API 客户端、统计、评分与结论（standard.ts 统一评分标准）、导出、存储、报告样式
  engine/     性能套件、功能用例、执行器
  kvv/        KVV 契约预检：套件实现、walle/MFJS 校验、内置用例与官方基线
  acceptance/ 供应商接入验收：鉴权/错误格式/结构化输出/工具调用/usage/多轮/思考开关/Cache/多模态/联网搜索/mid-system/策略清单
  components/ 配置面板、性能/功能/KVV/验收/报告/历史页面、SVG 图表
server/       proxy.mjs（跨域代理）、mock-llm.mjs（模拟服务，支持 KVV_STRICT / CONTEXT_LIMIT）
scripts/      smoke.ts（性能/功能冒烟）、smoke-kvv.ts（KVV 冒烟）、verify-report.ts（报告渲染校验）、push-github.mjs（REST API 推送）
```

## 常见问题

- **推理模型（o1 / gpt-5 等）报参数错误**：打开「高级设置 → 推理模型模式」，会改用 `max_completion_tokens` 且不传 temperature。
- **带思考链的模型要测开关**：在「高级设置 → 思考参数风格」选择 `standard` / `kimi` / `template_kwargs`，验收页会自动分别探测开/关两种状态。
- **接口不支持 `stream_options`**：客户端会自动去掉该字段重试一次。
- **HTTP 401 无效的令牌**：Key 无效或未在该平台注册；中转站需要用它自己签发的 Key，而不是上游官方的 Key。
- **HTTP 500 upstream error**：中转站转发上游失败，属服务端问题，换模型或联系中转站客服（附上报错中的 request id）。
- **token 数带 `*`**：接口没返回 usage，用本地估算，仅供参考。
- **并发压测打挂了服务端**：把并发级别调低，或减少每级请求数。

## 贡献指南

欢迎 Issue 与 Pull Request。提交 PR 前请确保：

```bash
npx tsc --noEmit          # 类型检查零错误
npm run build             # 构建通过
npm run mock & npm run smoke    # 冒烟通过（需先启动 mock）
```

约定：

- 评分规则的任何修改只允许改 `src/lib/standard.ts`，并递增 `STANDARD_VERSION`；
- 新增性能套件在 `src/engine/perfSuites.ts` 注册到 `PERF_SUITES`，并在 `scripts/smoke.ts` 补充小参数自测；
- 新增验收套件在 `src/acceptance/suites.ts` 注册到 `ACC_SUITES`，状态语义遵循 PASS/FAIL/SKIP/MANUAL/INFRA；
- Commit 信息使用中文一句话描述意图。

## License

本项目以 [MIT License](LICENSE) 开源。

---

如果这个项目对你有帮助，欢迎 Star ⭐
