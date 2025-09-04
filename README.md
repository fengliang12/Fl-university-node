# FL University Node.js Backend

基于Express.js的FL大学后端API服务器，提供课程管理和用户管理功能。

## 功能特性

### 课程管理
- ✅ 创建课程
- ✅ 获取课程列表（支持分页、搜索、过滤）
- ✅ 获取课程详情
- ✅ 课程购买
- ✅ 获取用户购买的课程列表
- ✅ 获取用户创建的课程列表
- ✅ 更新课程状态

### 用户管理
- ✅ 用户注册/登录
- ✅ 获取用户信息
- ✅ 更新用户统计信息

## 数据存储方案

### 推荐的存储方案

#### 1. JSON文件存储（当前实现）
**适用场景：** 开发环境、小规模应用、快速原型

**优点：**
- 无需额外数据库配置
- 开发简单快速
- 数据可读性强
- 易于备份和迁移

**缺点：**
- 并发性能有限
- 不适合大量数据
- 缺乏复杂查询能力

**数据文件结构：**
```
data/
├── courses.json     # 课程数据
├── purchases.json   # 购买记录
└── users.json       # 用户数据
```

#### 2. SQLite数据库（推荐用于生产环境）
**适用场景：** 中小型应用、单机部署

**优点：**
- 支持SQL查询
- 事务支持
- 更好的并发性能
- 数据完整性保证

#### 3. PostgreSQL/MySQL（大规模应用）
**适用场景：** 大型应用、高并发、分布式部署

**优点：**
- 高性能
- 完整的ACID支持
- 丰富的功能特性
- 集群支持

#### 4. MongoDB（文档数据库）
**适用场景：** 灵活的数据结构、快速开发

**优点：**
- 灵活的文档结构
- 水平扩展能力
- 丰富的查询功能

## 安装和运行

### 1. 安装依赖
```bash
cd Fl-university-node
npm install
```

### 2. 环境配置
复制并编辑环境变量文件：
```bash
cp .env.example .env
```

### 3. 启动服务器

**开发模式（自动重启）：**
```bash
npm run dev
```

**生产模式：**
```bash
npm start
```

服务器将在 `http://localhost:3001` 启动

## API接口文档

### 课程相关接口

#### 1. 创建课程
```http
POST /api/courses
Content-Type: application/json

{
  "title": "Web3基础开发",
  "description": "学习Web3开发基础知识",
  "level": "初级",
  "duration": "8周",
  "price": 0.1,
  "category": "Web3基础",
  "instructor": "张老师",
  "walletAddress": "0x..."
}
```

#### 2. 获取课程列表
```http
GET /api/courses?page=1&limit=10&category=Web3基础&level=初级&search=区块链
```

#### 3. 获取课程详情
```http
GET /api/courses/:courseId
```

#### 4. 购买课程
```http
POST /api/courses/:courseId/purchase
Content-Type: application/json

{
  "walletAddress": "0x...",
  "transactionHash": "0x...",
  "paymentAmount": 0.1
}
```

#### 5. 获取用户购买的课程
```http
GET /api/courses/user/:walletAddress/purchases?page=1&limit=10
```

#### 6. 获取用户创建的课程
```http
GET /api/courses/user/:walletAddress/created?page=1&limit=10&status=active
```

### 用户相关接口

#### 1. 创建/更新用户资料
```http
POST /api/users/profile
Content-Type: application/json

{
  "walletAddress": "0x...",
  "username": "用户名",
  "email": "user@example.com",
  "avatar": "头像URL"
}
```

#### 2. 获取用户信息
```http
GET /api/users/:walletAddress
```

## 数据模型

### 课程模型
```javascript
{
  id: "uuid",
  title: "课程标题",
  description: "课程描述",
  level: "初级|中级|高级",
  duration: "课程时长",
  price: 0.1,
  category: "课程分类",
  instructor: "讲师姓名",
  walletAddress: "创建者钱包地址",
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
  students: 0,
  rating: 0,
  reviews: [],
  status: "active|inactive|draft"
}
```

### 购买记录模型
```javascript
{
  id: "uuid",
  courseId: "课程ID",
  walletAddress: "购买者钱包地址",
  transactionHash: "交易哈希",
  paymentAmount: 0.1,
  purchaseDate: "2024-01-01T00:00:00.000Z",
  status: "completed|pending|failed"
}
```

### 用户模型
```javascript
{
  id: "uuid",
  walletAddress: "钱包地址",
  username: "用户名",
  email: "邮箱",
  avatar: "头像URL",
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
  lastLoginAt: "2024-01-01T00:00:00.000Z",
  totalPurchases: 0,
  totalSpent: 0,
  coursesCreated: 0,
  reputation: 0
}
```

## 安全考虑

- 使用Helmet.js增强安全性
- CORS配置限制跨域访问
- 输入验证和数据清理
- 错误处理不暴露敏感信息
- 文件上传大小限制

## 部署建议

### 开发环境
- 使用JSON文件存储
- 启用详细错误信息
- 使用nodemon自动重启

### 生产环境
- 迁移到数据库存储（SQLite/PostgreSQL）
- 配置反向代理（Nginx）
- 启用HTTPS
- 配置日志记录
- 使用PM2进程管理
- 定期备份数据

## 扩展建议

1. **数据库迁移**：从JSON文件迁移到关系型数据库
2. **缓存层**：添加Redis缓存提升性能
3. **文件存储**：集成云存储服务（AWS S3、阿里云OSS）
4. **搜索功能**：集成Elasticsearch提升搜索体验
5. **实时通知**：使用WebSocket或Server-Sent Events
6. **API文档**：集成Swagger自动生成API文档
7. **测试覆盖**：添加单元测试和集成测试
8. **监控告警**：集成应用性能监控（APM）

## 许可证

MIT License