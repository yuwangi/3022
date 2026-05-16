const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('开始初始化数据库种子数据...');

  // 创建用户
  const adminPwd = await bcrypt.hash('123456', 10);
  const officerPwd = await bcrypt.hash('123456', 10);
  const bizOwnerPwd = await bcrypt.hash('123456', 10);

  // 检查是否已有数据
  const existingAdmin = await prisma.user.findFirst({ where: { username: 'admin' } });
  if (existingAdmin) {
    console.log('种子数据已存在，跳过初始化');
    return;
  }

  const admin = await prisma.user.create({
    data: {
      username: 'admin',
      password: adminPwd,
      realName: '系统管理员',
      role: 'ADMIN',
      email: 'admin@riskcontrol.com',
      dept: '信息技术部',
    }
  });

  const officer1 = await prisma.user.create({
    data: {
      username: 'zhangyuan',
      password: officerPwd,
      realName: '张远',
      role: 'RISK_OFFICER',
      email: 'zhangyuan@riskcontrol.com',
      dept: '资金风控部',
      phone: '13800138001',
    }
  });

  const officer2 = await prisma.user.create({
    data: {
      username: 'linmei',
      password: officerPwd,
      realName: '林美',
      role: 'RISK_OFFICER',
      email: 'linmei@riskcontrol.com',
      dept: '资金风控部',
      phone: '13800138002',
    }
  });

  const bizOwner1 = await prisma.user.create({
    data: {
      username: 'wangqiang',
      password: bizOwnerPwd,
      realName: '王强',
      role: 'BIZ_OWNER',
      email: 'wangqiang@company.com',
      dept: '资金运营部',
      phone: '13900139001',
    }
  });

  const bizOwner2 = await prisma.user.create({
    data: {
      username: 'lixia',
      password: bizOwnerPwd,
      realName: '李霞',
      role: 'BIZ_OWNER',
      email: 'lixia@company.com',
      dept: '支付业务部',
      phone: '13900139002',
    }
  });

  console.log('✅ 用户数据创建完成');

  // 创建风控SQL任务
  const task1 = await prisma.sqlTask.create({
    data: {
      name: '大额资金流水监控',
      description: '监控单笔金额超过100万元的资金流水，识别异常大额交易风险',
      riskType: '大额交易风险',
      bizLine: '资金运营',
      sqlContent: `SELECT 
  t.transaction_id,
  t.account_id,
  t.amount,
  t.transaction_time,
  t.counterparty_name
FROM fund_transactions t
WHERE t.amount > 1000000
  AND t.transaction_time >= DATE_SUB(NOW(), INTERVAL 1 DAY)
  AND t.status = 'COMPLETED'
ORDER BY t.amount DESC`,
      cronExpr: '0 8 * * *',
      cronDesc: '每天上午8点执行',
      version: 1,
      priority: 'HIGH',
      creatorId: admin.id,
      assigneeId: officer1.id,
    }
  });

  await prisma.sqlTaskVersion.create({
    data: {
      taskId: task1.id,
      version: 1,
      sqlContent: task1.sqlContent,
      cronExpr: task1.cronExpr,
      note: '初始版本',
    }
  });

  const task2 = await prisma.sqlTask.create({
    data: {
      name: '频繁小额转账检测',
      description: '检测短时间内频繁进行小额转账的账户，防范洗钱风险',
      riskType: '洗钱风险',
      bizLine: '支付业务',
      sqlContent: `SELECT 
  account_id,
  COUNT(*) as txn_count,
  SUM(amount) as total_amount,
  MIN(transaction_time) as first_txn,
  MAX(transaction_time) as last_txn
FROM fund_transactions
WHERE transaction_time >= DATE_SUB(NOW(), INTERVAL 1 HOUR)
  AND amount < 10000
GROUP BY account_id
HAVING txn_count > 20
ORDER BY txn_count DESC`,
      cronExpr: '*/30 * * * *',
      cronDesc: '每30分钟执行一次',
      version: 1,
      priority: 'HIGH',
      creatorId: admin.id,
      assigneeId: officer2.id,
    }
  });

  const task3 = await prisma.sqlTask.create({
    data: {
      name: '跨境资金流动监控',
      description: '监控跨境涉外资金流动，确保合规性',
      riskType: '合规风险',
      bizLine: '资金运营',
      sqlContent: `SELECT 
  t.transaction_id,
  t.account_id,
  t.amount,
  t.currency,
  t.counterparty_country,
  t.transaction_time
FROM fund_transactions t
WHERE t.counterparty_country != 'CN'
  AND t.transaction_time >= DATE_SUB(NOW(), INTERVAL 1 DAY)
ORDER BY t.amount DESC`,
      cronExpr: '0 */4 * * *',
      cronDesc: '每4小时执行一次',
      version: 2,
      priority: 'MEDIUM',
      creatorId: officer1.id,
      assigneeId: officer1.id,
    }
  });

  const task4 = await prisma.sqlTask.create({
    data: {
      name: '账户异常登录监控',
      description: '监控账户异地登录、短时间多次登录失败等异常行为',
      riskType: '账户安全风险',
      bizLine: '用户安全',
      sqlContent: `SELECT 
  user_id,
  COUNT(*) as fail_count,
  GROUP_CONCAT(DISTINCT ip_address) as ips,
  MIN(login_time) as first_fail,
  MAX(login_time) as last_fail
FROM login_logs
WHERE status = 'FAILED'
  AND login_time >= DATE_SUB(NOW(), INTERVAL 1 HOUR)
GROUP BY user_id
HAVING fail_count >= 5
ORDER BY fail_count DESC`,
      cronExpr: '*/15 * * * *',
      cronDesc: '每15分钟执行一次',
      version: 1,
      priority: 'MEDIUM',
      creatorId: admin.id,
      assigneeId: officer2.id,
    }
  });

  console.log('✅ 风控SQL任务创建完成');

  // 创建执行日志
  const log1 = await prisma.taskExecLog.create({
    data: {
      taskId: task1.id,
      execType: 'AUTO',
      status: 'SUCCESS',
      startAt: new Date(Date.now() - 3600000),
      endAt: new Date(Date.now() - 3598500),
      duration: 1500,
      resultCount: 3,
    }
  });

  await prisma.taskExecLog.create({
    data: {
      taskId: task2.id,
      execType: 'AUTO',
      status: 'SUCCESS',
      startAt: new Date(Date.now() - 1800000),
      endAt: new Date(Date.now() - 1798800),
      duration: 1200,
      resultCount: 5,
    }
  });

  await prisma.taskExecLog.create({
    data: {
      taskId: task3.id,
      execType: 'MANUAL',
      status: 'SUCCESS',
      startAt: new Date(Date.now() - 7200000),
      endAt: new Date(Date.now() - 7198000),
      duration: 2000,
      resultCount: 8,
      operatorId: officer1.id,
    }
  });

  await prisma.taskExecLog.create({
    data: {
      taskId: task1.id,
      execType: 'AUTO',
      status: 'FAILED',
      startAt: new Date(Date.now() - 86400000),
      endAt: new Date(Date.now() - 86398000),
      duration: 2000,
      resultCount: 0,
      errorMsg: '数据库连接超时，请检查数据库服务状态',
    }
  });

  console.log('✅ 执行日志创建完成');

  // 创建风险点
  const rp1 = await prisma.riskPoint.create({
    data: {
      taskId: task1.id,
      batchNo: `BATCH-${Date.now()}-001`,
      riskType: '大额交易风险',
      bizLine: '资金运营',
      subject: '账户ACC-20240115-001 发起单笔258万元大额转账',
      detail: JSON.stringify({
        accountId: 'ACC-20240115-001',
        amount: 2580000,
        currency: 'CNY',
        counterparty: '某科技有限公司',
        transactionTime: '2024-03-01 09:23:45',
        transactionId: 'TXN-20240301-892345',
        riskIndicators: ['金额超阈值', '新开立账户', '对手方首次交易']
      }),
      amount: 2580000,
      currency: 'CNY',
      riskLevel: 'HIGH',
      status: 'REVIEWING',
      assigneeId: officer1.id,
    }
  });

  const rp2 = await prisma.riskPoint.create({
    data: {
      taskId: task2.id,
      batchNo: `BATCH-${Date.now()}-002`,
      riskType: '洗钱风险',
      bizLine: '支付业务',
      subject: '账户ACC-20240220-033 一小时内发起47笔小额转账',
      detail: JSON.stringify({
        accountId: 'ACC-20240220-033',
        txnCount: 47,
        totalAmount: 94000,
        avgAmount: 2000,
        timeWindow: '1小时',
        counterparties: 23,
        riskIndicators: ['高频交易', '化整为零', '多对手方']
      }),
      amount: 94000,
      currency: 'CNY',
      riskLevel: 'HIGH',
      status: 'HAS_RISK',
      assigneeId: officer2.id,
      reviewNote: '账户存在明显化零为整交易特征，判定为有风险，已推送业务负责人处理',
      reviewedAt: new Date(Date.now() - 3600000 * 2),
    }
  });

  const rp3 = await prisma.riskPoint.create({
    data: {
      taskId: task3.id,
      batchNo: `BATCH-${Date.now()}-003`,
      riskType: '合规风险',
      bizLine: '资金运营',
      subject: '账户ACC-20240118-012 向美国账户汇款56万美元',
      detail: JSON.stringify({
        accountId: 'ACC-20240118-012',
        amount: 560000,
        currency: 'USD',
        counterpartyCountry: 'US',
        counterpartyBank: 'Bank of America',
        transactionTime: '2024-03-01 14:30:00',
        riskIndicators: ['大额跨境', '非常规目的地']
      }),
      amount: 560000,
      currency: 'USD',
      riskLevel: 'MEDIUM',
      status: 'CLOSED',
      assigneeId: officer1.id,
      reviewNote: '经核查，该笔转账为企业正常对外贸易款项，附有合同及海关文件，判定为无风险',
      reviewedAt: new Date(Date.now() - 86400000),
      closedAt: new Date(Date.now() - 82800000),
      closedReason: '经审核，属于正常跨境贸易结算，已核实相关单据，执行闭环',
    }
  });

  const rp4 = await prisma.riskPoint.create({
    data: {
      taskId: task4.id,
      batchNo: `BATCH-${Date.now()}-004`,
      riskType: '账户安全风险',
      bizLine: '用户安全',
      subject: '用户 USER-88991 一小时内登录失败12次',
      detail: JSON.stringify({
        userId: 'USER-88991',
        failCount: 12,
        timeWindow: '1小时',
        ips: ['192.168.1.100', '10.0.0.55'],
        lastFailTime: '2024-03-01 16:45:23',
        riskIndicators: ['多次失败', '异地IP']
      }),
      riskLevel: 'MEDIUM',
      status: 'PENDING',
      assigneeId: officer2.id,
    }
  });

  const rp5 = await prisma.riskPoint.create({
    data: {
      taskId: task1.id,
      batchNo: `BATCH-${Date.now()}-005`,
      riskType: '大额交易风险',
      bizLine: '资金运营',
      subject: '账户ACC-20240301-099 连续3日发起合计1200万元转账',
      detail: JSON.stringify({
        accountId: 'ACC-20240301-099',
        totalAmount: 12000000,
        txnCount: 15,
        days: 3,
        riskIndicators: ['累计大额', '高频交易', '资金归集']
      }),
      amount: 12000000,
      currency: 'CNY',
      riskLevel: 'HIGH',
      status: 'HANDLING',
      assigneeId: officer1.id,
      reviewNote: '累计金额超过限额，资金流向可疑，判定为有风险',
      reviewedAt: new Date(Date.now() - 86400000 * 2),
    }
  });

  console.log('✅ 风险点创建完成');

  // 创建风险处置记录
  const record1 = await prisma.riskRecord.create({
    data: {
      riskPointId: rp2.id,
      bizOwnerId: bizOwner1.id,
      status: 'SUBMITTED',
      handleNote: '针对该账户已进行深入调查，该账户属于电商平台商家账户，每日小额收款为正常业务模式。已与账户实控人核实，提供了平台入驻协议及流水对账单。',
      handleResult: '经核实，该账户为注册电商平台商家，小额高频交易为正常收款行为，不构成洗钱风险。建议将该账户加入白名单。',
      submittedAt: new Date(Date.now() - 3600000),
    }
  });

  await prisma.riskAttachment.create({
    data: {
      riskRecordId: record1.id,
      fileName: '电商平台入驻协议.pdf',
      fileSize: 245760,
      filePath: '/uploads/demo/agreement.pdf',
      mimeType: 'application/pdf',
      uploaderId: bizOwner1.id,
    }
  });

  await prisma.riskComment.create({
    data: {
      riskRecordId: record1.id,
      userId: officer2.id,
      content: '请业务负责人补充账户近3个月完整流水记录，以及平台方的商户认证证明。',
    }
  });

  await prisma.riskComment.create({
    data: {
      riskRecordId: record1.id,
      userId: bizOwner1.id,
      content: '已上传相关证明文件，该账户为我司运营的正规电商平台认证商户，所有交易均有对应订单记录，请审核员复核。',
    }
  });

  const record2 = await prisma.riskRecord.create({
    data: {
      riskPointId: rp5.id,
      bizOwnerId: bizOwner1.id,
      status: 'HANDLING',
      handleNote: '正在核实账户实控人身份及资金用途，预计明日提交完整处理方案。',
    }
  });

  await prisma.riskComment.create({
    data: {
      riskRecordId: record2.id,
      userId: officer1.id,
      content: '该风险点优先级高，请在24小时内提交处置方案及相关证明材料。',
    }
  });

  console.log('✅ 风险处置记录创建完成');

  // 创建归档记录
  await prisma.riskArchive.create({
    data: {
      riskPointId: rp3.id,
      riskType: '合规风险',
      bizLine: '资金运营',
      subject: rp3.subject,
      riskLevel: 'MEDIUM',
      finalStatus: '无风险闭环',
      handleResult: '经审核，属于正常跨境贸易结算，已核实相关单据，风险点判定为无风险，执行闭环归档。',
      duration: 1,
      archivedAt: new Date(Date.now() - 82800000),
    }
  });

  console.log('✅ 归档记录创建完成');
  console.log('');
  console.log('🎉 数据库初始化完成！');
  console.log('');
  console.log('测试账号：');
  console.log('  管理员:       admin / 123456');
  console.log('  风控专员1:    zhangyuan / 123456');
  console.log('  风控专员2:    linmei / 123456');
  console.log('  业务负责人1:  wangqiang / 123456');
  console.log('  业务负责人2:  lixia / 123456');
}

main()
  .catch((e) => {
    console.error('种子数据初始化失败:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
