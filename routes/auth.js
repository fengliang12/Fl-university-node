const express = require('express');
const jwt = require('jsonwebtoken');
const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');

const router = express.Router();

// JWT密钥 - 在生产环境中应该使用环境变量
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Nonce存储 - 在生产环境中应该使用Redis或数据库
const nonces = new Map();

// 数据文件路径
const usersFilePath = path.join(__dirname, '../data/users.json');

// 读取用户数据
function readUsers() {
  try {
    if (fs.existsSync(usersFilePath)) {
      const data = fs.readFileSync(usersFilePath, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error reading users file:', error);
  }
  return [];
}

// 写入用户数据
function writeUsers(users) {
  try {
    fs.writeFileSync(usersFilePath, JSON.stringify(users, null, 2));
  } catch (error) {
    console.error('Error writing users file:', error);
  }
}

// 生成随机Nonce
function generateNonce() {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

// 创建签名消息
function createSignMessage(nonce, address) {
  return `Welcome to FL University!\n\nPlease sign this message to authenticate your wallet.\n\nNonce: ${nonce}\nWallet: ${address}`;
}

/**
 * GET /api/auth/nonce
 * 获取用于签名的Nonce
 */
router.get('/nonce', (req, res) => {
  try {
    const { address } = req.query;
    
    if (!address) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }

    // 验证地址格式
    if (!ethers.isAddress(address)) {
      return res.status(400).json({ error: 'Invalid wallet address format' });
    }

    // 生成新的Nonce
    const nonce = generateNonce();
    const timestamp = Date.now();
    
    // 存储Nonce（5分钟有效期）
    nonces.set(address.toLowerCase(), {
      nonce,
      timestamp,
      used: false
    });

    // 创建待签名消息
    const message = createSignMessage(nonce, address);

    res.json({
      nonce,
      message,
      address: address.toLowerCase()
    });
  } catch (error) {
    console.error('Error generating nonce:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/auth/verify
 * 验证签名并生成JWT Token
 */
router.post('/verify', async (req, res) => {
  try {
    const { address, signature, message } = req.body;

    if (!address || !signature || !message) {
      return res.status(400).json({ error: 'Address, signature, and message are required' });
    }

    const normalizedAddress = address.toLowerCase();
    
    // 检查Nonce是否存在且未使用
    const nonceData = nonces.get(normalizedAddress);
    if (!nonceData) {
      return res.status(400).json({ error: 'No nonce found for this address' });
    }

    if (nonceData.used) {
      return res.status(400).json({ error: 'Nonce already used' });
    }

    // 检查Nonce是否过期（5分钟）
    const now = Date.now();
    if (now - nonceData.timestamp > 5 * 60 * 1000) {
      nonces.delete(normalizedAddress);
      return res.status(400).json({ error: 'Nonce expired' });
    }

    // 验证消息格式
    const expectedMessage = createSignMessage(nonceData.nonce, address);
    if (message !== expectedMessage) {
      return res.status(400).json({ error: 'Invalid message format' });
    }

    try {
      // 验证签名
      const recoveredAddress = ethers.verifyMessage(message, signature);
      
      if (recoveredAddress.toLowerCase() !== normalizedAddress) {
        return res.status(401).json({ error: 'Signature verification failed' });
      }

      // 标记Nonce为已使用
      nonceData.used = true;

      // 读取现有用户数据
      let users = readUsers();
      
      // 查找或创建用户
      let user = users.find(u => u.walletAddress.toLowerCase() === normalizedAddress);
      if (!user) {
        user = {
          id: users.length + 1,
          walletAddress: normalizedAddress,
          createdAt: new Date().toISOString(),
          lastLoginAt: new Date().toISOString()
        };
        users.push(user);
      } else {
        user.lastLoginAt = new Date().toISOString();
      }

      // 保存用户数据
      writeUsers(users);

      // 生成JWT Token（24小时有效期）
      const token = jwt.sign(
        {
          userId: user.id,
          walletAddress: normalizedAddress,
          iat: Math.floor(Date.now() / 1000)
        },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      // 清理过期的Nonce（可选的清理逻辑）
      setTimeout(() => {
        nonces.delete(normalizedAddress);
      }, 60000); // 1分钟后清理

      res.json({
        success: true,
        token,
        user: {
          id: user.id,
          walletAddress: user.walletAddress,
          createdAt: user.createdAt,
          lastLoginAt: user.lastLoginAt
        }
      });

    } catch (signatureError) {
      console.error('Signature verification error:', signatureError);
      return res.status(401).json({ error: 'Invalid signature' });
    }

  } catch (error) {
    console.error('Error verifying signature:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/auth/refresh
 * 刷新JWT Token
 */
router.post('/refresh', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.substring(7);
    
    // 验证现有token（忽略过期）
    jwt.verify(token, JWT_SECRET, { ignoreExpiration: true }, (err, decoded) => {
      if (err && err.name !== 'TokenExpiredError') {
        return res.status(401).json({ error: 'Invalid token' });
      }

      // 生成新的token
      const newToken = jwt.sign(
        {
          userId: decoded.userId,
          walletAddress: decoded.walletAddress,
          iat: Math.floor(Date.now() / 1000)
        },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      res.json({
        success: true,
        token: newToken
      });
    });

  } catch (error) {
    console.error('Error refreshing token:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;