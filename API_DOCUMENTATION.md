# MIU Hub API Documentation

## Overview
Complete REST API documentation for MIU Hub - a professional university social platform with real-time messaging, role-based authentication, and comprehensive moderation tools.

**Base URL:** `http://localhost:8000/api`

---

## 🔐 Authentication Endpoints

### POST `/auth/login`
Login with JWT tokens
```json
// Request
{
  "email": "user@miuegypt.edu.eg",
  "password": "password123"
}

// Response
{
  "user": {
    "id": 1,
    "email": "user@miuegypt.edu.eg",
    "displayName": "John Doe",
    "role": "user",
    "avatar": "/uploads/avatars/avatar_1.jpg",
    "emailVerified": true
  },
  "accessToken": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...",
  "refreshToken": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9..."
}
```

### POST `/auth/register`
Register new user with email verification
```json
// Request
{
  "email": "newuser@miuegypt.edu.eg",
  "password": "password123",
  "displayName": "Jane Smith"
}

// Response
{
  "message": "Registration successful! Please check your email to verify your account.",
  "userId": 2,
  "email": "newuser@miuegypt.edu.eg"
}
```

### POST `/auth/verify-email`
Verify email with token from email
```json
// Request
{
  "token": "verification_jwt_token"
}

// Response
{
  "message": "Email verified successfully! You can now log in."
}
```

### POST `/auth/forgot-password`
Request password reset
```json
// Request
{
  "email": "user@miuegypt.edu.eg"
}

// Response
{
  "message": "If the email exists, a password reset link has been sent."
}
```

### POST `/auth/reset-password`
Reset password with token
```json
// Request
{
  "token": "reset_jwt_token",
  "newPassword": "newpassword123"
}

// Response
{
  "message": "Password reset successfully! You can now log in."
}
```

### POST `/auth/refresh`
Refresh access token
```json
// Request
{
  "refreshToken": "refresh_jwt_token"
}

// Response
{
  "accessToken": "new_access_token"
}
```

### POST `/auth/logout`
Logout and invalidate refresh token
```json
// Request
{
  "refreshToken": "refresh_jwt_token"
}

// Response
{
  "message": "Logged out successfully"
}
```

---

## 📝 Posts Endpoints

### GET `/posts`
Get all posts
```json
// Response
[
  {
    "id": 1,
    "title": "Lost Student ID",
    "description": "Lost my ID near library",
    "category": "lost_found",
    "location": "Library Area",
    "images": ["/uploads/img_123.jpg"],
    "author_id": 1,
    "author_name": "John Doe",
    "status": "open",
    "likes_count": 5,
    "comments_count": 3,
    "created_at": 1696320000
  }
]
```

### POST `/posts`
Create new post (multipart/form-data)
```
title: "Post Title"
description: "Post content"
category: "announcement"
location: "Campus"
images[]: file1.jpg
images[]: file2.jpg
```

### GET `/posts/{id}`
Get single post

### DELETE `/posts/{id}`
Delete post (author or admin only)

---

## 💬 Messages Endpoints

### GET `/messages`
Get user's conversations
```json
// Response
[
  {
    "id": 1,
    "from_user": 1,
    "to_user": 2,
    "content": "Hello!",
    "is_read": 0,
    "from_name": "John Doe",
    "to_name": "Jane Smith",
    "created_at": 1696320000
  }
]
```

### GET `/messages/thread/{userId}`
Get message thread with specific user

### POST `/messages`
Send message
```json
// Request
{
  "to_user": 2,
  "content": "Hello there!"
}

// Response
{
  "success": true,
  "id": 15,
  "created_at": 1696320000
}
```

### PUT `/messages/mark-read`
Mark messages as read
```json
// Request
{
  "other_user_id": 2  // Mark all from this user as read
}
// OR
{
  "message_ids": [1, 2, 3]  // Mark specific messages
}
```

### GET `/messages/unread-count`
Get unread message count

### GET `/messages/stream`
Server-Sent Events stream for real-time messages
```
Headers: Authorization: Bearer {token}
// OR
Query: ?token={token}
```

---

## 💭 Comments Endpoints

### GET `/comments/{postId}`
Get comments for a post

### POST `/comments`
Add comment
```json
// Request
{
  "post_id": 1,
  "content": "Great post!"
}
```

### DELETE `/comments/{commentId}`
Delete comment (author or admin only)

---

## ❤️ Likes Endpoints

### POST `/likes/{postId}`
Toggle like on post

### GET `/likes/{postId}`
Get likes for post

### GET `/likes/{postId}/status`
Check if current user liked post

---

## 🏷️ Tags Endpoints

### GET `/tags`
Get all tags

### GET `/tags/search/{tagName}`
Search posts by tag

---

## 🚨 Reports Endpoints

### POST `/reports`
Report a post
```json
// Request
{
  "post_id": 1,
  "reason": "Spam content"
}
```

### GET `/reports`
Get all reports (admin only)

### PUT `/reports/{reportId}`
Update report status (admin only)
```json
// Request
{
  "status": "approved",
  "action": "delete_post"
}
```

---

## 👤 Profile Endpoints

### GET `/profile/{userId}`
Get user profile

### PUT `/profile`
Update current user profile
```json
// Request
{
  "bio": "Computer Science student",
  "major": "Computer Science",
  "year": "3rd Year",
  "campus": "New Cairo"
}
```

### POST `/profile/avatar`
Upload profile picture (multipart/form-data)

### PUT `/profile/online`
Update online status
```json
// Request
{
  "online": true
}
```

---

## 👥 Groups Endpoints

### GET `/groups`
Get user's groups

### POST `/groups`
Create group (multipart/form-data)
```
name: "Study Group"
description: "CS Study Group"
avatar: group_avatar.jpg
```

### GET `/groups/{groupId}`
Get group details

### GET `/groups/{groupId}/messages`
Get group messages

### POST `/groups/{groupId}/messages`
Send group message
```json
// Request
{
  "content": "Hello group!"
}
```

### POST `/groups/{groupId}/join`
Join group

### POST `/groups/{groupId}/leave`
Leave group

---

## 🎭 Message Reactions Endpoints

### POST `/message-reactions/{messageId}`
Add/remove reaction
```json
// Request
{
  "reaction": "👍"
}
```

---

## ⌨️ Typing Indicators Endpoints

### POST `/typing`
Set typing indicator
```json
// Request
{
  "conversation_id": "user_123",
  "is_typing": true
}
```

### GET `/typing/{conversationId}`
Get typing indicators

---

## 🏆 Leaderboard Endpoints

### GET `/leaderboard?type=reputation`
Get leaderboard
- `type`: reputation, posts, followers

### GET `/online-users`
Get currently online users

---

## 🛡️ Admin Endpoints

### GET `/admin/stats`
Dashboard statistics (admin only)

### GET `/admin/users?page=1`
Get all users (admin only)

### PUT `/admin/users/{userId}/role`
Update user role (admin only)
```json
// Request
{
  "role": "moderator"
}
```

### POST `/admin/users/{userId}/suspend`
Suspend user (admin only)
```json
// Request
{
  "suspend": true,
  "reason": "Violation of terms"
}
```

### DELETE `/admin/users/{userId}`
Delete user (admin only)

### GET `/admin/posts?page=1&status=all`
Get all posts for moderation (admin only)

### PUT `/admin/posts/{postId}/moderate`
Moderate post (admin only)
```json
// Request
{
  "action": "hide",
  "reason": "Inappropriate content"
}
```

### POST `/admin/announcement`
Send bulk announcement (admin only)
```json
// Request
{
  "title": "System Maintenance",
  "content": "Scheduled maintenance tonight",
  "target": "all"
}
```

### GET `/admin/activity?page=1`
Get activity logs (admin only)

### GET `/admin/analytics?period=7d`
Get analytics data (admin only)

---

## 🔒 Authentication Headers

All protected endpoints require:
```
Authorization: Bearer {access_token}
```

## 📊 Response Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `500` - Server Error

## 🚀 Real-time Features

### Server-Sent Events (SSE)
- **Messages Stream**: `/messages/stream`
- **Notifications**: Real-time notifications for likes, comments, messages
- **Typing Indicators**: Live typing status in conversations

### WebSocket (Future Enhancement)
- Group chat real-time messaging
- Live user presence
- Real-time post updates

---

## 🧪 Testing Examples

### Test Authentication Flow
```bash
# Register
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@miuegypt.edu.eg","password":"test123","displayName":"Test User"}'

# Login
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@miuegypt.edu.eg","password":"test123"}'

# Use token in subsequent requests
curl -X GET http://localhost:8000/api/posts \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### Test Real-time Messaging
```javascript
// Frontend SSE connection
const eventSource = new EventSource('/api/messages/stream?token=YOUR_TOKEN');
eventSource.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  console.log('New message:', message);
});
```

### Test File Upload
```bash
curl -X POST http://localhost:8000/api/posts \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "title=Test Post" \
  -F "description=Test Description" \
  -F "category=announcement" \
  -F "images[]=@image1.jpg" \
  -F "images[]=@image2.jpg"
```

---

## 🔧 Development Setup

1. **Backend Dependencies**:
   ```bash
   cd backend
   composer install
   ```

2. **Frontend Dependencies**:
   ```bash
   cd frontend
   npm install
   ```

3. **Start Servers**:
   ```bash
   # Backend (Terminal 1)
   cd backend
   php -S localhost:8000 -t public

   # Frontend (Terminal 2)
   cd frontend
   npm run dev
   ```

4. **Seed Database**:
   ```bash
   cd backend
   php seed.php
   ```

## 📝 Notes

- All timestamps are Unix timestamps
- File uploads support JPG, PNG, GIF, WebP formats
- Maximum file size: 5MB for avatars, 10MB for post images
- Email verification required for new accounts
- Admin user: `ali2303420@miuegypt.edu.eg` / `54389243`
- Rate limiting implemented on auth endpoints
- CORS enabled for frontend development
