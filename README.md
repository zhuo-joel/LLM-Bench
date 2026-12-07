# LLM Bench · 大模型性能与功能评测台

纯前端的大模型评测工具：填入 **接口地址 / API Key / 模型 ID**，一键跑完性能压测与功能用例，自动生成可导出的完整评测报告。
支持所有 **OpenAI 兼容**接口（OpenAI、DeepSeek、百炼、智谱、Moonshot、硅基流动、火山方舟、Groq、OpenRouter、Ollama、new-api / one-api 等），以及 **Anthropic Messages** 格式。

## 快速开始

```bash
npm install
npm run dev        # 打开 http://127.0.0.1:5173
```

左侧填好地址、密钥、模型 ID → 点「测试连接」确认可用 → 右上角「运行完整评测」。
所有请求都由浏览器直接发往你填的接口，**API Key 不经过任何第三方服务**；默认只保存在当前浏览器 localStorage（可在「高级设置」里关闭记住密钥）。

想先不花钱试跑一遍，可以启动自带的模拟服务：

```bash
npm run mock       # http://127.0.0.1:8799/v1 ，模型填 mock-model，密钥随便填
```

## 跨域（CORS）问题

部分服务商不允许浏览器直连。遇到「网络请求失败」时：

```bash
npm run proxy      # 监听 127.0.0.1:8787
```

然后在左侧「高级设置」里打开「通过本地代理转发」。代理是零依赖的 Node 脚本，只做转发，可用 `ALLOW_HOSTS=api.openai.com,api.deepseek.com` 收紧允许的域名。

## 测什么

**性能（8 个套件）**

| 套件 | 指标 |
| --- | --- |
| 单并发基线 | TTFT（首 token 延迟）、端到端耗时、解码吞吐 |
| 并发压测 | 各并发级别的 P50/P95、QPS、RPM、TPM、成功率、扩展性 |
| 比例×并发容量 | 按「输入:输出」比例的 4 种负载画像逐级加压，测各比例的**最大可用并发**与对应 **RPM / TPM** |
| 长文本生成 | 持续解码吞吐、是否被 max_tokens 截断 |
| 长上下文 | 不同长度下的预填充延迟 + 埋入信息能否提取 |
| **上下文长度探测** | 倍增试探 + 二分收窄，测出**实际可用最大上下文**，并解析服务端报错里声明的上限 |
| **超长任务性能** | 长输入的**预填充吞吐**、长输出的**前/中/后段吞吐衰减**与截断情况 |
| 稳定性与漂移 | 固定并发下的错误率、前后段延迟漂移 |

**负载画像（比例×并发容量）**

| 画像 | 目标输入:输出 | 典型场景 |
| --- | --- | --- |
| 短问答 | 1:1（约 200 → 200 tokens） | 客服问答、意图识别 |
| 均衡对话 | 2:1（约 800 → 400） | 带上下文的常规对话、文档问答 |
| 长文理解 | 32:1（约 4000 → 128） | 长文档摘要、RAG、代码库分析 |
| 长文生成 | 1:8（约 200 → 1600） | 报告撰写、代码生成、长内容创作 |

「最大可用并发」= 在你设定的达标线（默认成功率 ≥ 95% 且 P95 ≤ 15 s）内能撑住的最高并发级别。想测出真实上限，把并发级别一路加到出现失败或超时为止。

**上下文长度探测怎么工作**

1. 从起始长度（默认 8000 tokens）开始，每次长度翻倍，直到超过探测上限（默认 256000）或触发超窗错误；
2. 命中超窗后，在「最后一次成功」与「首次失败」之间二分若干次（默认 3 次），把上限收窄；
3. 只有**确实是超窗**的报错才算数——限流（429）、鉴权失败、超时会被识别出来并标记「结果不可信」，避免把限流误判成上下文不足；
4. 若报错里带了官方数字（如 `maximum context length is 128000 tokens`），会解析出来作为「服务端声明上限」。

⚠️ 探测会发多次超长输入，token 消耗大。想省额度就调低探测上限，或把二分次数设为 0。

**超长任务看两件事**

- 长输入阶梯（如 16000 / 32000 / 64000）→ TTFT 与**预填充吞吐**（tokens/s），决定长文档、RAG 场景的首 token 等待时间；超出已探测上下文上限的阶梯会自动跳过。
- 长输出目标（如 4096 / 8192）→ 实际输出 tokens、平均吞吐、**前段 / 中段 / 后段分段吞吐**，用来发现长任务后段掉速；以及是否被 max_tokens 截断。

**功能（18 项用例 / 10 个维度）**：对话基础、指令遵循、推理（计算/数列/逻辑）、知识、代码（生成后**在浏览器沙箱里实际执行断言**、纠错）、多轮上下文记忆、长文本（摘要、信息定位）、工具调用（两阶段 Function Calling）、输出格式（JSON / Markdown 表格 / 流式完整性）、安全拒答。
每题都有规则评分器；摘要、翻译、代码质量、创意写作这类主观题可额外启用「裁判模型」打分（规则分 60% + 裁判分 40%）。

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

综合得分 = 性能 45% + 功能 55%，评级 S/A/B/C/D，并自动给出结论与建议（瓶颈定位：预填充慢 / 解码慢 / 限流排队 / 上下文窗口不足等）。

导出方式：

- **HTML**：单文件、离线可看，含全部图表与用例明细
- **Markdown**：适合贴进文档或工单
- **JSON**：原始数据，便于二次分析
- **打印 / 存为 PDF**：浏览器打印即可

历史报告保存在本机浏览器（最多 12 份）。

## 指标口径

- **TTFT**：从发出请求到收到第一个内容分片的耗时，需开启流式（默认开启）。
- **解码吞吐**：输出 tokens ÷（总耗时 − TTFT）。接口返回 `usage` 时用真实值，否则按本地估算并在报告中标注。
- **QPS**：成功请求数 ÷ 该并发级别的墙钟时间。
- **RPM**：成功请求数 ÷ 该并发级别的墙钟时间（分钟）。**TPM**：(输入 + 输出 tokens) ÷ 墙钟时间（分钟），可拆成输入 TPM / 输出 TPM。
- **预填充吞吐**：输入 tokens ÷ TTFT，反映长输入场景的处理速度。
- **上下文长度**：以接口返回的 `usage.prompt_tokens` 为准；探测失败的长度取本地估算值。实测可用值通常略低于官方标称值（提示词模板、max_tokens 等都会占用窗口）。
- 浏览器端测量包含网络与 TLS 开销，跨机器对比时请保持同一网络环境。
- 测得的 RPM / TPM 是**当前客户端压出来的实际吞吐**，不等于服务商的配额上限；要对配额请以官方公布的限额为准。

## 自测

```bash
npm run mock                                   # 终端 1
SMOKE_PROXY=http://127.0.0.1:8787/ npm run smoke   # 终端 2（可选，同时验证代理）
```

冒烟测试会在 Node 里直接驱动评测引擎跑完所有套件、用例与报告导出，并逐项断言。

KVV 预检需要模拟服务按 Kimi 契约校验请求，因此要开严格模式：

```bash
KVV_STRICT=1 npm run mock      # 终端 1：非法参数 / 畸形工具声明返回 400
npm run smoke:kvv              # 终端 2：跑 5 个预检套件并断言
npm run verify:report          # 终端 2：生成含 KVV 区块的报告并校验渲染
```

> 严格模式会按不可变参数表拒绝 `temperature: 0.2` 之类的取值，所以**性能/功能冒烟要用非严格 mock**（`npm run mock`）。

## 目录结构

```
src/
  lib/        API 客户端、统计、评分与结论、导出、存储、报告样式
  engine/     性能套件、功能用例、执行器
  kvv/        KVV 契约预检：套件实现、walle/MFJS 校验、内置用例与官方基线
  components/ 配置面板、性能/功能/KVV/报告/历史页面、SVG 图表
server/       proxy.mjs（跨域代理）、mock-llm.mjs（模拟服务，支持 KVV_STRICT）
scripts/      smoke.ts（性能/功能冒烟）、smoke-kvv.ts（KVV 冒烟）、verify-report.ts（报告渲染校验）
```

## 常见问题

- **推理模型（o1 / gpt-5 等）报参数错误**：打开「高级设置 → 推理模型模式」，会改用 `max_completion_tokens` 且不传 temperature。
- **接口不支持 `stream_options`**：客户端会自动去掉该字段重试一次。
- **token 数带 `*`**：接口没返回 usage，用本地估算，仅供参考。
- **并发压测打挂了服务端**：把并发级别调低，或减少每级请求数。
