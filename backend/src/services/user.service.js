const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const UserService = {
  // 获取用户列表（可按角色筛选）
  getUsers: async (role) => {
    const where = { isActive: true };
    if (role) {
      where.role = role;
    }
    
    return prisma.user.findMany({
      where,
      select: {
        id: true,
        username: true,
        realName: true,
        role: true,
        dept: true,
      }
    });
  },

  // 获取业务负责人列表
  getBizOwners: async () => {
    return prisma.user.findMany({
      where: { role: 'BIZ_OWNER', isActive: true },
      select: { id: true, realName: true, dept: true }
    });
  },

  // 获取风控专员列表
  getRiskOfficers: async () => {
    return prisma.user.findMany({
      where: { role: 'RISK_OFFICER', isActive: true },
      select: { id: true, realName: true, dept: true }
    });
  }
};

module.exports = UserService;
