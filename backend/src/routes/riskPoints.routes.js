const express = require('express');
const { body, query } = require('express-validator');
const router = express.Router();
const riskPointService = require('../services/riskPoint.service');
const { validate } = require('../middleware/validate.middleware');
const { authenticateToken, requireRoles } = require('../middleware/auth.middleware');
const { successResponse, pageResponse, errorResponse } = require('../utils/response');

router.use(authenticateToken);

/**
 * 获取风险点列表
 */
router.get('/', requireRoles(['ADMIN', 'RISK_OFFICER']), async (req, res) => {
  try {
    const { page, pageSize, taskId, status, riskLevel, bizLine } = req.query;
    const result = await riskPointService.getRiskPoints(
      page, pageSize, 
      { taskId, status, riskLevel, bizLine },
      req.user.id, req.user.role
    );
    return pageResponse(res, result.list, result.total, result.page, result.pageSize);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
});

/**
 * 获取详情
 */
router.get('/:id', requireRoles(['ADMIN', 'RISK_OFFICER']), async (req, res) => {
  try {
    const rp = await riskPointService.getRiskPointById(req.params.id);
    return successResponse(res, rp);
  } catch (error) {
    return errorResponse(res, error.message, 404);
  }
});

/**
 * 指派给审核员 (管理员可用)
 */
router.post(
  '/:id/assign',
  requireRoles(['ADMIN']),
  [body('assigneeId').notEmpty().withMessage('需指定审核专员 ID')],
  validate,
  async (req, res) => {
    try {
      const { assigneeId } = req.body;
      const rp = await riskPointService.assignToOfficer(req.params.id, assigneeId);
      return successResponse(res, rp, '分配指派成功');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }
);

/**
 * 专员审核标记状态（无风险 / 有风险）
 */
router.post(
  '/:id/review',
  requireRoles(['ADMIN', 'RISK_OFFICER']),
  [
    body('status').isIn(['NO_RISK', 'HAS_RISK']).withMessage('状态值非法'),
    body('note').notEmpty().withMessage('请填写审核意见')
  ],
  validate,
  async (req, res) => {
    try {
      const { status, note, bizOwnerId } = req.body;
      await riskPointService.reviewRiskPoint(req.params.id, status, note, bizOwnerId, req.user.id);
      
      const msg = status === 'NO_RISK' ? '已标记为无风险并归档闭环' : '已标记为有风险并派发给业务线跟进';
      return successResponse(res, null, msg);
    } catch (error) {
      return errorResponse(res, '审核失败: ' + error.message, 500);
    }
  }
);

/**
 * 在业务方提交方案后进行全闭环操作
 */
router.post(
  '/:id/close',
  requireRoles(['ADMIN', 'RISK_OFFICER']),
  [body('note').notEmpty().withMessage('请填写复核意见')],
  validate,
  async (req, res) => {
    try {
      await riskPointService.closeAfterHandle(req.params.id, req.body.note);
      return successResponse(res, null, '审核通过并成功归档闭环');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }
);

module.exports = router;
