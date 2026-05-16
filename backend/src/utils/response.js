/**
 * 统一成功响应
 */
const successResponse = (res, data = null, message = '操作成功') => {
  return res.status(200).json({
    success: true,
    code: 200,
    message,
    data
  });
};

/**
 * 统一分页成功响应
 */
const pageResponse = (res, list, total, page, pageSize, message = '获取成功') => {
  return res.status(200).json({
    success: true,
    code: 200,
    message,
    data: {
      list,
      pagination: {
        total,
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        totalPages: Math.ceil(total / pageSize)
      }
    }
  });
};

/**
 * 统一错误响应
 */
const errorResponse = (res, message = '操作失败', statusCode = 400, errors = null) => {
  const response = {
    success: false,
    code: statusCode,
    message
  };
  
  if (errors) {
    response.errors = errors;
  }
  
  return res.status(statusCode).json(response);
};

module.exports = {
  successResponse,
  pageResponse,
  errorResponse
};
