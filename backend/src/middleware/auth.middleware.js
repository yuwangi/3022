const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const { errorResponse } = require('../utils/response');

const prisma = new PrismaClient();

/**
 * 验证JWT Token中间件
 */
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return errorResponse(res, '未提供认证令牌，请先登录', 401);
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'riskcontrol-jwt-secret-2024-longmao');
    
    // 检查用户是否仍在数据库中且处于激活状态
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, username: true, role: true, isActive: true, realName: true }
    });

    if (!user) {
      return errorResponse(res, '用户不存在', 401);
    }

    if (!user.isActive) {
      return errorResponse(res, '账号已被禁用', 403);
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return errorResponse(res, '登录已过期，请重新登录', 401);
    }
    return errorResponse(res, '无效的认证令牌', 403);
  }
};

/**
 * 角色权限验证中间件工厂
 * @param {string[]} allowedRoles 允许的角色列表
 */
const requireRoles = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return errorResponse(res, '未认证', 401);
    }

    if (!allowedRoles.includes(req.user.role)) {
      return errorResponse(res, '无权访问该资源', 403);
    }

    next();
  };
};

module.exports = {
  authenticateToken,
  requireRoles
};
