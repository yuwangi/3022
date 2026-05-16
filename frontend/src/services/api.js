import axios from 'axios';
import { message } from 'antd';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api', // 开发环境中由 vite 代理，生产环境中 Nginx 代理通常也在根域名下
  timeout: 10000,
});

// 请求拦截，注入 token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 响应拦截，统一错误处理
api.interceptors.response.use(
  (response) => {
    // 假设后端格式为 { success, code, message, data }
    const res = response.data;
    if (res.success) {
      return res.data;
    }
    // 处理后端明确返回的失败
    message.error(res.message || '操作失败');
    return Promise.reject(new Error(res.message || 'Error'));
  },
  (error) => {
    const res = error.response?.data;
    
    // 如果是 401 且不是登录接口，清除 token 并跳转
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    
    message.error(res?.message || '网络请求异常，请稍后重试');
    return Promise.reject(error);
  }
);

export default api;
