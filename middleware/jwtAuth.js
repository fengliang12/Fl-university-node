const jwt = require('jsonwebtoken');

// JWT密钥 - 应该与auth.js中的保持一致
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

/**
 * JWT认证中间件
 * 验证请求头中的JWT Token
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access token required' });
  }

  const token = authHeader.substring(7); // 移除 'Bearer ' 前缀

  try {
    // 验证JWT Token
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // 将用户信息添加到请求对象中
    req.user = {
      userId: decoded.userId,
      walletAddress: decoded.walletAddress,
      iat: decoded.iat
    };
    
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    } else if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token' });
    } else {
      console.error('JWT verification error:', error);
      return res.status(500).json({ error: 'Token verification failed' });
    }
  }
}

/**
 * 可选的JWT认证中间件
 * 如果有Token则验证，没有Token则继续执行
 */
function optionalAuthenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    // 没有Token，继续执行但不设置用户信息
    return next();
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      userId: decoded.userId,
      walletAddress: decoded.walletAddress,
      iat: decoded.iat
    };
  } catch (error) {
    // Token无效，但不阻止请求继续
    console.warn('Optional JWT verification failed:', error.message);
  }
  
  next();
}

module.exports = {
  authenticateToken,
  optionalAuthenticateToken
};