const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { logger } = require('../utils/logger');
// Node-cron will be used in scheduler service, here we just manage DB

class TaskService {
  /**
   * 分页获取任务列表
   */
  async getTasks(page = 1, pageSize = 10, filters = {}) {
    page = parseInt(page);
    pageSize = parseInt(pageSize);
    const skip = (page - 1) * pageSize;

    const where = {};
    if (filters.name) where.name = { contains: filters.name };
    if (filters.riskType) where.riskType = filters.riskType;
    if (filters.bizLine) where.bizLine = filters.bizLine;

    const [total, list] = await Promise.all([
      prisma.sqlTask.count({ where }),
      prisma.sqlTask.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          creator: { select: { id: true, realName: true } },
          assignee: { select: { id: true, realName: true } }
        },
        orderBy: { createdAt: 'desc' }
      })
    ]);

    return { list, total, page, pageSize };
  }

  /**
   * 获取单一任务详情
   */
  async getTaskById(id) {
    const task = await prisma.sqlTask.findUnique({
      where: { id: parseInt(id) },
      include: {
        creator: { select: { id: true, realName: true } },
        assignee: { select: { id: true, realName: true } },
        versions: { orderBy: { version: 'desc' } }
      }
    });

    if (!task) throw new Error('任务不存在');
    return task;
  }

  /**
   * 创建任务
   */
  async createTask(data, creatorId) {
    return prisma.$transaction(async (tx) => {
      // 创建任务
      const task = await tx.sqlTask.create({
        data: {
          name: data.name,
          description: data.description,
          riskType: data.riskType,
          bizLine: data.bizLine,
          sqlContent: data.sqlContent,
          cronExpr: data.cronExpr,
          cronDesc: data.cronDesc,
          priority: data.priority || 'MEDIUM',
          creatorId: parseInt(creatorId),
          assigneeId: data.assigneeId ? parseInt(data.assigneeId) : null,
          version: 1
        }
      });

      // 创建初始版本记录
      await tx.sqlTaskVersion.create({
        data: {
          taskId: task.id,
          version: 1,
          sqlContent: task.sqlContent,
          cronExpr: task.cronExpr,
          note: '初始创建'
        }
      });

      return task;
    });
  }

  /**
   * 更新任务(生成新版本)
   */
  async updateTask(id, data, operatorId) {
    id = parseInt(id);
    const currentTask = await prisma.sqlTask.findUnique({ where: { id } });
    if (!currentTask) throw new Error('任务不存在');

    // 检查 SQL 或 Cron 是否发生变化
    const contentChanged = currentTask.sqlContent !== data.sqlContent || currentTask.cronExpr !== data.cronExpr;
    const newVersion = contentChanged ? currentTask.version + 1 : currentTask.version;

    return prisma.$transaction(async (tx) => {
      // 1. 更新主记录
      const updated = await tx.sqlTask.update({
        where: { id },
        data: {
          name: data.name,
          description: data.description,
          riskType: data.riskType,
          bizLine: data.bizLine,
          sqlContent: data.sqlContent,
          cronExpr: data.cronExpr,
          cronDesc: data.cronDesc,
          priority: data.priority || currentTask.priority,
          assigneeId: data.assigneeId ? parseInt(data.assigneeId) : currentTask.assigneeId,
          version: newVersion,
          isActive: data.isActive !== undefined ? data.isActive : currentTask.isActive
        }
      });

      // 2. 如果内容改变，记录新版本
      if (contentChanged) {
        await tx.sqlTaskVersion.create({
          data: {
            taskId: id,
            version: newVersion,
            sqlContent: data.sqlContent,
            cronExpr: data.cronExpr,
            note: data.updateNote || '修改内容/调度'
          }
        });
      }

      return updated;
    });
  }

  /**
   * 删除任务
   */
  async deleteTask(id) {
    id = parseInt(id);
    
    // 检查是否有依赖数据
    const riskPointsCount = await prisma.riskPoint.count({ where: { taskId: id } });
    if (riskPointsCount > 0) {
      throw new Error('该任务已有生成的风险点数据，无法删除，建议设置停用');
    }

    return prisma.$transaction(async (tx) => {
      // 删除关联表数据
      await tx.sqlTaskVersion.deleteMany({ where: { taskId: id } });
      await tx.taskExecLog.deleteMany({ where: { taskId: id } });
      
      // 删除主表数据
      return tx.sqlTask.delete({ where: { id } });
    });
  }

  /**
   * 变更任务状态
   */
  async toggleTaskStatus(id, isActive) {
    return prisma.sqlTask.update({
      where: { id: parseInt(id) },
      data: { isActive }
    });
  }

  /**
   * 获取执行日志
   */
  async getExecLogs(taskId, page = 1, pageSize = 10) {
    page = parseInt(page);
    pageSize = parseInt(pageSize);
    taskId = parseInt(taskId);

    const [total, list] = await Promise.all([
      prisma.taskExecLog.count({ where: { taskId } }),
      prisma.taskExecLog.findMany({
        where: { taskId },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { startAt: 'desc' },
        include: {
          operator: { select: { realName: true } }
        }
      })
    ]);

    return { list, total, page, pageSize };
  }
}

module.exports = new TaskService();
