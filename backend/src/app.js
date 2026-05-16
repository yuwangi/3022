const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const { logger, stream } = require('./utils/logger');
const { errorResponse } = require('./utils/response');

// 加载环境变量
dotenv.config();

const app = express();
const port = process.env.PORT || 8022;

// 中间件
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3022',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Http 请求日志
app.use(require('morgan')('combined', { stream }));

// 静态文件代理（用于上传的附件）
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// 路由
const authRoutes = require('./routes/auth.routes');
const taskRoutes = require('./routes/tasks.routes');
const riskPointRoutes = require('./routes/riskPoints.routes');
const riskRoutes = require('./routes/risks.routes');
const archiveRoutes = require('./routes/archive.routes');
const userRoutes = require('./routes/users.routes');

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/risk-points', riskPointRoutes);
app.use('/api/risks', riskRoutes);
app.use('/api/archives', archiveRoutes);
app.use('/api/users', userRoutes);

// 全局错误处理
app.use((err, req, res, next) => {
  logger.error(`${err.status || 500} - ${err.message} - ${req.originalUrl} - ${req.method} - ${req.ip}`);
  logger.error(err.stack);
  
  const statusCode = err.status || 500;
  const message = process.env.NODE_ENV === 'production' && statusCode === 500 
    ? '服务器内部错误' 
    : err.message;
    
  return errorResponse(res, message, statusCode);
});

// 404 处理
app.use((req, res) => {
  return errorResponse(res, '接口不存在', 404);
});

// 启动服务器
const server = app.listen(port, () => {
  logger.info(`✨ 资金风控系统后端服务已启动在端口 ${port}`);
  
  // 启动后初始化调度系统
  const { initScheduler } = require('./services/scheduler.service');
  initScheduler().catch(err => {
    logger.error('定时调度服务启动失败: ' + err.message);
  });
});

module.exports = app;
