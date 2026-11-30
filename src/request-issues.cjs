const ISSUES = {
  AUTH: ['需要重新登录或认证', 'Codex 请检查本机登录；网关请检查 API Key 和访问权限。修复后可重试。', false],
  ACCESS: ['访问被拒绝', '确认当前账户对该模型或网关的访问权限。', false],
  QUOTA: ['模型额度不足', '检查所用账户的额度或计费状态，恢复额度后再试。', false],
  RATE_LIMIT: ['请求受到限流', '稍后手动重试，避免连续发送。', true],
  NETWORK: ['网络连接失败', '检查网络及当前代理连通性，再手动重试。', true],
  TIMEOUT: ['请求超时', '可以重试，或缩短请求、分步提问。', true],
  MODEL: ['模型或运行配置不可用', '检查模型名称、Codex CLI 路径及配置，再重试。', false],
  VISION: ['当前模型无法接收图片', '选择支持图片的模型并保存设置，再重试。', false],
  CONTEXT: ['对话超出模型上下文限制', '新建题目，只补充相关代码、题意和报错。', false],
  PROTOCOL: ['网关响应协议不匹配', '检查地址、协议和模型设置，再重试。', false],
  SERVICE: ['模型服务暂时不可用', '稍后手动重试。', true],
  INTERRUPTED: ['回答输出中断或不完整', '可重试，或分步索取较短的回答。', true],
  CANCELLED: ['已停止生成', '可以手动重新尝试上一条请求。', true],
  UNKNOWN: ['请求失败，原因尚未确认', '检查模型连接；可手动重试。', true],
};
function issueFromCode(code) {
  const known = Object.hasOwn(ISSUES, code) ? code : 'UNKNOWN';
  const [title, guidance, retryable] = ISSUES[known];
  return { code: known, title, guidance, retryable };
}
class RequestIssue extends Error {
  constructor(code, status) {
    const issue = issueFromCode(code);
    const httpStatus = Number(status);
    super(`${Number.isInteger(httpStatus) && httpStatus >= 100 && httpStatus < 600 ? `HTTP ${httpStatus} · ` : ''}${issue.title}`);
    this.issue = issue;
  }
}
function classifyIssue(error) {
  if (error instanceof RequestIssue) return error.issue;
  // Inspect upstream signals in memory only; return fixed strings, never raw payloads.
  const text = typeof error === 'string' ? error : [error?.code, error?.type, error?.message, error?.codexErrorInfo && JSON.stringify(error.codexErrorInfo), error?.cause?.code].filter(Boolean).join(' ');
  const info = error?.codexErrorInfo;
  const nestedStatus = info && typeof info === 'object' ? info.httpStatusCode || Object.values(info).find(value => value && typeof value === 'object' && value.httpStatusCode)?.httpStatusCode : undefined;
  const status = Number(error?.status || error?.statusCode || nestedStatus || (/HTTP\s+(\d{3})/i.exec(text)?.[1]));
  let code = 'UNKNOWN';
  if (/无法启动 Codex|ENOENT/i.test(text)) code = 'MODEL';
  else if (/insufficient.?quota|usage.?limit|quota|billing|credits|额度|计费/i.test(text)) code = 'QUOTA';
  else if (status === 403) code = 'ACCESS';
  else if (status === 401 || /unauthori[sz]ed|authentication|auth.?required|not.?logged|login.?required|invalid.?api.?key|token.?expired|登录|认证/i.test(text)) code = 'AUTH';
  else if (status === 429 || /rate.?limit|限流/i.test(text)) code = 'RATE_LIMIT';
  else if (/context.?window|context.?length|上下文.*限制/i.test(text)) code = 'CONTEXT';
  else if (/timeout|timed.?out|超时/i.test(text)) code = 'TIMEOUT';
  else if (/ENOTFOUND|ECONN|EAI_AGAIN|fetch failed|network|connection.*fail|TLS|SSL|网络|连接.*失败/i.test(text)) code = 'NETWORK';
  else if (/图片|vision|image.*support/i.test(text)) code = 'VISION';
  else if (/模型不可用|模型名称|无法启动 Codex|CLI 路径|model.*not.*found/i.test(text)) code = 'MODEL';
  else if (/SSE|协议|无效的流事件/i.test(text)) code = 'PROTOCOL';
  else if (status >= 500 && status < 600) code = 'SERVICE';
  else if (/中断|未正常完成|未完成|不完整/i.test(text)) code = 'INTERRUPTED';
  return issueFromCode(code);
}
function providerIssue(error) { return new RequestIssue(classifyIssue(error).code, error?.status || error?.statusCode); }
module.exports = { RequestIssue, classifyIssue, issueFromCode, providerIssue };
