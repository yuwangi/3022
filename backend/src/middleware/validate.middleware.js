const { validationResult } = require('express-validator');
const { errorResponse } = require('../utils/response');

/**
 * 验证请求参数中间件
 * 与 express-validator 结合使用
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    // 格式化错误信息
    const formattedErrors = errors.array().reduce((acc, curr) => {
      acc[curr.path] = curr.msg;
      return acc;
    }, {});
    
    // 获取第一个错误消息作为主要提示
    const firstErrorMessage = errors.array()[0].msg;
    
    return errorResponse(res, firstErrorMessage, 400, formattedErrors);
  }
  next();
};

module.exports = {
  validate
};
