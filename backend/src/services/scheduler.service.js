const cron = require('node-cron');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { logger } = require('../utils/logger');
const EventEmitter = require('events');

// 用于在路由和服务之间通信的事件总线
const schedulerCommandBus = new EventEmitter();

class SchedulerService {
  constructor() {
    // 存储当前正在运行的调度任务
    this.jobs = new Map();
    this.isInitialized = false;

    // 监听命令总线事件
    schedulerCommandBus.on('reload_task', (taskId) => this.reloadTask(taskId));
    schedulerCommandBus.on('stop_task', (taskId) => this.stopTask(taskId));
    schedulerCommandBus.on('execute_now', (taskId, operatorId) => this.executeTaskNow(taskId, operatorId));
  }

  /**
   * 初始化调度系统，加载所有激活状态的任务
   */
  async initScheduler() {
    if (this.isInitialized) return;
    
    logger.info('🚀 正在初始化任务调度系统...');
    try {
      const activeTasks = await prisma.sqlTask.findMany({
        where: { isActive: true }
      });

      logger.info(`找到 ${activeTasks.length} 个活跃定时任务，准备加载...`);

      for (const task of activeTasks) {
        this.scheduleTask(task);
      }

      this.isInitialized = true;
      logger.info('✅ 任务调度系统初始化完成');
    } catch (error) {
      logger.error('初始化调度系统失败: ' + error.message);
      throw error;
    }
  }

  /**
   * 调度单个任务
   */
  scheduleTask(task) {
    try {
      if (!cron.validate(task.cronExpr)) {
        logger.error(`任务 [${task.id}:${task.name}] 的Cron表达式无效: ${task.cronExpr}`);
        return false;
      }

      // 停止并移除已有的同名任务
      this.stopTask(task.id);

      // 创建新的定时任务
      const job = cron.schedule(task.cronExpr, async () => {
        logger.info(`⏰ 触发调度任务执行: [${task.id}:${task.name}]`);
        await this.runTaskExecution(task.id, 'AUTO');
      }, {
        scheduled: true
      });

      this.jobs.set(task.id, job);
      logger.info(`📅 已调度任务 [${task.id}:${task.name}] -> CRON: ${task.cronExpr}`);
      return true;
    } catch (error) {
      logger.error(`调度任务 [${task.id}:${task.name}] 失败: ` + error.message);
      return false;
    }
  }

  /**
   * 取消任务调度
   */
  stopTask(taskId) {
    if (this.jobs.has(taskId)) {
      const job = this.jobs.get(taskId);
      job.stop();
      this.jobs.delete(taskId);
      logger.info(`🛑 已停止并移除调度任务 [${taskId}]`);
      return true;
    }
    return false;
  }

  /**
   * 重新加载任务（用于更新任务配置后）
   */
  async reloadTask(taskId) {
    try {
      const task = await prisma.sqlTask.findUnique({
        where: { id: taskId }
      });

      if (!task) {
        this.stopTask(taskId);
        return;
      }

      if (task.isActive) {
        this.scheduleTask(task);
      } else {
        this.stopTask(taskId);
      }
    } catch (error) {
      logger.error(`重新加载任务 [${taskId}] 失败: ` + error.message);
    }
  }

  /**
   * 立即执行一次任务（手动触发）
   */
  async executeTaskNow(taskId, operatorId) {
    logger.info(`🧑‍💻 手动触发任务执行: [${taskId}] by 用户 ${operatorId}`);
    // 异步执行，不阻塞返回
    this.runTaskExecution(taskId, 'MANUAL', operatorId).catch(err => {
      logger.error(`手动触发任务 [${taskId}] 执行异常: ` + err.message);
    });
  }

  /**
   * 核心：执行风控SQL并生成风险点
   */
  async runTaskExecution(taskId, execType = 'AUTO', operatorId = null) {
    let logId = null;
    let resultCount = 0;
    const startTime = Date.now();
    let hasError = false;
    let errorMsg = null;

    try {
      // 1. 获取任务详情
      const task = await prisma.sqlTask.findUnique({ where: { id: taskId } });
      if (!task) throw new Error('任务已被删除');

      // 2. 创建执行日志记录 (RUNNING)
      const log = await prisma.taskExecLog.create({
        data: {
          taskId: task.id,
          execType,
          status: 'RUNNING',
          operatorId
        }
      });
      logId = log.id;

      // 3. 执行风险SQL语句 (这里在实际生产中可能需要限制执行权限和时间，因为这是直连业务库)
      // 注意：使用 prisma.$queryRawUnsafe 执行动态SQL
      logger.info(`🔍 开始执行 SQL 探测风险点, TaskID: ${task.id}`);
      
      let results = [];
      try {
        results = await prisma.$queryRawUnsafe(task.sqlContent);
      } catch (sqlErr) {
        throw new Error('SQL执行抛出异常: ' + sqlErr.message);
      }

      resultCount = results.length;
      logger.info(`✅ SQL 执行完成, 发现 ${resultCount} 条疑似风险记录`);

      // 4. 标准化处理并生成风险点数据
      if (resultCount > 0) {
        // 使用事务批量插入风险点
        const batchNo = `B-${Date.now()}-${taskId}`;
        
        // 解析结果并构造 RiskPoint 记录
        // 假设 SQL 返回了有用的业务字段，我们将其 stringify 存入 detail
        const riskPointsData = results.map((row, index) => {
          // 尽力从结果中提取核心字段
          const amount = row.amount || row.AMOUNT || row.total_amount || 0;
          const currency = row.currency || row.CURRENCY || 'CNY';
          
          return {
            taskId: task.id,
            batchNo,
            riskType: task.riskType,
            bizLine: task.bizLine,
            subject: `任务[${task.name}] 发现异常记录 #${index + 1}`,
            detail: JSON.stringify(row, (key, value) => {
              // 处理 BigInt 的序列化问题
              return typeof value === 'bigint' ? value.toString() : value;
            }),
            amount: amount,
            currency: currency,
            riskLevel: task.priority,
            status: 'PENDING',
            assigneeId: task.assigneeId // 自动分配给任务设定的风控专员
          };
        });

        await prisma.riskPoint.createMany({
          data: riskPointsData
        });
        logger.info(`📥 已成功入库 ${riskPointsData.length} 条待审核风险点`);
      }

      // 5. 更新任务最后运行时间
      await prisma.sqlTask.update({
        where: { id: taskId },
        data: { lastRunAt: new Date() }
      });

    } catch (error) {
      hasError = true;
      errorMsg = error.message;
      logger.error(`❌ 任务 [${taskId}] 执行失败: ` + error.message);
    } finally {
      // 6. 更新执行日志
      if (logId) {
        const duration = Date.now() - startTime;
        await prisma.taskExecLog.update({
          where: { id: logId },
          data: {
            status: hasError ? 'FAILED' : 'SUCCESS',
            endAt: new Date(),
            duration,
            resultCount,
            errorMsg
          }
        });
      }
    }
  }
}

// 导出单例和事件总线
const schedulerInstance = new SchedulerService();

module.exports = {
  schedulerCommandBus,
  initScheduler: () => schedulerInstance.initScheduler()
};
