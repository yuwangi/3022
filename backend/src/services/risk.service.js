const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

class RiskService {
  /**
   * 业务负责人获取待处理或已处理的风险记录列表
   */
  async getRiskRecords(page = 1, pageSize = 10, filters = {}, bizOwnerId) {
    page = parseInt(page);
    pageSize = parseInt(pageSize);
    const skip = (page - 1) * pageSize;

    const where = {};
    if (bizOwnerId) where.bizOwnerId = parseInt(bizOwnerId);
    if (filters.status) where.status = filters.status;

    const [total, list] = await Promise.all([
      prisma.riskRecord.count({ where }),
      prisma.riskRecord.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          riskPoint: {
            select: {
              batchNo: true,
              riskType: true,
              bizLine: true,
              subject: true,
              amount: true,
              currency: true,
              riskLevel: true
            }
          }
        }
      })
    ]);

    return { list, total, page, pageSize };
  }

  /**
   * 获取单挑风险记录的完整详情（含附件和沟通评论）
   */
  async getRiskRecordById(id) {
    const record = await prisma.riskRecord.findUnique({
      where: { id: parseInt(id) },
      include: {
        riskPoint: {
          include: {
            task: { select: { id: true, name: true, sqlContent: true } },
            assignee: { select: { id: true, realName: true } }
          }
        },
        bizOwner: { select: { id: true, realName: true } },
        attachments: true,
        comments: {
          include: { user: { select: { id: true, realName: true, role: true } } },
          orderBy: { createdAt: 'asc' }
        }
      }
    });

    if (!record) throw new Error('流转记录不存在');
    return record;
  }

  /**
   * 业务负责人提交处理方案和结果
   */
  async handleRisk(id, data, currentUserId) {
    id = parseInt(id);
    const rr = await prisma.riskRecord.findUnique({ where: { id } });

    if (!rr || rr.bizOwnerId !== currentUserId) {
      throw new Error('记录不存在或您无权操作该记录');
    }

    return prisma.$transaction(async (tx) => {
      // 1. 更新流转记录
      const updated = await tx.riskRecord.update({
        where: { id },
        data: {
          status: 'SUBMITTED',
          handleNote: data.handleNote,
          handleResult: data.handleResult,
          submittedAt: new Date()
        }
      });

      // 2. 同步更新相关的风险点状态
      await tx.riskPoint.update({
        where: { id: rr.riskPointId },
        data: {
          status: 'HANDLING'
        }
      });

      return updated;
    });
  }

  /**
   * 上传附件记录
   */
  async addAttachment(id, file, uploaderId) {
    return prisma.riskAttachment.create({
      data: {
        riskRecordId: parseInt(id),
        fileName: file.originalname,
        fileSize: file.size,
        filePath: `/uploads/${file.filename}`,
        mimeType: file.mimetype,
        uploaderId: parseInt(uploaderId)
      }
    });
  }

  /**
   * 发表沟通评论
   */
  async addComment(id, text, userId) {
    return prisma.riskComment.create({
      data: {
        riskRecordId: parseInt(id),
        content: text,
        userId: parseInt(userId)
      },
      include: {
        user: { select: { id: true, realName: true, role: true } }
      }
    });
  }
}

module.exports = new RiskService();
