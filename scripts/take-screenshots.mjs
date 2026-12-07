// README 截图脚本：截取性能主页 / 接入验收页 / 配置面板（模型下拉+连接成功）/ 报告页
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const ROOT = '/Users/duzhuo/WorkBuddy/2026-12-07-22-00-50/LLM-Bench';
const OUT = resolve(ROOT, 'docs/screenshots');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

// 1) 性能测试主页
await page.goto('http://127.0.0.1:5173');
await page.waitForTimeout(1800);
await page.screenshot({ path: `${OUT}/perf-tab.png` });
console.log('✓ perf-tab.png');

// 2) 接入验收页
await page.getByText('接入验收', { exact: false }).first().click();
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/acceptance-tab.png` });
console.log('✓ acceptance-tab.png');

// 3) 配置面板：填入 mock 端点 → 拉取模型 → 测试连接 → 展开模型下拉
await page.getByText('性能测试', { exact: false }).first().click();
await page.waitForTimeout(600);
await page.fill('input[placeholder="https://api.openai.com/v1"]', 'http://127.0.0.1:8799/v1');
await page.fill('input[type="password"]', 'sk-mock-demo');
await page.click('button[title="从 /models 接口拉取可用模型"]');
await page.waitForTimeout(2000);
await page.getByText('测试连接', { exact: false }).first().click();
await page.waitForTimeout(2000);
await page.click('button[title="选择已获取的模型"]');
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/config-models.png` });
console.log('✓ config-models.png');

// 4) 报告页（smoke 导出的静态报告）
const page2 = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
await page2.goto('file://' + resolve(ROOT, '示例评测报告.html'));
await page2.waitForTimeout(1200);
await page2.screenshot({ path: `${OUT}/report.png` });
console.log('✓ report.png');

await browser.close();
console.log('全部截图完成 →', OUT);
