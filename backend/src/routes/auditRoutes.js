const express = require('express');
const router = express.Router();
const auditController = require('../controllers/auditController');

router.post('/audit', auditController.startAudit);
router.get('/audit/:id', auditController.getAuditStatus);
router.post('/rewrite-resume', auditController.rewriteResume);

module.exports = router;
