const express = require('express');
const router = express.Router();
const userService = require('../services/user.service');
const { authenticateToken } = require('../middleware/auth.middleware');
const { successResponse, errorResponse } = require('../utils/response');

// 所有接口需要登录
router.use(authenticateToken);

/**
 * @route GET /api/users
 * @desc 获取用户列表
 */
router.get('/', async (req, res) => {
  try {
    const { role } = req.query;
    const users = await userService.getUsers(role);
    return successResponse(res, users);
  } catch (error) {
    return errorResponse(res, '获取用户列表失败: ' + error.message, 500);
  }
});

/**
 * @route GET /api/users/biz-owners
 * @desc 获取业务负责人列表
 */
router.get('/biz-owners', async (req, res) => {
  try {
    const users = await userService.getBizOwners();
    return successResponse(res, users);
  } catch (error) {
    return errorResponse(res, '获取业务负责人失败: ' + error.message, 500);
  }
});

/**
 * @route GET /api/users/risk-officers
 * @desc 获取风控专员列表
 */
router.get('/risk-officers', async (req, res) => {
  try {
    const users = await userService.getRiskOfficers();
    return successResponse(res, users);
  } catch (error) {
    return errorResponse(res, '获取风控专员失败: ' + error.message, 500);
  }
});

module.exports = router;
