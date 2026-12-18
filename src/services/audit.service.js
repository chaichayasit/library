const { query } = require('../config/database');
const logger = require('../utils/logger');

async function recordAudit({ actorId = null, action, entityType, entityId = null, details = null, ipAddress = null }) {
  try {
    await query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [actorId, action, entityType, entityId ? String(entityId) : null, details ? JSON.stringify(details) : null, ipAddress]
    );
  } catch (err) {
    logger.warn('Failed to write audit log', { action, error: err.message });
  }
}

module.exports = { recordAudit };
