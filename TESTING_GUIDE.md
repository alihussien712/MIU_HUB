# MIU Hub Testing Guide
php -S localhost:8000 -t public
## 🧪 Comprehensive Testing Checklist

### ✅ Authentication Testing

#### 1. User Registration
- [ ] Register with valid MIU email (`@miuegypt.edu.eg`)
- [ ] Try registering with non-MIU email (should fail)
- [ ] Register with weak password (should fail)
- [ ] Register with existing email (should fail)
- [ ] Verify email verification email is sent
- [ ] Test email verification token

#### 2. Login/Logout
- [ ] Login with verified account
- [ ] Login with unverified account (should fail)
- [ ] Login with wrong password (should fail)
- [ ] Test JWT token generation
- [ ] Test refresh token functionality
- [ ] Test logout (token invalidation)

#### 3. Password Reset
- [ ] Request password reset with valid email
- [ ] Request password reset with invalid email
- [ ] Use reset token to change password
- [ ] Test expired reset token

### ✅ Posts & Content Testing

#### 1. Post Creation
- [ ] Create text-only post
- [ ] Create post with single image
- [ ] Create post with multiple images
- [ ] Test file size limits (should reject >10MB)
- [ ] Test invalid file types (should reject)
- [ ] Create post with tags
- [ ] Test all categories (announcement, lost_found, etc.)

#### 2. Post Interactions
- [ ] Like/unlike posts
- [ ] Comment on posts
- [ ] Delete own comments
- [ ] Admin delete any comment
- [ ] Report inappropriate posts
- [ ] Test auto-hide after 5 reports

#### 3. Post Management
- [ ] Edit own posts (if implemented)
- [ ] Delete own posts
- [ ] Admin delete any post
- [ ] Test post filtering by category
- [ ] Test post search by tags

### ✅ Messaging Testing

#### 1. Private Messages
- [ ] Send message to another user
- [ ] Receive real-time message via SSE
- [ ] Mark messages as read
- [ ] Test unread message count
- [ ] Test conversation threading
- [ ] Test message history loading

#### 2. Group Chats
- [ ] Create new group
- [ ] Upload group avatar
- [ ] Add members to group
- [ ] Send group messages
- [ ] Leave group
- [ ] Admin manage group

#### 3. Real-time Features
- [ ] Test SSE connection
- [ ] Test typing indicators
- [ ] Test message reactions (👍, ❤️, etc.)
- [ ] Test connection recovery
- [ ] Test multiple browser tabs

### ✅ Profile & Social Testing

#### 1. Profile Management
- [ ] Update profile information
- [ ] Upload profile picture
- [ ] Test avatar file size limits
- [ ] Update bio, major, year, campus
- [ ] View other user profiles

#### 2. Social Features
- [ ] Follow/unfollow users
- [ ] View followers/following lists
- [ ] Test reputation system
- [ ] View leaderboard (reputation, posts, followers)
- [ ] Test online/offline status

### ✅ Admin Dashboard Testing

#### 1. User Management
- [ ] View all users
- [ ] Change user roles (user → admin → moderator)
- [ ] Suspend users
- [ ] Delete users
- [ ] View user statistics

#### 2. Content Moderation
- [ ] View reported posts
- [ ] Approve/reject reports
- [ ] Hide/show posts
- [ ] Delete inappropriate content
- [ ] View moderation logs

#### 3. Analytics & Reports
- [ ] View dashboard statistics
- [ ] Check user registration trends
- [ ] Monitor post activity
- [ ] View popular categories
- [ ] Export analytics data

#### 4. System Administration
- [ ] Send bulk announcements
- [ ] View system activity logs
- [ ] Monitor server performance
- [ ] Manage system settings

### ✅ Security Testing

#### 1. Authentication Security
- [ ] Test JWT token expiration
- [ ] Test refresh token rotation
- [ ] Test unauthorized access to protected routes
- [ ] Test role-based access control
- [ ] Test SQL injection prevention

#### 2. File Upload Security
- [ ] Test malicious file upload prevention
- [ ] Test file type validation
- [ ] Test file size limits
- [ ] Test path traversal prevention

#### 3. API Security
- [ ] Test CORS headers
- [ ] Test rate limiting
- [ ] Test input validation
- [ ] Test XSS prevention
- [ ] Test CSRF protection

### ✅ Performance Testing

#### 1. Load Testing
- [ ] Test with 100+ concurrent users
- [ ] Test message throughput
- [ ] Test file upload performance
- [ ] Test database query optimization
- [ ] Test SSE connection limits

#### 2. Scalability Testing
- [ ] Test with large datasets (1000+ posts)
- [ ] Test pagination performance
- [ ] Test search functionality speed
- [ ] Test real-time message delivery

---

## 🔧 Testing Tools & Scripts

### Manual Testing Script
```bash
#!/bin/bash
# Basic API Testing Script

BASE_URL="http://localhost:8000/api"

echo "🧪 Testing MIU Hub API..."

# Test registration
echo "1. Testing Registration..."
curl -X POST $BASE_URL/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@miuegypt.edu.eg","password":"test123","displayName":"Test User"}' \
  -w "\nStatus: %{http_code}\n\n"

# Test login
echo "2. Testing Login..."
LOGIN_RESPONSE=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ali2303420@miuegypt.edu.eg","password":"54389243"}')

TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.accessToken')
echo "Token: $TOKEN"

# Test protected route
echo "3. Testing Protected Route..."
curl -X GET $BASE_URL/posts \
  -H "Authorization: Bearer $TOKEN" \
  -w "\nStatus: %{http_code}\n\n"

# Test post creation
echo "4. Testing Post Creation..."
curl -X POST $BASE_URL/posts \
  -H "Authorization: Bearer $TOKEN" \
  -F "title=Test Post" \
  -F "description=This is a test post" \
  -F "category=announcement" \
  -w "\nStatus: %{http_code}\n\n"

echo "✅ Basic tests completed!"
```

### Frontend Testing Checklist
```javascript
// Test real-time messaging
const testRealTimeMessaging = async () => {
  console.log('🧪 Testing Real-time Messaging...');
  
  // Connect to SSE
  const eventSource = new EventSource('/api/messages/stream?token=' + token);
  
  eventSource.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    console.log('✅ Received real-time message:', message);
  });
  
  // Send test message
  await fetch('/api/messages', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      to_user: 2,
      content: 'Test message for real-time delivery'
    })
  });
};

// Test file upload
const testFileUpload = async () => {
  console.log('🧪 Testing File Upload...');
  
  const formData = new FormData();
  formData.append('title', 'Test Post with Image');
  formData.append('description', 'Testing image upload');
  formData.append('category', 'announcement');
  
  // Create test file
  const canvas = document.createElement('canvas');
  canvas.width = 100;
  canvas.height = 100;
  canvas.toBlob(async (blob) => {
    formData.append('images[]', blob, 'test.jpg');
    
    const response = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData
    });
    
    console.log('✅ File upload status:', response.status);
  });
};
```

---

## 🐛 Common Issues & Solutions

### Backend Issues

#### 1. Database Connection
```bash
# Check SQLite file permissions
ls -la backend/data/
chmod 664 backend/data/miu_hub.sqlite

# Reset database
rm backend/data/miu_hub.sqlite
php backend/seed.php
```

#### 2. File Upload Issues
```bash
# Check upload directory permissions
mkdir -p backend/public/uploads/{avatars,groups}
chmod 755 backend/public/uploads/
```

#### 3. JWT Token Issues
```php
// Verify JWT secret in JwtHelper.php
private static $secret_key = 'YOUR_SECURE_SECRET_KEY';

// Check token expiration
private static $access_token_expiry = 3600; // 1 hour
```

### Frontend Issues

#### 1. CORS Issues
```javascript
// Check API base URL in api.js
export const API_URL = 'http://localhost:8000/api';

// Verify CORS headers in backend
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Origin, X-Requested-With, Content-Type, Accept, Authorization");
```

#### 2. SSE Connection Issues
```javascript
// Test SSE connection manually
const testSSE = () => {
  const es = new EventSource('/api/messages/stream?token=' + token);
  es.onopen = () => console.log('✅ SSE Connected');
  es.onerror = (e) => console.log('❌ SSE Error:', e);
  es.onmessage = (e) => console.log('📨 SSE Message:', e.data);
};
```

---

## 📊 Test Results Template

### Test Execution Report
```
Date: ___________
Tester: ___________
Environment: Development/Production

✅ PASSED TESTS:
- [ ] User Registration & Email Verification
- [ ] JWT Authentication & Token Refresh
- [ ] Post Creation with File Upload
- [ ] Real-time Messaging via SSE
- [ ] Comments & Likes System
- [ ] Admin Dashboard Access
- [ ] Role-based Permissions

❌ FAILED TESTS:
- [ ] Issue Description: ___________
  - Expected: ___________
  - Actual: ___________
  - Steps to Reproduce: ___________

🔄 PENDING TESTS:
- [ ] Test Description: ___________
  - Reason: ___________
  - ETA: ___________

📈 PERFORMANCE METRICS:
- Average API Response Time: _____ ms
- SSE Connection Stability: _____%
- File Upload Speed: _____ MB/s
- Concurrent Users Tested: _____

🔒 SECURITY FINDINGS:
- [ ] No security issues found
- [ ] Minor issues found (list below)
- [ ] Critical issues found (immediate attention required)

📝 NOTES:
___________
```

---

## 🚀 Deployment Testing

### Pre-deployment Checklist
- [ ] All tests pass in development
- [ ] Database migrations work
- [ ] Environment variables configured
- [ ] File upload directories exist
- [ ] SMTP email configuration tested
- [ ] SSL certificates valid
- [ ] Domain DNS configured
- [ ] CDN setup (if applicable)

### Post-deployment Verification
- [ ] API endpoints accessible
- [ ] Frontend loads correctly
- [ ] User registration works
- [ ] Email delivery functional
- [ ] File uploads work
- [ ] Real-time features active
- [ ] Admin dashboard accessible
- [ ] Performance acceptable

---

## 📞 Support & Troubleshooting

### Debug Mode
```php
// Enable debug mode in backend
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Log all API requests
error_log("API Request: " . $_SERVER['REQUEST_METHOD'] . " " . $_SERVER['REQUEST_URI']);
```

### Logging
```javascript
// Frontend debug logging
const DEBUG = true;
if (DEBUG) {
  console.log('API Request:', method, url, data);
  console.log('API Response:', response);
}
```

### Health Check Endpoint
```php
// Add to backend router
if ($path === '/health' && $method === 'GET') {
    echo json_encode([
        'status' => 'healthy',
        'timestamp' => time(),
        'version' => '1.0.0',
        'database' => 'connected',
        'features' => [
            'jwt_auth' => true,
            'real_time_messaging' => true,
            'file_uploads' => true,
            'admin_dashboard' => true
        ]
    ]);
    exit;
}
```

This comprehensive testing guide ensures all features work correctly before deployment and provides troubleshooting steps for common issues.
