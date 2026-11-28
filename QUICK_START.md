# 🚀 MIU Hub - Quick Start Guide
1) cd frontend && npm install
2) npm run dev
3) cd backend && php -S localhost:8000 -t public or  php -S 127.0.0.1:8000 -t public
4) cd backend\realtime && npm install or node server.js



## ⚡ **INSTANT SETUP (5 Minutes)**

### **📋 Prerequisites**
- PHP 8.0+ with SQLite extension
- Node.js 18+ with npm
- Git (optional)

### **🏃‍♂️ Quick Launch**

```bash
# 1. Navigate to project
cd "d:\SWE PROJECT\MIU_HUB_phase1\MIU_HUB"

# 2. Install backend dependencies (if needed)
cd backend
composer install  # Skip if no composer.json dependencies needed for basic setup

# 3. Initialize database with demo data
php seed.php

# 4. Start backend server
php -S localhost:8000 -t public

# 5. In new terminal - Install frontend dependencies
cd ../frontend
npm install

# 6. Start frontend development server
npm run dev
```

### **🌐 Access Your Platform**
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000/api

---

## 🔐 **DEMO ACCOUNTS**

### **👑 Admin Account**
```
Email: ali2303420@miuegypt.edu.eg
Password: 54389243
Role: Admin (full access)
```

### **👤 Regular Users**
```
Email: Hana@miuegypt.edu.eg
Password: password
Role: User

Email: sara@miuegypt.edu.eg  
Password: password
Role: User
```

---

## 🧪 **TEST CORE FEATURES**

### **1. Authentication Flow**
1. Visit http://localhost:5173
2. Login with admin account
3. Notice "ADMIN" badge in navbar
4. Try logging out and back in

### **2. Real-time Messaging**
1. Login as admin user
2. Go to Messages tab
3. Open browser in incognito mode
4. Login as Hana user
5. Send message from Hana to admin
6. Watch real-time delivery in admin window

### **3. Post Management**
1. Create new post with image
2. Add comments and likes
3. Test admin deletion powers
4. Try reporting inappropriate content

### **4. Admin Dashboard**
1. Login as admin
2. Access admin features (user management)
3. View system statistics
4. Test content moderation

---

## 🔧 **DEVELOPMENT WORKFLOW**

### **Backend Development**
```bash
# Make changes to PHP files in backend/src/
# Restart PHP server to see changes
php -S localhost:8000 -t public
```

### **Frontend Development**
```bash
# Frontend auto-reloads on file changes
npm run dev

# Build for production
npm run build
```

### **Database Changes**
```bash
# Reset database with fresh demo data
php seed.php

# View database (optional SQLite browser)
# Database file: backend/data/miu_hub.sqlite
```

---

## 📊 **API TESTING**

### **Test Authentication**
```bash
# Register new user
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@miuegypt.edu.eg","password":"test123","displayName":"Test User"}'

# Login
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ali2303420@miuegypt.edu.eg","password":"54389243"}'
```

### **Test Protected Endpoints**
```bash
# Get posts (replace TOKEN with actual JWT)
curl -X GET http://localhost:8000/api/posts \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Create post
curl -X POST http://localhost:8000/api/posts \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "title=Test Post" \
  -F "description=Test Description" \
  -F "category=announcement"
```

---

## 🐛 **TROUBLESHOOTING**

### **Common Issues**

#### **❌ "Database not found"**
```bash
# Solution: Run seed script
cd backend
php seed.php
```

#### **❌ "Port already in use"**
```bash
# Solution: Use different port
php -S localhost:8001 -t public
# Update API_URL in frontend/src/api/api.js
```

#### **❌ "CORS errors"**
```bash
# Solution: Check backend CORS headers in public/index.php
# Ensure frontend and backend URLs match
```

#### **❌ "JWT errors"**
```bash
# Solution: Install JWT library
cd backend
composer install
```

#### **❌ "File upload fails"**
```bash
# Solution: Create upload directories
mkdir -p backend/public/uploads/avatars
mkdir -p backend/public/uploads/groups
chmod 755 backend/public/uploads/
```

---

## 🔄 **RESET TO CLEAN STATE**

```bash
# 1. Reset database
cd backend
php seed.php

# 2. Clear uploaded files (optional)
rm -rf public/uploads/*
mkdir -p public/uploads/{avatars,groups}

# 3. Clear frontend cache
cd ../frontend
rm -rf node_modules/.vite
npm run dev
```

---

## 📱 **MOBILE TESTING**

### **Test on Mobile Device**
1. Find your computer's IP address
2. Update frontend to use IP instead of localhost
3. Access from mobile browser: `http://YOUR_IP:5173`
4. Test responsive design and touch interactions

---

## 🚀 **PRODUCTION DEPLOYMENT**

### **Quick Deploy to Vercel (Frontend)**
```bash
cd frontend
npm run build
npx vercel --prod
```

### **Quick Deploy to Railway (Backend)**
```bash
cd backend
# Create railway.json with PHP configuration
railway login
railway deploy
```

---

## 📞 **SUPPORT & RESOURCES**

### **📚 Documentation**
- `API_DOCUMENTATION.md` - Complete API reference
- `TESTING_GUIDE.md` - Comprehensive testing
- `PROJECT_STRUCTURE.md` - Architecture overview
- `IMPLEMENTATION_SUMMARY.md` - Feature summary

### **🔍 Debug Mode**
```php
// Enable in backend files for debugging
error_reporting(E_ALL);
ini_set('display_errors', 1);
```

### **📊 Health Check**
```bash
# Test if everything is working
curl http://localhost:8000/api/posts
# Should return JSON array of posts
```

---

## 🎯 **NEXT STEPS**

### **Immediate (Day 1)**
- [ ] Test all core features
- [ ] Customize branding/colors
- [ ] Add university-specific content
- [ ] Configure email settings

### **Short-term (Week 1)**
- [ ] Deploy to production
- [ ] Set up domain and SSL
- [ ] Configure real email sending
- [ ] Train admin users

### **Long-term (Month 1)**
- [ ] Monitor user adoption
- [ ] Gather feedback
- [ ] Plan feature enhancements
- [ ] Scale infrastructure

---

## 🎉 **YOU'RE READY!**

**MIU Hub is now fully operational with:**

✅ **Complete authentication system**  
✅ **Real-time messaging**  
✅ **Admin dashboard**  
✅ **Professional UI/UX**  
✅ **Production-ready code**  

**Start exploring the platform and customize it for your university's needs!**

---

*Need help? Check the documentation files or review the implementation summary for detailed feature explanations.*
