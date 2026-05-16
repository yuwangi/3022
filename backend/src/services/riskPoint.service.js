const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

class RiskPointService {
  /**
   * 分页获取风险点列表 (支持按专员角色、状态等筛选)
   */
  async getRiskPoints(page = 1, pageSize = 10, filters = {}, currentUserId, currentUserRole) {
    page = parseInt(page);
    pageSize = parseInt(pageSize);
    const skip = (page - 1) * pageSize;

    const where = {};
    if (filters.taskId) where.taskId = parseInt(filters.taskId);
    if (filters.status) {
      if (typeof filters.status === 'string' && filters.status.includes(',')) {
        where.status = { in: filters.status.split(',') };
      } else {
        where.status = filters.status;
      }
    }
    if (filters.riskLevel) where.riskLevel = filters.riskLevel;
    if (filters.bizLine) where.bizLine = filters.bizLine;

    // 数据隔离：风控专员只能看到被指派给自己的，或者未指派的
    if (currentUserRole === 'RISK_OFFICER') {
      where.OR = [
        { assigneeId: currentUserId },
        { assigneeId: null }
      ];
    } else if (currentUserRole === 'BIZ_OWNER') {
      // 业务负责人不应直接查看这部分列表，他们查看的是 risk records 列表，安全起见这里加上限制
      where.id = -1; // 不返回数据
    }

    const [total, list] = await Promise.all([
      prisma.riskPoint.count({ where }),
      prisma.riskPoint.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          task: { select: { id: true, name: true } },
          assignee: { select: { id: true, realName: true } }
        }
      })
    ]);

    return { list, total, page, pageSize };
  }

  /**
   * 获取风险点详情
   */
  async getRiskPointById(id) {
    const rp = await prisma.riskPoint.findUnique({
      where: { id: parseInt(id) },
      include: {
        task: { select: { id: true, name: true, priority: true } },
        assignee: { select: { id: true, realName: true } }
      }
    });

    if (!rp) throw new Error('风险点不存在');
    return rp;
  }

  /**
   * 分配风险点给风控专员
   */
  async assignToOfficer(id, assigneeId) {
    return prisma.riskPoint.update({
      where: { id: parseInt(id) },
      data: {
        assigneeId: parseInt(assigneeId),
        status: 'REVIEWING' // 开始审核
      }
    });
  }

  /**
   * 风控专员标记状态（有风险/无风险）
   */
  async reviewRiskPoint(id, reviewStatus, note, bizOwnerId = null, currentUserId) {
    id = parseInt(id);
    const rp = await prisma.riskPoint.findUnique({ where: { id } });
    if (!rp) throw new Error('风险点不存在');

    return prisma.$transaction(async (tx) => {
      if (reviewStatus === 'NO_RISK') {
        // 直接闭环归档
        const updated = await tx.riskPoint.update({
          where: { id },
          data: {
            status: 'NO_RISK',
            reviewNote: note,
            reviewedAt: new Date(),
            closedAt: new Date(),
            closedReason: note || '风控专员初审判定无风险'
          }
        });

        // 生成归档记录
        await tx.riskArchive.create({
          data: {
            riskPointId: id,
            riskType: rp.riskType,
            bizLine: rp.bizLine,
            subject: rp.subject,
            riskLevel: rp.riskLevel,
            finalStatus: '无风险闭环',
            handleResult: note,
            duration: Math.ceil((new Date() - rp.createdAt) / (1000 * 60 * 60 * 24))
          }
        });

        return updated;
      } else if (reviewStatus === 'HAS_RISK') {
        if (!bizOwnerId) throw new Error('判定有风险时，必须指派业务负责人');
        
        // 判定有风险，推送业务负责人流转
        const updated = await tx.riskPoint.update({
          where: { id },
          data: {
            status: 'HAS_RISK',
            reviewNote: note,
            reviewedAt: new Date()
          }
        });

        // 创建风险处置记录推送给业务线
        await tx.riskRecord.create({
          data: {
            riskPointId: id,
            bizOwnerId: parseInt(bizOwnerId),
            status: 'PENDING'
          }
        });

        return updated;
      }

      throw new Error('未知的审核状态');
    });
  }
  
  /**
   * 业务负责人完成处理后的复核并闭环
   */
  async closeAfterHandle(id, finalNote) {
    id = parseInt(id);
    const rp = await prisma.riskPoint.findUnique({ where: { id } });
    
    // 省略复杂判断，直接做全流程闭环
    return prisma.$transaction(async (tx) => {
      await tx.riskPoint.update({
        where: { id },
        data: {
          status: 'CLOSED',
          closedAt: new Date(),
          closedReason: finalNote
        }
      });
      
      const rr = await tx.riskRecord.findFirst({ where: { riskPointId: id } });
      if (rr) {
        await tx.riskRecord.update({
          where: { id: rr.id },
          data: { status: 'APPROVED', reviewNote: finalNote, reviewedAt: new Date() }
        });
      }
      
      await tx.riskArchive.create({
        data: {
          riskPointId: id,
          riskType: rp.riskType,
          bizLine: rp.bizLine,
          subject: rp.subject,
          riskLevel: rp.riskLevel,
          finalStatus: '风险处置闭环',
          handleResult: finalNote,
          duration: Math.ceil((new Date() - rp.createdAt) / (1000 * 60 * 60 * 24))
        }
      });
    });
  }
}

module.exports = new RiskPointService();
