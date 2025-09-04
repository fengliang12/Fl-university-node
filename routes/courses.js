const express = require('express');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs-extra');
const path = require('path');
const { authenticateToken } = require('../middleware/jwtAuth');

const router = express.Router();
const DATA_DIR = process.env.DATA_DIR || './data';
const COURSES_FILE = path.join(DATA_DIR, 'courses.json');
const PURCHASES_FILE = path.join(DATA_DIR, 'purchases.json');

// 确保数据目录和文件存在
const ensureDataFiles = async () => {
  await fs.ensureDir(DATA_DIR);
  
  if (!await fs.pathExists(COURSES_FILE)) {
    await fs.writeJson(COURSES_FILE, []);
  }
  
  if (!await fs.pathExists(PURCHASES_FILE)) {
    await fs.writeJson(PURCHASES_FILE, []);
  }
};

// 读取课程数据
const readCourses = async () => {
  await ensureDataFiles();
  return await fs.readJson(COURSES_FILE);
};

// 写入课程数据
const writeCourses = async (courses) => {
  await ensureDataFiles();
  await fs.writeJson(COURSES_FILE, courses, { spaces: 2 });
};

// 读取购买记录
const readPurchases = async () => {
  await ensureDataFiles();
  return await fs.readJson(PURCHASES_FILE);
};

// 写入购买记录
const writePurchases = async (purchases) => {
  await ensureDataFiles();
  await fs.writeJson(PURCHASES_FILE, purchases, { spaces: 2 });
};



// 1. 创建课程接口（需要认证）
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { title, description, level, duration, price, category, instructor } = req.body;
    const walletAddress = req.user.walletAddress;
    
    // 验证必填字段
    if (!title || !description || !level || !duration || !price || !category) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['title', 'description', 'level', 'duration', 'price', 'category']
      });
    }
    
    const courses = await readCourses();
    
    const newCourse = {
      id: uuidv4(),
      title,
      description,
      level,
      duration,
      price: parseFloat(price),
      category,
      instructor: instructor || 'Anonymous',
      walletAddress: walletAddress,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      students: 0,
      rating: 0,
      reviews: [],
      status: 'active'
    };
    
    courses.push(newCourse);
    await writeCourses(courses);
    
    res.status(201).json({
      message: 'Course created successfully',
      course: newCourse
    });
  } catch (error) {
    console.error('Create course error:', error);
    res.status(500).json({ error: 'Failed to create course' });
  }
});

// 2. 获取课程列表接口
router.get('/', async (req, res) => {
  try {
    const { category, level, page = 1, limit = 10, search } = req.query;
    
    let courses = await readCourses();
    
    // 过滤条件
    if (category) {
      courses = courses.filter(course => course.category === category);
    }
    
    if (level) {
      courses = courses.filter(course => course.level === level);
    }
    
    if (search) {
      const searchLower = search.toLowerCase();
      courses = courses.filter(course => 
        course.title.toLowerCase().includes(searchLower) ||
        course.description.toLowerCase().includes(searchLower) ||
        course.instructor.toLowerCase().includes(searchLower)
      );
    }
    
    // 只返回活跃状态的课程
    courses = courses.filter(course => course.status === 'active');
    
    // 分页
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedCourses = courses.slice(startIndex, endIndex);
    
    res.json({
      courses: paginatedCourses,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(courses.length / limit),
        totalCourses: courses.length,
        hasNext: endIndex < courses.length,
        hasPrev: startIndex > 0
      }
    });
  } catch (error) {
    console.error('Get courses error:', error);
    res.status(500).json({ error: 'Failed to fetch courses' });
  }
});



// 4. 用户购买课程接口（需要认证）
router.post('/:id/purchase', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { transactionHash, paymentAmount } = req.body;
    const walletAddress = req.user.walletAddress;
    
    if (!transactionHash || !paymentAmount) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['transactionHash', 'paymentAmount']
      });
    }
    
    const courses = await readCourses();
    const purchases = await readPurchases();
    
    const course = courses.find(c => c.id === id);
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }
    
    // 检查是否已经购买过（基于钱包地址）
    const existingPurchase = purchases.find(p => 
      p.courseId === id && p.walletAddress === walletAddress
    );
    
    if (existingPurchase) {
      return res.status(400).json({ error: 'Course already purchased' });
    }
    
    // 创建购买记录
    const purchase = {
      id: uuidv4(),
      courseId: id,
      walletAddress: walletAddress,
      transactionHash,
      paymentAmount: parseFloat(paymentAmount),
      purchaseDate: new Date().toISOString(),
      status: 'completed'
    };
    
    purchases.push(purchase);
    await writePurchases(purchases);
    
    // 更新课程学生数
    course.students += 1;
    course.updatedAt = new Date().toISOString();
    await writeCourses(courses);
    
    res.status(201).json({
      message: 'Course purchased successfully',
      purchase
    });
  } catch (error) {
    console.error('Purchase course error:', error);
    res.status(500).json({ error: 'Failed to purchase course' });
  }
});

// 5. 获取用户购买的课程列表接口（需要认证）
router.get('/user/purchases', authenticateToken, async (req, res) => {
  try {
    const walletAddress = req.user.walletAddress;
    const { page = 1, limit = 10 } = req.query;
    
    const purchases = await readPurchases();
    const courses = await readCourses();
    
    // 获取用户的购买记录
    const userPurchases = purchases.filter(p => p.walletAddress === walletAddress);
    
    // 关联课程信息
    const purchasedCourses = userPurchases.map(purchase => {
      const course = courses.find(c => c.id === purchase.courseId);
      return {
        ...purchase,
        course: course || null
      };
    }).filter(item => item.course !== null);
    
    // 分页
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedPurchases = purchasedCourses.slice(startIndex, endIndex);
    
    res.json({
      purchases: paginatedPurchases,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(purchasedCourses.length / limit),
        totalPurchases: purchasedCourses.length,
        hasNext: endIndex < purchasedCourses.length,
        hasPrev: startIndex > 0
      }
    });
  } catch (error) {
    console.error('Get user purchases error:', error);
    res.status(500).json({ error: 'Failed to fetch user purchases' });
  }
});

// 6. 获取用户创建的课程列表接口（需要认证）
router.get('/user/created', authenticateToken, async (req, res) => {
  try {
    const walletAddress = req.user.walletAddress;
    const { page = 1, limit = 10, status } = req.query;
    
    let courses = await readCourses();
    
    // 过滤用户创建的课程
    courses = courses.filter(course => course.walletAddress === walletAddress);
    
    // 按状态过滤
    if (status) {
      courses = courses.filter(course => course.status === status);
    }
    
    // 按创建时间倒序排列
    courses.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    // 分页
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedCourses = courses.slice(startIndex, endIndex);
    
    res.json({
      courses: paginatedCourses,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(courses.length / limit),
        totalCourses: courses.length,
        hasNext: endIndex < courses.length,
        hasPrev: startIndex > 0
      }
    });
  } catch (error) {
    console.error('Get user created courses error:', error);
    res.status(500).json({ error: 'Failed to fetch user created courses' });
  }
});



module.exports = router;