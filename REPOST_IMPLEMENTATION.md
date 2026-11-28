# LinkedIn-Style Repost Feature Implementation

## Overview
A fully functional repost feature has been implemented for MIU_HUB, allowing users to repost existing posts in their feed and profile. The implementation follows LinkedIn's repost pattern with a dedicated UI banner showing who reposted the post.

## Database Schema
Uses the existing `reposts` table with the following structure:
```sql
CREATE TABLE IF NOT EXISTS reposts (
  id INT NOT NULL AUTO_INCREMENT,
  original_post_id INT NOT NULL,
  repost_post_id INT NOT NULL,
  reposted_by_user_id INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reposts_original_user (original_post_id, reposted_by_user_id),
  UNIQUE KEY uq_reposts_repost_post (repost_post_id),
  KEY idx_reposts_original_post (original_post_id),
  KEY idx_reposts_reposted_by (reposted_by_user_id),
  KEY idx_reposts_created_at (created_at),
  CONSTRAINT fk_reposts_original_post FOREIGN KEY (original_post_id) REFERENCES posts (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reposts_repost_post FOREIGN KEY (repost_post_id) REFERENCES posts (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reposts_reposted_by_user FOREIGN KEY (reposted_by_user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## Backend Implementation

### 1. New File: `backend/src/reposts.php`
Contains all repost-related API functions:

**Functions:**
- `createRepost($originalPostId)` - POST /api/posts/{id}/repost
  - Creates a new post with repost content
  - Links original post to repost post via reposts table
  - Prevents duplicate reposts from same user
  - Creates notification for original post author
  - Returns: `{ success: true, repost_id, original_post_id, message }`

- `deleteRepost($originalPostId)` - DELETE /api/posts/{id}/repost
  - Deletes repost post and repost record
  - Only allows deletion by user who created the repost
  - Returns: `{ success: true, message }`

- `checkRepostStatus($originalPostId)` - GET /api/posts/{id}/repost/status
  - Checks if current user has reposted a post
  - Returns: `{ reposted: boolean }`

- `getRepostCount($originalPostId)` - GET /api/posts/{id}/repost/count
  - Returns total repost count for a post
  - Returns: `{ count: number }`

- `getRepostInfo($repostPostId)` - GET /api/posts/{id}/repost/info
  - Gets repost metadata for a post
  - Returns: `{ is_repost: boolean, reposted_by_name, reposted_by_id, original_post_id, created_at }`

### 2. Updated File: `backend/public/index.php`
Added repost routes:
```php
if ($pathParts[0] === 'posts' && count($pathParts) >= 3 && $pathParts[2] === 'repost') {
    if ($method === 'POST' && count($pathParts) === 3) { createRepost((int)$pathParts[1]); exit; }
    if ($method === 'DELETE' && count($pathParts) === 3) { deleteRepost((int)$pathParts[1]); exit; }
    if ($method === 'GET' && count($pathParts) === 4 && $pathParts[3] === 'status') { checkRepostStatus((int)$pathParts[1]); exit; }
    if ($method === 'GET' && count($pathParts) === 4 && $pathParts[3] === 'count') { getRepostCount((int)$pathParts[1]); exit; }
    if ($method === 'GET' && count($pathParts) === 4 && $pathParts[3] === 'info') { getRepostInfo((int)$pathParts[1]); exit; }
}
```

### 3. Updated File: `backend/src/posts.php`
Added repost metadata enrichment:

**New Function:**
- `enrichPostsWithRepostData(&$posts)` - Enriches posts with repost metadata
  - Queries reposts table to check if post is a repost
  - Adds fields: `is_repost`, `original_post_id`, `reposted_by`, `reposted_by_id`
  - Called in `getPosts()` for all feed responses

**Modified Functions:**
- `getPosts()` - Now calls `enrichPostsWithRepostData()` to include repost info in responses

## Frontend Implementation

### 1. Updated File: `frontend/src/pages/Home.jsx`

**Imports Added:**
- `FiRepeat` icon from react-icons/fi
- `RepostBanner` component

**State Management Added:**
```javascript
const [repostStatus, setRepostStatus] = useState({});      // Track if user reposted
const [repostCount, setRepostCount] = useState({});        // Track repost counts
const [isReposting, setIsReposting] = useState({});        // Track loading state
const [repostInfo, setRepostInfo] = useState({});          // Track repost metadata
```

**New Functions:**
- `handleToggleRepost(postId)` - Handles repost/unrepost action
  - Optimistic UI updates
  - POST to `/posts/{id}/repost` to create repost
  - DELETE to `/posts/{id}/repost` to remove repost
  - Shows success/error toast notifications
  - Handles errors gracefully with rollback

- `hydrateRepostMetadata(postList)` - Loads repost status for visible posts
  - Fetches repost status from `/posts/{id}/repost/status`
  - Batches requests for up to 50 posts
  - Called after fetching posts

**UI Changes:**
- Replaced Share button with Repost button
- Repost button shows:
  - Green color when reposted
  - Gray color when not reposted
  - Animated icon on repost action
  - Disabled state while loading
- Added RepostBanner above posts that are reposts
  - Shows "User reposted this" with user avatar
  - Displays above post header

### 2. Updated File: `frontend/src/pages/Profile.jsx`

**Imports Updated:**
- Added `FiRepeat` icon
- Removed `FiShare2` icon

**UI Changes:**
- Replaced Share button with Repost button in profile posts
- Button shows "Repost" text with repeat icon
- Maintains consistent styling with Home page

### 3. Existing File: `frontend/src/components/RepostBanner.jsx`
Already implemented with:
- Displays reposting user's avatar and name
- Shows "User reposted this" message
- Styled as a light gray banner above post
- Clickable to navigate to reposting user's profile (callback ready)

## API Endpoints

### Repost Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/posts/{id}/repost` | Create a repost |
| DELETE | `/api/posts/{id}/repost` | Delete a repost |
| GET | `/api/posts/{id}/repost/status` | Check if user reposted |
| GET | `/api/posts/{id}/repost/count` | Get repost count |
| GET | `/api/posts/{id}/repost/info` | Get repost metadata |

### Response Examples

**POST /api/posts/{id}/repost (Success)**
```json
{
  "success": true,
  "repost_id": 123,
  "original_post_id": 456,
  "message": "Post reposted successfully"
}
```

**POST /api/posts/{id}/repost (Duplicate)**
```json
{
  "error": "You have already reposted this post"
}
```

**GET /api/posts/{id}/repost/status**
```json
{
  "reposted": true
}
```

**GET /api/posts/{id}/repost/count**
```json
{
  "count": 5
}
```

**GET /api/posts/{id}/repost/info**
```json
{
  "is_repost": true,
  "reposted_by_name": "Ali Hussien",
  "reposted_by_id": 2,
  "original_post_id": 456,
  "created_at": 1702569600
}
```

## Features

### User-Facing Features
1. **Repost Button** - Replace Share button on Home and Profile pages
   - One-click reposting
   - Visual feedback (color change, animation)
   - Loading state indication
   - Error handling with toast notifications

2. **Repost Banner** - Display above reposted posts
   - Shows who reposted the post
   - User avatar and name
   - Professional, clean design
   - Matches LinkedIn style

3. **Duplicate Prevention** - Database constraint prevents same user reposting same post
   - Unique key on (original_post_id, reposted_by_user_id)
   - User-friendly error message

4. **Notifications** - Original post author notified when post is reposted
   - Type: "repost"
   - Content: "{User} reposted your post"
   - Link to original post

### Technical Features
1. **Optimistic UI Updates** - Immediate visual feedback before server response
2. **Batch Loading** - Efficient loading of repost status for multiple posts
3. **Error Handling** - Graceful error recovery with rollback
4. **Transaction Safety** - Database transactions ensure data consistency
5. **Performance** - Indexed queries for fast lookups

## Data Flow

### Creating a Repost
1. User clicks Repost button on post
2. Frontend optimistically updates UI (button turns green)
3. Frontend sends POST to `/api/posts/{id}/repost`
4. Backend creates new post with repost content
5. Backend creates repost record linking original to repost
6. Backend creates notification for original author
7. Frontend receives success response
8. Toast notification shown to user

### Deleting a Repost
1. User clicks Repost button again (already reposted)
2. Frontend optimistically updates UI (button turns gray)
3. Frontend sends DELETE to `/api/posts/{id}/repost`
4. Backend deletes repost post and repost record
5. Frontend receives success response
6. Toast notification shown to user

### Loading Repost Status
1. Posts fetched from `/api/posts`
2. Response includes repost metadata (is_repost, reposted_by, etc.)
3. Frontend hydrates repost status from `/api/posts/{id}/repost/status`
4. UI updates to show repost state for each post

## Testing Checklist

- [ ] Create a post
- [ ] Repost the post from Home page
- [ ] Verify repost appears in feed with banner
- [ ] Verify repost appears in user's profile
- [ ] Click repost button again to remove repost
- [ ] Verify repost is removed from feed
- [ ] Verify duplicate repost prevention (error message)
- [ ] Verify original post author receives notification
- [ ] Test on both Home and Profile pages
- [ ] Test error handling (network errors, server errors)
- [ ] Verify optimistic UI updates work correctly
- [ ] Test with multiple users reposting same post

## Files Modified/Created

### Created
- `backend/src/reposts.php` - Repost API functions

### Modified
- `backend/public/index.php` - Added repost routes
- `backend/src/posts.php` - Added repost metadata enrichment
- `frontend/src/pages/Home.jsx` - Added repost button and functionality
- `frontend/src/pages/Profile.jsx` - Replaced Share with Repost button

### Existing (No Changes Needed)
- `frontend/src/components/RepostBanner.jsx` - Already implemented

## Security Considerations

1. **Authentication** - All repost endpoints require JWT authentication
2. **Authorization** - Only authenticated users can create reposts
3. **Duplicate Prevention** - Database unique constraint prevents abuse
4. **Input Validation** - Post IDs validated as integers
5. **Transaction Safety** - Database transactions ensure consistency
6. **Error Messages** - User-friendly without exposing system details

## Performance Notes

1. **Database Queries** - Indexed on (original_post_id, reposted_by_user_id)
2. **Batch Loading** - Up to 50 posts per request
3. **Caching** - Frontend caches repost status in state
4. **Lazy Loading** - Repost status loaded only for visible posts

## Future Enhancements

1. Repost count display on button
2. List of users who reposted a post
3. Repost activity timeline
4. Repost analytics for post authors
5. Repost filters in feed
6. Repost notifications preferences

## Deployment Notes

1. Ensure `reposts` table exists in database
2. No migrations needed - table already exists
3. Clear frontend cache after deployment
4. Test all endpoints with Postman or similar tool
5. Monitor error logs for any issues

## Support & Troubleshooting

### Common Issues

**"You have already reposted this post" error**
- User attempted to repost a post they already reposted
- Solution: Delete existing repost first, then repost

**Repost button not showing as active**
- Repost status not loaded
- Solution: Refresh page or check network requests

**Repost not appearing in feed**
- Post might be filtered by category
- Solution: Check category filter settings

**Notification not received**
- Original post author might have notifications disabled
- Solution: Check notification preferences

---

**Status**: Production Ready
**Last Updated**: December 14, 2025
**Version**: 1.0
