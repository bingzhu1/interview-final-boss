function normalizeReading(value) {
  return {
    fontSize: Number.isFinite(value?.fontSize) ? Math.max(12, Math.min(22, Math.round(value.fontSize))) : 13,
    codeWrap: value?.codeWrap === true,
  };
}
module.exports = { normalizeReading };
