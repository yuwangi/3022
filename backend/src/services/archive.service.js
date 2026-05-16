const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

class ArchiveService {
  /**
   * 获取已归档的风险点记录 (多维度筛选)
   */
  async getArchives(page = 1, pageSize = 10, filters = {}) {
    page = parseInt(page);
    pageSize = parseInt(pageSize);
    const skip = (page - 1) * pageSize;

    const where = {};
    if (filters.riskType) where.riskType = filters.riskType;
    if (filters.bizLine) where.bizLine = filters.bizLine;
    if (filters.riskLevel) where.riskLevel = filters.riskLevel;
    
    // 按时间检索
    if (filters.startDate || filters.endDate) {
      where.archivedAt = {};
      if (filters.startDate) where.archivedAt.gte = new Date(filters.startDate);
      if (filters.endDate) where.archivedAt.lte = new Date(filters.endDate);
    }

    const [total, list] = await Promise.all([
      prisma.riskArchive.count({ where }),
      prisma.riskArchive.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { archivedAt: 'desc' },
        include: {
          riskPoint: {
            select: { batchNo: true, amount: true, currency: true }
          }
        }
      })
    ]);

    return { list, total, page, pageSize };
  }

  /**
   * 获取归档维度的统计数据
   */
  async getArchiveStats() {
    // 按业务线统计
    const byBizLine = await prisma.riskArchive.groupBy({
      by: ['bizLine'],
      _count: { id: true }
    });

    // 按风险类型统计
    const byRiskType = await prisma.riskArchive.groupBy({
      by: ['riskType'],
      _count: { id: true }
    });

    // 按风险等级统计
    const byLevel = await prisma.riskArchive.groupBy({
      by: ['riskLevel'],
      _count: { id: true }
    });

    return {
      byBizLine,
      byRiskType,
      byLevel
    };
  }
}

module.exports = new ArchiveService();
