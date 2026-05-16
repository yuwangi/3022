const express = require('express');
const { body, query, param } = require('express-validator');
const router = express.Router();
const taskService = require('../services/task.service');
const { schedulerCommandBus } = require('../services/scheduler.service');
const { validate } = require('../middleware/validate.middleware');
const { authenticateToken, requireRoles } = require('../middleware/auth.middleware');
const { successResponse, pageResponse, errorResponse } = require('../utils/response');

router.use(authenticateToken);

// 只有管理员和风控专员可以管理任务
router.use(requireRoles(['ADMIN', 'RISK_OFFICER']));

/**
 * 获取任务列表
 */
router.get('/', async (req, res) => {
  try {
    const { page, pageSize, name, riskType, bizLine } = req.query;
    const result = await taskService.getTasks(page, pageSize, { name, riskType, bizLine });
    return pageResponse(res, result.list, result.total, result.page, result.pageSize);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
});

/**
 * 获取任务详情
 */
router.get('/:id', async (req, res) => {
  try {
    const task = await taskService.getTaskById(req.params.id);
    return successResponse(res, task);
  } catch (error) {
    return errorResponse(res, error.message, error.message === '任务不存在' ? 404 : 500);
  }
});

/**
 * 获取执行日志
 */
router.get('/:id/logs', async (req, res) => {
  try {
    const { page, pageSize } = req.query;
    const result = await taskService.getExecLogs(req.params.id, page, pageSize);
    return pageResponse(res, result.list, result.total, result.page, result.pageSize);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
});

/**
 * 创建任务
 */
router.post(
  '/',
  [
    body('name').notEmpty().withMessage('任务名称必填'),
    body('riskType').notEmpty().withMessage('风险分类必填'),
    body('bizLine').notEmpty().withMessage('业务线必填'),
    body('sqlContent').notEmpty().withMessage('SQL语句必填'),
    body('cronExpr').notEmpty().withMessage('Cron表达式必填')
  ],
  validate,
  async (req, res) => {
    try {
      const task = await taskService.createTask(req.body, req.user.id);
      
      // 通知调度器重启任务
      if (task.isActive) {
        schedulerCommandBus.emit('reload_task', task.id);
      }
      
      return successResponse(res, task, '创建任务成功');
    } catch (error) {
      return errorResponse(res, '创建失败: ' + error.message, 500);
    }
  }
);

/**
 * 更新任务
 */
router.put(
  '/:id',
  [
    body('name').notEmpty().withMessage('任务名称必填'),
    body('sqlContent').notEmpty().withMessage('SQL语句必填'),
    body('cronExpr').notEmpty().withMessage('Cron表达式必填')
  ],
  validate,
  async (req, res) => {
    try {
      const task = await taskService.updateTask(req.params.id, req.body, req.user.id);
      
      // 通知调度器重启任务
      schedulerCommandBus.emit('reload_task', task.id);
      
      return successResponse(res, task, '更新任务成功');
    } catch (error) {
      return errorResponse(res, '更新失败: ' + error.message, 500);
    }
  }
);

/**
 * 启用/停用任务
 */
router.patch(
  '/:id/status',
  [
    body('isActive').isBoolean().withMessage('状态必须是布尔值')
  ],
  validate,
  async (req, res) => {
    try {
      const { isActive } = req.body;
      const task = await taskService.toggleTaskStatus(req.params.id, isActive);
      
      if (isActive) {
        schedulerCommandBus.emit('reload_task', task.id);
      } else {
        schedulerCommandBus.emit('stop_task', task.id);
      }
      
      return successResponse(res, task, isActive ? '已启用调度' : '已停用调度');
    } catch (error) {
      return errorResponse(res, '操作失败: ' + error.message, 500);
    }
  }
);

/**
 * 手动执行一次
 */
router.post('/:id/execute', async (req, res) => {
  try {
    const taskId = parseInt(req.params.id);
    // 通知调度器立即执行一次，并传递操作人ID
    schedulerCommandBus.emit('execute_now', taskId, req.user.id);
    
    return successResponse(res, null, '任务已触发执行，请查看执行日志');
  } catch (error) {
    return errorResponse(res, '触发执行失败: ' + error.message, 500);
  }
});

/**
 * 删除任务
 */
router.delete('/:id', async (req, res) => {
  try {
    await taskService.deleteTask(req.params.id);
    
    // 通知调度器移除任务
    schedulerCommandBus.emit('stop_task', parseInt(req.params.id));
    
    return successResponse(res, null, '删除任务成功');
  } catch (error) {
    return errorResponse(res, '删除失败: ' + error.message, 400);
  }
});

module.exports = router;
