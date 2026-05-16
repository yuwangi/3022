# 资金风控模型系统

基于 React + Node.js + Prisma 的现代化资金风控平台。

## 🛠 技术栈
- **Frontend**: React 18 + Vite + Ant Design 5 + Zustand + dayjs
- **Backend**: Node.js 20 + Express + Prisma + node-cron + jsonwebtoken
- **Database**: MySQL 8.0
- **Container**: Docker + docker-compose

## 🚀 启动指南 (How to Run)
1. 确保 Docker 和 Docker Desktop 已启动。
2. 在项目根目录执行以下命令：
   ```bash
   docker compose up --build
   ```
3. 等待容器启动完成，数据库会自动初始化 Seed 数据并启动 Node 后端及 Nginx 托管的前端。

## 🔗 服务地址 (Services)
- Frontend: http://localhost:3022
- Backend API (可直接调用或通过前端 Nginx 代理访问): http://localhost:8022/api
- Database: localhost:3306 (user: root / pass: root123456)

## 🧪 测试账号
所有账号密码均为 `123456`

- **管理员**: admin
- **风控专员**: zhangyuan, linmei
- **业务负责人**: wangqiang, lixia

## 📝 Verification (如何验证核心功能)

1. **登录系统**:
   访问 `http://localhost:3022`，使用上述账号之一登录，进入系统。
   
2. **仪表盘概览**:
   登录后自动进入工作台(Dashboard)，可查看风控数据统计卡片和最近的风险点预警简表。

3. **创建调度任务 (管理员/风控专员)**:
   导航至"风控任务调度"，点击"新建任务"，填写Cron表达式(如`* * * * *`) 和 SQL 脚本，保存后开启。可点击"立即执行"测试。

4. **风险点审查 (风控专员)**:
   导航至"风险点审核"，查看已生成的疑似风险点（Seed 中自带几条数据）。点击"审核处理"，判定无风险（直接闭环）或有风险（指派业务同学核查）。

5. **业务跟进与闭环 (业务负责人 → 风控专员)**:
   使用 `wangqiang` 账号登录，访问"风险处置"，查看到被转派的任务。填写处置方案并点击"上传凭证附件"上传文件。完成后，切回风控专员账号进入"风险点审核"对应的记录，点击通过进入闭环。

6. **历史记录查询**:
   点击"风控归档查询"，测试多维度的高级检索功能，确保闭环的风险点可查。
