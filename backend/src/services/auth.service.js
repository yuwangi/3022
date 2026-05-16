const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const JWT_SECRET = process.env.JWT_SECRET || 'riskcontrol-jwt-secret-2024-longmao';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

class AuthService {
  /**
   * 用户登录
   */
  async login(username, password) {
    // 查找用户
    const user = await prisma.user.findUnique({
      where: { username }
    });

    if (!user) {
      throw new Error('用户不存在');
    }

    if (!user.isActive) {
      throw new Error('账号已被禁用');
    }

    // 验证密码
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new Error('密码错误');
    }

    // 生成Token
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    // 返回不包含密码的用户信息
    const { password: _, ...userWithoutPassword } = user;

    return {
      user: userWithoutPassword,
      token
    };
  }

  /**
   * 根据ID获取用户
   */
  async getUserById(id) {
    return prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        realName: true,
        role: true,
        email: true,
        phone: true,
        dept: true,
        isActive: true,
        createdAt: true
      }
    });
  }
}

module.exports = new AuthService();
