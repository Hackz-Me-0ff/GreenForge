/**
 * Structured logger following global rules:
 * - Low-cardinality logging with stable message strings.
 * - Robust error handling support.
 * - Standard structure: logger.info({id, foo}, 'Msg')
 */
const logger = {
  info(meta, msg) {
    console.log(JSON.stringify({ level: 'info', timestamp: new Date().toISOString(), ...meta, message: msg }));
  },
  error(meta, msg) {
    if (meta instanceof Error) {
      meta = { error: meta.message, stack: meta.stack };
    }
    console.error(JSON.stringify({ level: 'error', timestamp: new Date().toISOString(), ...meta, message: msg }));
  },
  warn(meta, msg) {
    console.warn(JSON.stringify({ level: 'warn', timestamp: new Date().toISOString(), ...meta, message: msg }));
  }
};

module.exports = logger;
