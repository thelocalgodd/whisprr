const mongoose = require('mongoose');
const User = require('../models/User');
const Group = require('../models/Group');
const Message = require('../models/Message');
const Session = require('../models/Session');
const AppError = require('../utils/AppError');
const { decryptText } = require('../utils/messageCrypto');
const { userRoom } = require('../services/messageService');
const { sendModerationWarning } = require('./moderationController');
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const {
  asyncHandler,
  readPagination,
  paginationResult,
  escapeRegex,
} = require("../utils/http");

const USER_SORT_FIELDS = ['createdAt', 'username', 'role'];

/** Ends the user's sessions, access tokens and live connections. */
const applyBan = async (req, user, reason, expiresAt) => {
  if (user.role === 'admin') {
    throw new AppError(403, 'Cannot ban admin users');
  }
  user.isBanned = true;
  user.banReason = reason;
  user.banExpiresAt = expiresAt;
  user.security.sessions = [];
  user.security.tokenVersion += 1;
  await user.save();
  await Group.updateMany(
    { 'members.user': user._id },
    { $pull: { members: { user: user._id } } }
  );
  req.app.get('io')?.in(userRoom(user._id)).disconnectSockets(true);
};

const getDashboardStats = asyncHandler(async (req, res) => {
  const today = new Date();
  const lastWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
  const lastMonth = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    totalCounselors,
    verifiedCounselors,
    totalGroups,
    totalMessages,
    totalSessions,
    activeUsersToday,
    newUsersThisWeek,
    messagesThisWeek,
    sessionsThisWeek,
    pendingVerifications,
    flaggedMessages,
    crisisAlerts,
    reportedContent
  ] = await Promise.all([
    User.countDocuments({ isActive: true }),
    User.countDocuments({ role: 'counselor', isActive: true }),
    User.countDocuments({ 'counselorInfo.isVerified': true, isActive: true }),
    Group.countDocuments({ isActive: true }),
    Message.countDocuments({ isDeleted: false }),
    Session.countDocuments(),
    User.countDocuments({
      'status.lastSeen': { $gte: new Date(today.setHours(0, 0, 0, 0)) },
      isActive: true
    }),
    User.countDocuments({
      createdAt: { $gte: lastWeek },
      isActive: true
    }),
    Message.countDocuments({
      createdAt: { $gte: lastWeek },
      isDeleted: false
    }),
    Session.countDocuments({
      createdAt: { $gte: lastWeek }
    }),
    User.countDocuments({
      role: 'counselor',
      'counselorInfo.verificationStatus': 'pending'
    }),
    Message.countDocuments({
      'moderation.flagged': true,
      'moderation.action': 'none'
    }),
    Message.countDocuments({
      'crisis.detected': true,
      createdAt: { $gte: lastMonth }
    }),
    Message.countDocuments({
      'reports.0': { $exists: true },
      'reports.status': 'pending'
    })
  ]);

  const userGrowth = await User.aggregate([
    {
      $match: {
        createdAt: { $gte: lastMonth },
        isActive: true
      }
    },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  const messageVolume = await Message.aggregate([
    {
      $match: {
        createdAt: { $gte: lastMonth },
        isDeleted: false
      }
    },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  const topGroups = await Group.aggregate([
    { $match: { isActive: true } },
    { $sort: { 'statistics.totalMembers': -1 } },
    { $limit: 10 },
    {
      $lookup: {
        from: 'users',
        localField: 'creator',
        foreignField: '_id',
        as: 'creator'
      }
    },
    {
      $project: {
        name: 1,
        category: 1,
        'statistics.totalMembers': 1,
        'statistics.totalMessages': 1,
        'creator.username': 1,
        createdAt: 1
      }
    }
  ]);

  res.json({
    overview: {
      totalUsers,
      totalCounselors,
      verifiedCounselors,
      totalGroups,
      totalMessages,
      totalSessions,
      activeUsersToday,
      newUsersThisWeek,
      messagesThisWeek,
      sessionsThisWeek
    },
    moderation: {
      pendingVerifications,
      flaggedMessages,
      crisisAlerts,
      reportedContent
    },
    charts: {
      userGrowth,
      messageVolume
    },
    topGroups
  });
});

const getUsers = asyncHandler(async (req, res) => {
  const { role, status, search, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
  const { page, limit, skip } = readPagination(req.query, 20);

  const filter = {};

  if (role && role !== 'all') {
    filter.role = role;
  }

  if (status === 'active') {
    filter.isActive = true;
  } else if (status === 'banned') {
    filter.isBanned = true;
  } else if (status === 'inactive') {
    filter.isActive = false;
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { username: pattern },
      { 'profile.displayName': pattern }
    ];
  }

  const sortOptions = {};
  sortOptions[USER_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt'] = sortOrder === 'desc' ? -1 : 1;

  const users = await User.find(filter)
    .select('username role profile.displayName status counselorInfo.isVerified statistics createdAt isActive isBanned banReason')
    .sort(sortOptions)
    .skip(skip)
    .limit(limit);

  const total = await User.countDocuments(filter);

  res.json({
    users,
    pagination: paginationResult({ page, limit }, total)
  });
});

const getUserDetails = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const user = await User.findById(userId)
    .populate('privacy.blockList', 'username profile.displayName')
    .populate('reports.reportedBy', 'username profile.displayName');

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const userSessions = await Session.find({
    participants: userId
  })
    .populate('counselor', 'username profile.displayName')
    .populate('group', 'name')
    .sort({ startTime: -1 })
    .limit(10);

  // Admins see activity only. Message text is not part of a user profile.
  const userMessages = await Message.find({
    sender: userId,
    isDeleted: false
  })
    .select('createdAt group crisis.detected moderation.action')
    .populate('group', 'name')
    .sort({ createdAt: -1 })
    .limit(20);

  const userGroups = await Group.find({
    'members.user': userId,
    isActive: true
  })
    .select('name type statistics.totalMembers')
    .sort({ 'statistics.lastActivity': -1 });

  res.json({
    user: { ...user.toJSON(), reports: user.reports },
    activity: {
      recentSessions: userSessions,
      recentMessages: userMessages,
      memberGroups: userGroups
    }
  });
});

const banUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { reason, duration, permanent = false } = req.body;

  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const expiresAt =
    !permanent && duration
      ? new Date(Date.now() + duration * 60 * 1000)
      : undefined;
  await applyBan(req, user, reason, expiresAt);

  res.json({
    message: 'User banned successfully',
    user: {
      id: user._id,
      username: user.username,
      isBanned: user.isBanned,
      banReason: user.banReason,
      banExpiresAt: user.banExpiresAt
    }
  });
});

const unbanUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  user.isBanned = false;
  user.banReason = undefined;
  user.banExpiresAt = undefined;

  await user.save();

  res.json({
    message: 'User unbanned successfully',
    user: {
      id: user._id,
      username: user.username,
      isBanned: user.isBanned
    }
  });
});

const getReports = asyncHandler(async (req, res) => {
  const {
    status = 'pending',
    type = 'all'
  } = req.query;
  const { page, limit, skip } = readPagination(req.query, 20);

  let reports = [];

  if (type === 'all' || type === 'messages') {
    const messageReports = await Message.aggregate([
      { $match: { 'reports.0': { $exists: true } } },
      { $unwind: '$reports' },
      {
        $match: status === 'all' ? {} : { 'reports.status': status }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'reports.reportedBy',
          foreignField: '_id',
          as: 'reporter'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'sender',
          foreignField: '_id',
          as: 'sender'
        }
      },
      {
        $project: {
          type: { $literal: 'message' },
          messageId: '$_id',
          report: '$reports',
          reporter: { $first: '$reporter.username' },
          sender: { $first: '$sender.username' },
          encryptedText: '$content.encryptedText',
          createdAt: '$createdAt'
        }
      },
      { $sort: { 'report.timestamp': -1 } },
      { $skip: skip },
      { $limit: limit }
    ]);

    reports = reports.concat(
      messageReports.map(({ encryptedText, ...report }) => ({
        ...report,
        content: encryptedText ? decryptText(encryptedText) : ''
      }))
    );
  }

  if (type === 'all' || type === 'users') {
    const userReports = await User.aggregate([
      { $match: { 'reports.0': { $exists: true } } },
      { $unwind: '$reports' },
      {
        $match: status === 'all' ? {} : { 'reports.status': status }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'reports.reportedBy',
          foreignField: '_id',
          as: 'reporter'
        }
      },
      {
        $project: {
          type: { $literal: 'user' },
          userId: '$_id',
          report: '$reports',
          reporter: { $first: '$reporter.username' },
          username: '$username',
          profile: '$profile',
          role: '$role'
        }
      },
      { $sort: { 'report.createdAt': -1 } },
      { $skip: skip },
      { $limit: limit }
    ]);

    reports = reports.concat(userReports);
  }

  reports.sort((a, b) => new Date(b.report.timestamp || b.report.createdAt) - new Date(a.report.timestamp || a.report.createdAt));

  const totalMessageReports = await Message.aggregate([
    { $match: { 'reports.0': { $exists: true } } },
    { $unwind: '$reports' },
    {
      $match: status === 'all' ? {} : { 'reports.status': status }
    },
    { $count: 'total' }
  ]);

  const totalUserReports = await User.aggregate([
    { $match: { 'reports.0': { $exists: true } } },
    { $unwind: '$reports' },
    {
      $match: status === 'all' ? {} : { 'reports.status': status }
    },
    { $count: 'total' }
  ]);

  const total = (totalMessageReports[0]?.total || 0) + (totalUserReports[0]?.total || 0);

  res.json({
    reports: reports.slice(0, limit),
    pagination: paginationResult({ page, limit }, total)
  });
});

const reviewMessageReport = async (req, reportId, action, reason) => {
  if (!['approve', 'delete', 'hide', 'warn'].includes(action)) {
    throw new AppError(400, 'Invalid action');
  }
  const message = await Message.findOne({ 'reports._id': reportId });
  if (!message) throw new AppError(404, 'Report not found');

  message.reports.id(reportId).status = 'reviewed';
  message.moderation.action = action;
  message.moderation.moderatedBy = req.user._id;
  message.moderation.moderatedAt = new Date();
  if (action === 'delete') {
    message.isDeleted = true;
    message.deletedBy = req.user._id;
    message.deletedAt = new Date();
  }
  await message.save();
  if (action === 'warn') await sendModerationWarning(message.sender, reason);
};

const reviewUserReport = async (req, reportId, action, reason) => {
  if (!['approve', 'ban', 'warn'].includes(action)) {
    throw new AppError(400, 'Invalid action');
  }
  const user = await User.findOne({ 'reports._id': reportId });
  if (!user) throw new AppError(404, 'Report not found');

  if (action === 'ban') {
    await applyBan(req, user, reason || 'Violation of community guidelines');
  }
  user.reports.id(reportId).status = 'reviewed';
  await user.save();
  if (action === 'warn') await sendModerationWarning(user._id, reason);
};

const reviewReport = asyncHandler(async (req, res) => {
  const { reportId } = req.params;
  const { action, reason, reportType } = req.body;

  const reviewers = { message: reviewMessageReport, user: reviewUserReport };
  if (!Object.hasOwn(reviewers, String(reportType))) {
    throw new AppError(400, 'Invalid report type');
  }
  await reviewers[reportType](req, reportId, action, reason);

  res.json({ message: 'Report reviewed successfully', action });
});

const getSystemHealth = asyncHandler(async (req, res) => {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  const start = process.hrtime.bigint();
  await mongoose.connection.db.admin().ping();
  const responseTime = Number(process.hrtime.bigint() - start) / 1e6;

  const [messagesLastHour, sessionsActive] = await Promise.all([
    Message.countDocuments({
      createdAt: { $gte: oneHourAgo },
      isDeleted: false
    }),
    Session.countDocuments({ status: 'active' })
  ]);
  const memoryUsage = process.memoryUsage();

  res.json({
    status: 'healthy',
    timestamp: now,
    metrics: {
      activeConnections: req.app.get('io')?.engine.clientsCount ?? 0,
      messagesLastHour,
      sessionsActive,
      database: { connected: true, responseTime },
      server: {
        uptime: process.uptime(),
        memory: {
          used: Math.round(memoryUsage.heapUsed / 1024 / 1024),
          total: Math.round(memoryUsage.heapTotal / 1024 / 1024)
        }
      }
    }
  });
});

const getCrisisAlerts = asyncHandler(async (req, res) => {
  const { severity } = req.query;
  const { page, limit, skip } = readPagination(req.query, 20);

  const filter = { 'crisis.detected': true };

  if (severity && severity !== 'all') {
    filter['crisis.severity'] = severity;
  }

  const crisisMessages = await Message.find(filter)
    .populate('sender', 'username profile role')
    .populate('recipient', 'username profile role')
    .populate('group', 'name type')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Message.countDocuments(filter);

  res.json({
    alerts: crisisMessages,
    pagination: paginationResult({ page, limit }, total)
  });
});

const updateCrisisAlert = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { actionTaken, notes } = req.body;

  const message = await Message.findById(messageId);

  if (!message || !message.crisis.detected) {
    return res.status(404).json({ error: 'Crisis alert not found' });
  }

  message.crisis.actionTaken = actionTaken;
  message.crisis.reviewedBy = req.user._id;

  if (notes) {
    message.crisis.notes = notes;
  }

  await message.save();

  res.json({
    message: 'Crisis alert updated successfully',
    alert: message.crisis
  });
});

const banValidation = [
  body('reason')
    .isLength({ min: 10, max: 500 })
    .withMessage('Ban reason must be 10-500 characters'),
  body('duration')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Duration must be positive number (minutes)'),
  body('permanent')
    .optional()
    .isBoolean()
    .withMessage('Permanent must be boolean'),
  validate,
];

module.exports = {
  getDashboardStats,
  getUsers,
  getUserDetails,
  banUser,
  unbanUser,
  getReports,
  reviewReport,
  getSystemHealth,
  getCrisisAlerts,
  updateCrisisAlert,
  banValidation
};
