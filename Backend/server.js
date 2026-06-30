// Backend/server.js
const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const multer = require("multer");
const path = require("path");

// Configure multer for image upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ["image/jpeg", "image/png", "image/jpg", "image/webp", "image/avif"];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(null, false);
    return cb(new Error("Only images are allowed"));
  }
};

const upload = multer({ 
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
});

const app = express();
app.use(express.json());
app.use(cors());
app.use("/uploads", express.static("uploads"));



// Environment variables
const MONGODB_URI = process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET;
const PORT = process.env.PORT || 5000;

// MongoDB Connection
mongoose.connect(MONGODB_URI)
  .then(() => console.log("✅ MongoDB Atlas Connected Successfully!"))
  .catch(err => console.log("❌ MongoDB Connection Error:", err));

// ============ SCHEMAS ============

// User Schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'customer'], default: 'customer' },
  status: { type: String, enum: ['active', 'blocked'], default: 'active' },
  profileImage: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model("User", userSchema);

// Product Schema
const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  description: { type: String, required: true },
  category: { type: String, required: true, enum: ['Succulents Plants', 'Indoor Plants', 'Outdoor Plants'] },
  image: { type: String, required: true }, 
  stock: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

const Product = mongoose.model("Product", productSchema);

// Order Schema
const orderSchema = new mongoose.Schema({
  orderId: { type: String, unique: true },
  customer: { type: String, required: true },
  email: { type: String, required: true },
  products: [{
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    name: String,
    quantity: Number,
    price: Number
  }],
  total: { type: Number, required: true },
  status: { 
    type: String, 
    enum: ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
    default: 'Pending'
  },
  paymentMethod: { type: String, enum: ['Card', 'Cash', 'Bank Transfer'], default: 'Card' },
  shippingAddress: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const Order = mongoose.model("Order", orderSchema);

// Helper function
const generateOrderId = () => '#' + Math.floor(Math.random() * 9000 + 1000);

// ============ MIDDLEWARE ============

// Verify JWT token middleware
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ success: false, message: "Access denied. No token provided." });
  }
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ success: false, message: "Invalid token" });
  }
};

// Check if user is admin middleware
const isAdmin = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ success: false, message: "Access denied. Admin rights required." });
    }
    next();
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ============ AUTH APIS ============

app.get("/", (req, res) => {
  res.json({ message: "Planto Backend API is running!" });
});

app.post("/api/auth/signup", async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ success: false, message: "Please provide all required fields" });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ username, email, password: hashedPassword });
    await user.save();

    const token = jwt.sign({ userId: user._id, email: user.email, username: user.username }, JWT_SECRET, { expiresIn: "7d" });

    res.status(201).json({
      success: true,
      message: "User created successfully",
      token,
      user: { id: user._id, role: user.role, status: user.status, username: user.username, email: user.email }
    });
  } catch (error) {
    console.error("Signup error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Please provide email and password" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ success: false, message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Invalid credentials" });
    }

    const token = jwt.sign({ userId: user._id, email: user.email, username: user.username }, JWT_SECRET, { expiresIn: "7d" });

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: { id: user._id, username: user.username,  role: user.role,  status: user.status, email: user.email }
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.get("/api/auth/verify", async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({ success: false, message: "No token provided" });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId).select("-password");
    if (!user) {
      return res.status(401).json({ success: false, message: "User not found" });
    }

    res.json({ success: true, user });
  } catch (error) {
    res.status(401).json({ success: false, message: "Invalid token" });
  }
});

// ============ USER APIS ============

// ============ PROTECTED USER APIS (Admin only) ============

// Get all users (Admin only)
app.get("/api/users", verifyToken, isAdmin, async (req, res) => {
  try {
    const users = await User.find().select("-password");
    res.json({ success: true, count: users.length, users });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get user stats (Admin only)
app.get("/api/users/stats/summary", verifyToken, isAdmin, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ status: 'active' });
    const blockedUsers = await User.countDocuments({ status: 'blocked' });
    const adminUsers = await User.countDocuments({ role: 'admin' });
    
    res.json({ success: true, stats: { totalUsers, activeUsers, blockedUsers, adminUsers } });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Update user role (Admin only - cannot change own role)
app.put("/api/users/:id/role", verifyToken, isAdmin, async (req, res) => {
  try {
    const { role } = req.body;
    const targetUserId = req.params.id;
    
    // Prevent admin from changing their own role
    if (targetUserId === req.user.userId) {
      return res.status(403).json({ success: false, message: "You cannot change your own role" });
    }
    
    const user = await User.findByIdAndUpdate(targetUserId, { role }, { new: true }).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Update user status (Admin only - cannot block/unblock self)
app.put("/api/users/:id/status", verifyToken, isAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const targetUserId = req.params.id;
    
    // Prevent admin from blocking/unblocking themselves
    if (targetUserId === req.user.userId) {
      return res.status(403).json({ success: false, message: "You cannot change your own status" });
    }
    
    const user = await User.findByIdAndUpdate(targetUserId, { status }, { new: true }).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Delete user (Admin only - cannot delete self)
app.delete("/api/users/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const targetUserId = req.params.id;
    
    // Prevent admin from deleting themselves
    if (targetUserId === req.user.userId) {
      return res.status(403).json({ success: false, message: "You cannot delete your own account" });
    }
    
    const user = await User.findByIdAndDelete(targetUserId);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    res.json({ success: true, message: "User deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get single user (Admin only)
app.get("/api/users/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Update user (Admin only)
app.put("/api/users/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const { username, email } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { username, email }, { new: true }).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    res.json({ success: true, message: "User updated", user });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ============ PRODUCT APIS ============

// Get all products (Public - anyone can view)
// Get all products (Public - anyone can view)
app.get("/api/products", async (req, res) => {
  try {
    let filter = {};
    
    // If category parameter is provided, filter by it
    if (req.query.category) {
      filter.category = req.query.category;
    }
    
    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get single product (Public - anyone can view)
app.get("/api/products/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: "Product not found" });
    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Create product (Admin only)
app.post("/api/products", verifyToken, isAdmin, upload.single("image"), async (req, res) => {
  try {
    const { name, price, description, category, stock } = req.body;
    
    const imagePath = req.file ? `/uploads/${req.file.filename}` : "";
    
    const product = new Product({
      name,
      price,
      description,
      category,
      image: imagePath,
      stock
    });
    
    await product.save();
    res.status(201).json({ success: true, product });
  } catch (error) {
    console.error("Error creating product:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update product (Admin only)
app.put("/api/products/:id", verifyToken, isAdmin, upload.single("image"), async (req, res) => {
  try {
    const { name, price, description, category, stock } = req.body;
    
    const updateData = { name, price, description, category, stock };
    
    if (req.file) {
      updateData.image = `/uploads/${req.file.filename}`;
    }
    
    const product = await Product.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (!product) return res.status(404).json({ success: false, message: "Product not found" });
    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Delete product (Admin only)
app.delete("/api/products/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: "Product not found" });
    res.json({ success: true, message: "Product deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ============ ORDER APIS ============

app.get("/api/orders", async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.get("/api/orders/:id", async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });
    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.post("/api/orders", async (req, res) => {
  try {
    const order = new Order({ ...req.body, orderId: generateOrderId() });
    await order.save();
    res.status(201).json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.put("/api/orders/:id", async (req, res) => {
  try {
    const order = await Order.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });
    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.delete("/api/orders/:id", async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });
    res.json({ success: true, message: "Order deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.get("/api/orders/stats/summary", async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const pendingOrders = await Order.countDocuments({ status: 'Pending' });
    const shippedOrders = await Order.countDocuments({ status: 'Shipped' });
    const deliveredOrders = await Order.countDocuments({ status: 'Delivered' });
    const revenueResult = await Order.aggregate([
      { $match: { status: 'Delivered' } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]);
    
    res.json({ success: true, stats: { 
      totalOrders, pendingOrders, shippedOrders, deliveredOrders,
      totalRevenue: revenueResult[0]?.total || 0 
    } });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ============ DASHBOARD APIS ============

app.get("/api/dashboard/stats", async (req, res) => {
  try {
    const [totalProducts, totalOrders, totalUsers] = await Promise.all([
      Product.countDocuments(),
      Order.countDocuments(),
      User.countDocuments()
    ]);
    
    // Calculate total revenue from delivered orders
    const revenueResult = await Order.aggregate([
      { $match: { status: 'Delivered' } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]);
    const totalRevenue = revenueResult[0]?.total || 0;
    
    res.json({ success: true, stats: { totalProducts, totalOrders, totalUsers, totalRevenue } });
  } catch (error) {
    res.json({ success: true, stats: { totalProducts: 0, totalOrders: 0, totalUsers: 0, totalRevenue: 0 } });
  }
});

// ============ ANALYTICS APIS ============

// Get main analytics stats
app.get("/api/analytics/stats", async (req, res) => {
  try {
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    const totalUsers = await User.countDocuments();
    
    // Calculate total revenue from delivered orders
    const revenueResult = await Order.aggregate([
      { $match: { status: 'Delivered' } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]);
    const totalRevenue = revenueResult[0]?.total || 0;
    
    res.json({ 
      success: true, 
      stats: { totalProducts, totalOrders, totalUsers, totalRevenue }
    });
  } catch (error) {
    console.error("Analytics stats error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get weekly sales data (last 7 days)
app.get("/api/analytics/sales/weekly", async (req, res) => {
  try {
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const sales = await Order.aggregate([
        {
          $match: {
            status: 'Delivered',
            createdAt: { $gte: date, $lt: nextDate }
          }
        },
        { $group: { _id: null, total: { $sum: '$total' } } }
      ]);
      
      last7Days.push({
        day: date.toLocaleDateString('en-US', { weekday: 'short' }),
        sales: sales[0]?.total || 0
      });
    }
    
    res.json({ success: true, weeklySales: last7Days });
  } catch (error) {
    console.error("Weekly sales error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

//Daily sales data Api
app.get("/api/analytics/sales/daily", async (req, res) => {
  try {
    const dailySales = [];
    const days = 30;
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const sales = await Order.aggregate([
        {
          $match: {
            status: 'Delivered',
            createdAt: { $gte: date, $lt: nextDate }
          }
        },
        { $group: { _id: null, total: { $sum: '$total' } } }
      ]);
      
      dailySales.push({
        day: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        sales: sales[0]?.total || 0
      });
    }
    
    res.json({ success: true, dailySales });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get monthly sales data (last 6 months)
app.get("/api/analytics/sales/monthly", async (req, res) => {
  try {
    const monthlySales = [];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const month = date.getMonth();
      const year = date.getFullYear();
      
      const startDate = new Date(year, month, 1);
      const endDate = new Date(year, month + 1, 0);
      
      const sales = await Order.aggregate([
        {
          $match: {
            status: 'Delivered',
            createdAt: { $gte: startDate, $lt: endDate }
          }
        },
        { $group: { _id: null, total: { $sum: '$total' } } }
      ]);
      
      monthlySales.push({
        month: months[month],
        sales: sales[0]?.total || 0
      });
    }
    
    res.json({ success: true, monthlySales });
  } catch (error) {
    console.error("Monthly sales error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get top selling products
app.get("/api/analytics/top-products", async (req, res) => {
  try {
    const topProducts = await Order.aggregate([
      { $unwind: '$products' },
      {
        $group: {
          _id: '$products.name',
          totalSold: { $sum: '$products.quantity' },
          revenue: { $sum: { $multiply: ['$products.quantity', '$products.price'] } }
        }
      },
      { $sort: { totalSold: -1 } },
      { $limit: 5 }
    ]);
    
    res.json({ success: true, topProducts });
  } catch (error) {
    console.error("Top products error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get category distribution
app.get("/api/analytics/categories", async (req, res) => {
  try {
    const categories = await Product.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ]);
    
    res.json({ success: true, categories });
  } catch (error) {
    console.error("Categories error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get order status distribution
app.get("/api/analytics/order-status", async (req, res) => {
  try {
    const statuses = await Order.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    res.json({ success: true, statuses });
  } catch (error) {
    console.error("Order status error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get recent activity (last 5 orders + last 5 users)
app.get("/api/analytics/recent-activity", async (req, res) => {
  try {
    const recentOrders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('orderId customer total status createdAt');
    
    const recentUsers = await User.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('username email createdAt');
    
    res.json({ success: true, recentOrders, recentUsers });
  } catch (error) {
    console.error("Recent activity error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get orders for specific user (non-admin)
// Get orders for specific user (non-admin)
app.get("/api/orders/user/:userId", verifyToken, async (req, res) => {
  try {
    const orders = await Order.find({ email: req.params.userId }).sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});


// ============ PASSWORD UPDATE API ============

// Update user password
app.put("/api/users/:id/password", verifyToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.params.id;

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Current password is incorrect" });
    }

    // Validate new password
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: "New password must be at least 6 characters" });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    user.password = hashedPassword;
    await user.save();

    res.json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    console.error("Password update error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Update user profile image
app.put("/api/users/:id/profile-image", verifyToken, upload.single("profileImage"), async (req, res) => {
  try {
    const userId = req.params.id;
    
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    
    if (userId !== req.user.userId) {
      return res.status(403).json({ success: false, message: "You can only update your own profile" });
    }
    
    const imagePath = req.file ? `/uploads/${req.file.filename}` : "";
    
    user.profileImage = imagePath;
    await user.save();
    
    res.json({ 
      success: true, 
      message: "Profile image updated",
      user: { id: user._id, username: user.username, email: user.email, profileImage: user.profileImage }
    });
  } catch (error) {
    console.error("Profile image error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ============ USER ROLE API ============

// Update user role (Admin only)
app.put("/api/users/:id/role", verifyToken, isAdmin, async (req, res) => {
  try {
    const { role } = req.body;
    const targetUserId = req.params.id;
    
    // Prevent admin from changing their own role
    if (targetUserId === req.user.userId) {
      return res.status(403).json({ 
        success: false, 
        message: "You cannot change your own role" 
      });
    }
    
    const user = await User.findByIdAndUpdate(
      targetUserId, 
      { role }, 
      { new: true }
    ).select("-password");
    
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: "User not found" 
      });
    }
    
    res.json({ 
      success: true, 
      message: `User role updated to ${role}`,
      user 
    });
  } catch (error) {
    console.error("Role update error:", error);
    res.status(500).json({ 
      success: false, 
      message: "Server error" 
    });
  }
});

const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

// Create Stripe Checkout Session
app.post("/api/create-checkout-session", async (req, res) => {
  try {
    const { items, customer, email, shippingAddress } = req.body;

    const lineItems = items.map((item) => ({
      price_data: {
        currency: "usd",
        product_data: {
          name: item.name,
          images: item.image ? [`http://localhost:5000${item.image}`] : [],
        },
        unit_amount: Math.round(item.price * 100),
      },
      quantity: item.quantity,
    }));

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: lineItems,
      mode: "payment",
      success_url: `${process.env.FRONTEND_URL}/order-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL}/cart`,
      customer_email: email,
      metadata: {
        customer: customer,
        shippingAddress: shippingAddress,
      },
    });

    res.json({ sessionId: session.id, url: session.url });
  } catch (error) {
    console.error("Stripe error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get("/api/verify-payment/:sessionId", async (req, res) => {
  try {
    const session = await stripe.checkout.sessions.retrieve(req.params.sessionId);
    
    const order = await Order.findOne({ 
      email: session.customer_email,
      status: "Pending"
    }).sort({ createdAt: -1 });

    if (order) {
      order.status = "Paid";
      order.paymentId = session.id;
      await order.save();
    }

    res.json({ success: true, order });
  } catch (error) {
    console.error("Verification error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// ============ 404 HANDLER ============

app.use((req, res) => {
  res.status(404).json({ success: false, message: `sorry this page is not existing` });
});

// ============ START SERVER ============

app.listen(PORT, () => {
  console.log(`\n🚀 Server running on port ${PORT}`);
  console.log(`📡 API available at http://localhost:${PORT}`);
  console.log(`✅ MongoDB: Connected`);
  console.log(`========================================\n`);
});