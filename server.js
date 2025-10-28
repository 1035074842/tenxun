const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// 使用云平台兼容的数据存储路径
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'records.json');

// 确保数据目录存在
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// 初始化数据文件
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
}

// 读取数据函数
function readData() {
    try {
        if (!fs.existsSync(DATA_FILE)) {
            return [];
        }
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('读取数据失败:', error);
        return [];
    }
}

// 写入数据函数
function writeData(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (error) {
        console.error('写入数据失败:', error);
        return false;
    }
}

// API路由（保持原有路由不变）
app.post('/api/checkin', (req, res) => {
    const { gameName, map, date, time } = req.body;
    
    if (!gameName || !map || !date || !time) {
        return res.json({ success: false, msg: '缺少必要参数' });
    }
    
    const records = readData();
    
    // 检查今天是否已经打卡
    const todayCheckin = records.find(record => 
        record.gameName === gameName && record.date === date
    );
    
    if (todayCheckin) {
        return res.json({ success: false, msg: '今天已经打卡过了！' });
    }
    
    // 添加新记录
    const newRecord = {
        id: Date.now().toString(),
        gameName,
        map,
        date,
        time,
        timestamp: new Date().toISOString()
    };
    
    records.push(newRecord);
    
    if (writeData(records)) {
        res.json({ success: true, msg: '打卡成功！', data: newRecord });
    } else {
        res.json({ success: false, msg: '打卡失败，请重试' });
    }
});

// 获取所有记录
app.get('/api/records', (req, res) => {
    const records = readData();
    res.json({ success: true, data: records });
});

// 统计接口
app.get('/api/stats', (req, res) => {
    const records = readData();
    
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split('T')[0];
    
    const recentRecords = records.filter(record => record.date >= thirtyDaysAgoStr);
    
    const memberStats = {};
    recentRecords.forEach(record => {
        memberStats[record.gameName] = (memberStats[record.gameName] || 0) + 1;
    });
    
    res.json({ 
        success: true, 
        data: {
            memberStats,
            totalRecords: recentRecords.length,
            period: `${thirtyDaysAgoStr} 至 ${new Date().toISOString().split('T')[0]}`
        }
    });
});

// 提供前端页面
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 健康检查接口（云平台需要）
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 启动服务器
app.listen(PORT, () => {
    console.log(`服务器运行在端口 ${PORT}`);
    console.log(`数据存储路径: ${DATA_FILE}`);
});