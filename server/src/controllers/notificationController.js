const Notification = require('../models/Notification');
const User = require('../models/User');
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const {
  asyncHandler,
  readPagination,
} = require("../utils/http");

// insertMany() skips the save hook that sets the default expiry.
const BULK_LIFETIME_MS = 90 * 24 * 60 * 60 * 1000;

// Get all notifications for the authenticated user
const getNotifications = asyncHandler(async (req, res) => {
  const { unreadOnly = false, category, type, priority } = req.query;
  const { page, limit, skip } = readPagination(req.query, 50);

  const query = {
    recipient: req.user._id,
    isDeleted: false
  };

  if (unreadOnly === 'true') {
    query['status.read'] = false;
  }

  if (category) {
    query.category = category;
  }

  if (type) {
    query.type = type;
  }

  if (priority) {
    query.priority = priority;
  }


  const notifications = await Notification.find(query)
    .sort({ priority: -1, createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('sender', 'username role')
    .populate('data.messageId', 'conversationId createdAt')
    .populate('data.groupId', 'name description')
    .exec();

  const total = await Notification.countDocuments(query);
  const unreadCount = await Notification.getUnreadCount(req.user._id);

  res.json({
    success: true,
    data: {
      notifications,
      pagination: {
        current: page,
        total: Math.ceil(total / limit),
        count: total,
        limit: limit
      },
      unreadCount
    }
  });
});

// Get unread notification count
const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.getUnreadCount(req.user._id);
  res.json({
    success: true,
    data: { unreadCount: count }
  });
});

// Mark notification as read
const markAsRead = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;

  const notification = await Notification.findOne({
    _id: notificationId,
    recipient: req.user._id,
    isDeleted: false
  });

  if (!notification) {
    return res.status(404).json({
      success: false,
      error: 'Notification not found'
    });
  }

  await notification.markAsRead();

  res.json({
    success: true,
    message: 'Notification marked as read'
  });
});

// Mark all notifications as read
const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await Notification.markAllAsRead(req.user._id);

  res.json({
    success: true,
    message: `Marked ${result.modifiedCount} notifications as read`
  });
});

// Archive notification
const archiveNotification = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;

  const notification = await Notification.findOne({
    _id: notificationId,
    recipient: req.user._id,
    isDeleted: false
  });

  if (!notification) {
    return res.status(404).json({
      success: false,
      error: 'Notification not found'
    });
  }

  await notification.archive();

  res.json({
    success: true,
    message: 'Notification archived'
  });
});

// Delete notification
const deleteNotification = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;

  const notification = await Notification.findOne({
    _id: notificationId,
    recipient: req.user._id,
    isDeleted: false
  });

  if (!notification) {
    return res.status(404).json({
      success: false,
      error: 'Notification not found'
    });
  }

  notification.isDeleted = true;
  notification.deletedAt = new Date();
  notification.deletedBy = req.user._id;
  await notification.save();

  res.json({
    success: true,
    message: 'Notification deleted'
  });
});

// Get notifications by category
const getNotificationsByCategory = asyncHandler(async (req, res) => {
  const { category } = req.params;
  const { limit, skip } = readPagination(req.query, 50);

  const notifications = await Notification.getByCategory(
    req.user._id, 
    category, 
    { skip, limit: limit }
  );

  res.json({
    success: true,
    data: { notifications }
  });
});

// Create notification (for system/admin use)
const createNotification = asyncHandler(async (req, res) => {
  const {
    recipient,
    type,
    title,
    message,
    data = {},
    priority = 'normal',
    category = 'communication',
    delivery = { inApp: true }
  } = req.body;

  // Check if recipient exists
  const user = await User.findById(recipient);
  if (!user) {
    return res.status(404).json({
      success: false,
      error: 'Recipient user not found'
    });
  }

  const notification = await Notification.createNotification({
    recipient,
    sender: req.user._id,
    type,
    title,
    message,
    data,
    priority,
    category,
    delivery,
    metadata: {
      source: 'admin'
    }
  });

  res.status(201).json({
    success: true,
    data: { notification }
  });
});

// Create bulk notifications (admin only)
const createBulkNotifications = asyncHandler(async (req, res) => {
  const { notifications } = req.body;

  if (!Array.isArray(notifications) || notifications.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Notifications array is required and must not be empty'
    });
  }

  // Add metadata to each notification
  const enrichedNotifications = notifications.map(notif => ({
    recipient: notif.recipient,
    sender: req.user._id,
    type: notif.type,
    title: notif.title,
    message: notif.message,
    priority: notif.priority,
    category: notif.category,
    expiresAt: new Date(Date.now() + BULK_LIFETIME_MS),
    metadata: {
      source: 'admin',
      batchId: new Date().getTime().toString()
    }
  }));

  const result = await Notification.createBulkNotifications(enrichedNotifications);

  res.status(201).json({
    success: true,
    message: `Created ${result.length} notifications`,
    data: { count: result.length }
  });
});

// Update notification preferences
const updateNotificationPreferences = asyncHandler(async (req, res) => {
  const { inApp = true } = req.body;

  // In-app is the only delivery channel that exists.
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { 'notificationPreferences.inApp': Boolean(inApp) } },
    { returnDocument: 'after' }
  ).select('notificationPreferences');

  res.json({
    success: true,
    data: { preferences: user.notificationPreferences }
  });
});

// Get notification statistics (admin only)
const getNotificationStats = asyncHandler(async (req, res) => {
  const stats = await Notification.aggregate([
    {
      $group: {
        _id: {
          type: '$type',
          category: '$category'
        },
        count: { $sum: 1 },
        unread: {
          $sum: {
            $cond: [{ $eq: ['$status.read', false] }, 1, 0]
          }
        },
        delivered: {
          $sum: {
            $cond: [{ $eq: ['$delivery.delivered', true] }, 1, 0]
          }
        }
      }
    },
    {
      $group: {
        _id: '$_id.category',
        types: {
          $push: {
            type: '$_id.type',
            count: '$count',
            unread: '$unread',
            delivered: '$delivered'
          }
        },
        totalCount: { $sum: '$count' },
        totalUnread: { $sum: '$unread' },
        totalDelivered: { $sum: '$delivered' }
      }
    }
  ]);

  res.json({
    success: true,
    data: { stats }
  });
});

// Validation middleware
const createNotificationValidation = [
  body('recipient').notEmpty().withMessage('Recipient is required'),
  body('type').isIn([
    'message', 'group_invite', 'group_join', 'group_leave',
    'counselor_request', 'counselor_assignment', 'session_scheduled',
    'session_reminder', 'crisis_alert', 'moderation_warning',
    'account_update', 'system_announcement', 'call_request',
    'call_missed', 'resource_shared', 'report_update'
  ]).withMessage('Invalid notification type'),
  body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title must be between 1-100 characters'),
  body('message').trim().isLength({ min: 1, max: 500 }).withMessage('Message must be between 1-500 characters'),
  body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
  body('category').optional().isIn(['communication', 'support', 'security', 'system', 'social']),
  validate,
];

const bulkNotificationValidation = [
  body('notifications').isArray({ min: 1 }).withMessage('Notifications array is required'),
  body('notifications.*.recipient').notEmpty().withMessage('Each notification must have a recipient'),
  body('notifications.*.type').isIn([
    'message', 'group_invite', 'group_join', 'group_leave',
    'counselor_request', 'counselor_assignment', 'session_scheduled',
    'session_reminder', 'crisis_alert', 'moderation_warning',
    'account_update', 'system_announcement', 'call_request',
    'call_missed', 'resource_shared', 'report_update'
  ]).withMessage('Invalid notification type'),
  body('notifications.*.title').trim().isLength({ min: 1, max: 100 }).withMessage('Title must be between 1-100 characters'),
  body('notifications.*.message').trim().isLength({ min: 1, max: 500 }).withMessage('Message must be between 1-500 characters'),
  validate,
];

module.exports = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  archiveNotification,
  deleteNotification,
  getNotificationsByCategory,
  createNotification,
  createBulkNotifications,
  updateNotificationPreferences,
  getNotificationStats,
  createNotificationValidation,
  bulkNotificationValidation
};
