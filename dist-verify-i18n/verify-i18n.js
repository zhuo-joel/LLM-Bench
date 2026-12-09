// scripts/verify-i18n.ts
globalThis.localStorage = {
	getItem: (k) => k === "llm-bench-lang" ? "en" : null,
	setItem: () => {},
	removeItem: () => {}
};
var failed = 0;
function check(label, ok, detail = "") {
	console.log(`${ok ? "✓" : "✗"} ${label}${detail ? ` —— ${detail}` : ""}`);
	if (!ok) failed++;
}
var { t, getLang } = await import("./assets/i18n-DD6YeSUr.js");
var { FUNC_CASES, localizeCase, casePrompt } = await import("./assets/funcCases-95w6SxDN.js");
var { buildReport } = await import("./assets/runner-Be5LLZ4G.js");
check("当前语言为英文", getLang() === "en", `getLang=${getLang()}`);
check("导航文案为英文", t("nav.perf") === "Performance", t("nav.perf"));
check("性能套件名为英文", t("suite.baseline.name") === "Single-concurrency baseline", t("suite.baseline.name"));
check("验收套件名为英文", t("accSuite.auth-security.name") === "Auth & security", t("accSuite.auth-security.name"));
check("KVV 套件名为英文", t("kvvSuite.params.name") === "Parameter constraints", t("kvvSuite.params.name"));
check("功能维度翻译", t("funcCat.推理") === "Reasoning", t("funcCat.推理"));
check("插值正常", t("perf.requestCount", { n: 5 }) === "5 requests", t("perf.requestCount", { n: 5 }));
var withEn = 0;
var leaks = [];
for (const c of FUNC_CASES) {
	const lc = localizeCase(c);
	if (c.en) withEn++;
	if (lc.name !== c.name || lc.desc !== c.desc) {
		if (/[一-鿿]/.test(lc.name)) leaks.push(`${c.id}.name 仍中文`);
	} else if (!c.en) leaks.push(`${c.id} 缺 en 字段`);
	const p = casePrompt(lc);
	if (c.id !== "translate" && c.id !== "long-needle" && /[一-鿿]/.test(p)) leaks.push(`${c.id}.prompt 含中文`);
}
check("18 个用例均有英文版", withEn === FUNC_CASES.length, `${withEn}/${FUNC_CASES.length}`);
check("用例 name/desc 切到英文且无中文泄漏", leaks.length === 0, leaks.slice(0, 5).join("；") || "无泄漏");
var mt = FUNC_CASES.find((c) => c.id === "multi-turn");
check("多轮用例英文 prompt", localizeCase(mt).turns[0].includes("Tuanzi"), localizeCase(mt).turns[0].slice(0, 50));
check("JSON 用例英文 prompt 期望 John", casePrompt(localizeCase(FUNC_CASES.find((c) => c.id === "instr-json"))).includes("John"));
console.log(failed === 0 ? "\n英文模式验证全部通过" : `\n英文模式验证失败：${failed} 项`);
process.exit(failed === 0 ? 0 : 1);
export {};
