const express = require('express');
const router = express.Router();
const archiveService = require('../services/archive.service');
const { authenticateToken } = require('../middleware/auth.middleware');
const { successResponse, pageResponse, errorResponse } = require('../utils/response');

router.use(authenticateToken);

/**
 * 分页获取历史归档记录
 */
router.get('/', async (req, res) => {
  try {
    const { page, pageSize, riskType, bizLine, riskLevel, startDate, endDate } = req.query;
    
    const filters = {
      riskType,
      bizLine,
      riskLevel,
      startDate,
      endDate
    };
    
    const result = await archiveService.getArchives(page, pageSize, filters);
    return pageResponse(res, result.list, result.total, result.page, result.pageSize);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
});

/**
 * 获取归档统计数据 (给 Dashboard 和 归档页用)
 */
router.get('/stats', async (req, res) => {
  try {
    const stats = await archiveService.getArchiveStats();
    return successResponse(res, stats);
  } catch (error) {
    return errorResponse(res, '获取统计数据失败: ' + error.message, 500);
  }
});

module.exports = router;
