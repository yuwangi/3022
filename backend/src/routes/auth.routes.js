const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const authService = require('../services/auth.service');
const { validate } = require('../middleware/validate.middleware');
const { authenticateToken } = require('../middleware/auth.middleware');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * @route POST /api/auth/login
 * @desc 用户登录
 * @access Public
 */
router.post(
  '/login',
  [
    body('username').notEmpty().withMessage('用户名不能为空'),
    body('password').notEmpty().withMessage('密码不能为空')
  ],
  validate,
  async (req, res) => {
    try {
      const { username, password } = req.body;
      const result = await authService.login(username, password);
      return successResponse(res, result, '登录成功');
    } catch (error) {
      if (error.message === '用户不存在' || error.message === '密码错误') {
        return errorResponse(res, '用户名或密码错误', 401);
      }
      if (error.message === '账号已被禁用') {
        return errorResponse(res, error.message, 403);
      }
      return errorResponse(res, '登录失败: ' + error.message, 500);
    }
  }
);

/**
 * @route GET /api/auth/me
 * @desc 获取当前登录用户信息
 * @access Private
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await authService.getUserById(req.user.id);
    if (!user) {
      return errorResponse(res, '用户不存在', 404);
    }
    return successResponse(res, user);
  } catch (error) {
    return errorResponse(res, '获取用户信息失败: ' + error.message, 500);
  }
});

module.exports = router;
