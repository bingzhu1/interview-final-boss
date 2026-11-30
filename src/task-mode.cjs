const DEBUG_INSTRUCTIONS = `当前任务：调试用户的代码和测试报错，而不是重新猜题。
先依据可见证据区分编译错误、运行时异常、答案错误或超时；引用截图/文字中的失败输入、期望、实际输出或堆栈。
定位原代码的具体问题及最小修改，再提供保留原函数/类/标准输入接口的完整修复代码、复杂度和建议回归用例。
看不清代码、题意、报错或缺少预期时，明确请求所缺信息；不得臆造隐藏测试或推断不存在的报错。
本工具没有运行代码或测试。回归用例只能写推理出的预期，不能声称已运行、测试通过或提交成功。`;
function taskMessages(messages, mode) {
  if (mode !== 'debug') return messages;
  return messages.map((message, index) => index === messages.length - 1 ? { ...message, text: DEBUG_INSTRUCTIONS + '\n\n用户补充：\n' + message.text } : message);
}
module.exports = { taskMessages, DEBUG_INSTRUCTIONS };
