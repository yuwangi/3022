const express = require('express');
const multer = require('multer');
const path = require('path');
const { body } = require('express-validator');
const router = express.Router();
const riskService = require('../services/risk.service');
const { validate } = require('../middleware/validate.middleware');
const { authenticateToken, requireRoles } = require('../middleware/auth.middleware');
const { successResponse, pageResponse, errorResponse } = require('../utils/response');

// 配置 multer 上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    // 处理文件名为中文可能导致的乱码，简单使用时间戳
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1E9)}${ext}`);
  }
});
const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

router.use(authenticateToken);

/**
 * 获取业务负责人的待处理风险记录列表
 */
router.get('/', requireRoles(['ADMIN', 'BIZ_OWNER', 'RISK_OFFICER']), async (req, res) => {
  try {
    const { page, pageSize, status } = req.query;
    // 如果是业务负责人，只能看自己的
    const bizOwnerId = req.user.role === 'BIZ_OWNER' ? req.user.id : null;
    
    const result = await riskService.getRiskRecords(page, pageSize, { status }, bizOwnerId);
    return pageResponse(res, result.list, result.total, result.page, result.pageSize);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
});

/**
 * 获取详情
 */
router.get('/:id', async (req, res) => {
  try {
    const record = await riskService.getRiskRecordById(req.params.id);
    return successResponse(res, record);
  } catch (error) {
    return errorResponse(res, error.message, 404);
  }
});

/**
 * 业务负责人提交处理结果
 */
router.put(
  '/:id/handle',
  requireRoles(['BIZ_OWNER']),
  [
    body('handleNote').notEmpty().withMessage('请填写处理方案说明'),
    body('handleResult').notEmpty().withMessage('请填写处理结果')
  ],
  validate,
  async (req, res) => {
    try {
      const result = await riskService.handleRisk(req.params.id, req.body, req.user.id);
      return successResponse(res, result, '处理结果已提交，等待风控专员复核');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }
);

/**
 * 上传凭证附件
 */
router.post(
  '/:id/upload',
  upload.single('file'), // 前端传 file 字段
  async (req, res) => {
    try {
      if (!req.file) {
        return errorResponse(res, '请选择要上传的文件', 400);
      }
      const attachment = await riskService.addAttachment(req.params.id, req.file, req.user.id);
      return successResponse(res, attachment, '文件上传成功');
    } catch (error) {
      return errorResponse(res, '上传失败: ' + error.message, 500);
    }
  }
);

/**
 * 添加评论/沟通记录
 */
router.post(
  '/:id/comments',
  [body('content').notEmpty().withMessage('评论内容不能为空')],
  validate,
  async (req, res) => {
    try {
      const comment = await riskService.addComment(req.params.id, req.body.content, req.user.id);
      return successResponse(res, comment, '评论发表成功');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }
);

module.exports = router;
